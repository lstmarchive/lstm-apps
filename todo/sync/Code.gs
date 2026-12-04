/**
 * The To Do sync endpoint.
 *
 * Deploy as a web app (execute as me, anyone can access) from the
 * lstmarchive@gmail.com account. Set Script property SYNC_KEY first.
 * See INSTALL.md. This file contains no key and no personal tasks.
 *
 * Inbox rows are remote adds. The Snapshot sheet is the phone's full
 * backup, split so a cell stays under the spreadsheet limit.
 */
var INBOX_HEADERS = ['id', 'tab', 'list', 'title', 'notes', 'createdAt'];
var MAX_INBOX = 300;
var SNAP_CHUNK = 40000;
var MAX_SNAPSHOT = 400000;

function doGet(e) {
  return handle_(e || {}, '');
}

function doPost(e) {
  var body = e && e.postData && e.postData.contents ? String(e.postData.contents) : '';
  if (!body) return json_({ ok: false, error: 'empty body' });
  return handle_(e || {}, body);
}

function handle_(e, body) {
  try {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(20000)) return json_({ ok: false, error: 'busy' });
    try {
      var data = {};
      if (body) {
        try { data = JSON.parse(body) || {}; } catch (err) { data = {}; }
      }
      if (body && !Object.keys(data).length) return json_({ ok: false, error: 'empty body' });
      var params = (e && e.parameter) || {};
      var key = str_(data.key || params.key);
      if (!keyOk_(key)) return json_({ ok: false, error: 'bad key' });
      var action = str_(data.action || params.action);
      if (action === 'add') return json_(add_(data, params));
      if (action === 'pull') return json_(pull_());
      if (action === 'push') return json_(push_(data.state !== undefined ? data.state : data));
      return json_({ ok: false, error: 'missing action' });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err).slice(0, 180) });
  }
}

function add_(data, params) {
  var id = str_(data.id || params.id);
  if (!id) id = Utilities.getUuid();
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(id)) return { ok: false, error: 'bad id' };
  var title = str_(data.title || params.title).slice(0, 300);
  var tab = str_(data.tab || params.tab).slice(0, 80);
  var list = canonicalList_(data.list || params.list);
  var notes = str_(data.notes || params.notes).slice(0, 5000);
  if (!title) return { ok: false, error: 'title is required' };
  if (!tab) return { ok: false, error: 'tab is required' };
  if (!list) return { ok: false, error: 'list must be today or longer' };
  var book = book_();
  var found = findRow_(book.inbox, id);
  if (found) return { ok: true, id: id, duplicate: true };
  var createdAt = str_(data.createdAt || params.createdAt) || new Date().toISOString();
  book.inbox.appendRow([id, tab, list, title, notes, createdAt]);
  trimInbox_(book.inbox);
  return { ok: true, id: id, duplicate: false };
}

function pull_() {
  var book = book_();
  var values = book.inbox.getDataRange().getValues();
  var adds = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!row[0] || !row[3]) continue;
    adds.push({
      id: String(row[0]),
      tab: String(row[1] || ''),
      list: String(row[2] || ''),
      title: String(row[3] || ''),
      notes: String(row[4] || ''),
      createdAt: String(row[5] || '')
    });
  }
  var snap = readSnapshot_(book.snap);
  return { ok: true, adds: adds, snapshot: snap.state, snapshotAt: snap.at };
}

function push_(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return { ok: false, error: 'state is required' };
  if (state.key) delete state.key;
  var json = JSON.stringify(state);
  if (json.length > MAX_SNAPSHOT) return { ok: false, error: 'backup is too large' };
  var book = book_();
  var at = new Date().toISOString();
  var rows = [[at]];
  for (var i = 0; i < json.length; i += SNAP_CHUNK) rows.push([json.substring(i, i + SNAP_CHUNK)]);
  book.snap.clearContents();
  book.snap.getRange(1, 1, rows.length, 1).setValues(rows);
  return { ok: true, snapshotAt: at };
}

function book_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  var ss = null;
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('The To Do sync');
    props.setProperty('SHEET_ID', ss.getId());
    ss.getSheets()[0].setName('Inbox');
  }
  var inbox = ss.getSheetByName('Inbox');
  if (!inbox) inbox = ss.insertSheet('Inbox');
  if (String(inbox.getRange(1, 1).getValue()) !== 'id') {
    inbox.clear();
    inbox.getRange(1, 1, 1, INBOX_HEADERS.length).setValues([INBOX_HEADERS]);
  }
  var snap = ss.getSheetByName('Snapshot');
  if (!snap) snap = ss.insertSheet('Snapshot');
  return { inbox: inbox, snap: snap };
}

function readSnapshot_(sheet) {
  var last = sheet.getLastRow();
  if (last < 2) return { at: null, state: null };
  var values = sheet.getRange(1, 1, last, 1).getValues();
  var at = values[0][0] ? String(values[0][0]) : null;
  var json = '';
  for (var i = 1; i < values.length; i++) json += String(values[i][0] || '');
  if (!json) return { at: at, state: null };
  try { return { at: at, state: JSON.parse(json) }; }
  catch (err) { return { at: at, state: null }; }
}

function findRow_(sheet, id) {
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var ids = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}

function trimInbox_(sheet) {
  var extra = sheet.getLastRow() - 1 - MAX_INBOX;
  if (extra > 0) sheet.deleteRows(2, extra);
}

function canonicalList_(value) {
  var s = str_(value).toLowerCase().replace(/\s+/g, ' ');
  if (s === 'longer' || s === 'long' || s === 'longer task' || s === 'longer tasks') return 'longer';
  if (s === 'today' || s === 'daily' || s === 'day' || s === 'today list') return 'today';
  return '';
}

function keyOk_(given) {
  var want = PropertiesService.getScriptProperties().getProperty('SYNC_KEY') || '';
  given = str_(given);
  if (!want || !given || want.length !== given.length) return false;
  var diff = 0;
  for (var i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

function str_(value) {
  return value == null ? '' : String(value).trim();
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.TEXT);
}
