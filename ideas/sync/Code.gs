/**
 * Oak Ideas sync endpoint.
 *
 * Deploy as a web app (execute as me, anyone can access) from the
 * lstmarchive@gmail.com account. Set Script property SYNC_KEY first.
 * Optional Script properties NTFY_TOPIC_LUCA and NTFY_TOPIC_THEO send
 * ntfy notifications. See INSTALL.md.
 * This file contains no key, no topic name, and no ideas.
 *
 * The first authenticated request creates a spreadsheet named
 * "Oak Ideas sync". Each idea is one row. Last write wins on updatedAt.
 * Votes are one row per person, so two phones can vote at the same time.
 */
var IDEA_HEADERS = ['id', 'title', 'note', 'category', 'status', 'pinned', 'pinAt', 'by', 'createdAt', 'updatedAt', 'doneAt', 'deleted', 'serverAt'];
var VOTE_HEADERS = ['ideaId', 'person', 'on', 'updatedAt', 'serverAt'];
var APP_URL = 'https://lstmarchive.github.io/lstm-apps/ideas/';

function doGet(e) {
  return handle_(e || {}, '');
}

function doPost(e) {
  var body = e && e.postData && e.postData.contents ? String(e.postData.contents) : '';
  if (!body) return json_({ ok: false, error: 'empty body' });
  return handle_(e || {}, body);
}

function handle_(e, body) {
  var notices = [];
  var result;
  try {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(20000)) return json_({ ok: false, error: 'busy' });
    try {
      result = dispatch_(e || {}, body);
      if (result && result.notices) {
        notices = result.notices;
        delete result.notices;
      }
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err).slice(0, 180) });
  }
  sendNotices_(notices);
  return json_(result || { ok: false, error: 'missing action' });
}

function dispatch_(e, body) {
  var data = {};
  if (body) {
    try { data = JSON.parse(body) || {}; } catch (err) { data = {}; }
  }
  if (body && !Object.keys(data).length) return { ok: false, error: 'empty body' };
  var params = (e && e.parameter) || {};
  var key = str_(data.key || params.key);
  if (!keyOk_(key)) return { ok: false, error: 'bad key' };
  var action = str_(data.action || params.action);
  var book = book_();
  if (action === 'add') return add_(book, data, params);
  if (action === 'pull') return pull_(book, data, params);
  if (action === 'upsert') return upsert_(book, data, params);
  if (action === 'delete') return delete_(book, data, params);
  if (action === 'vote') return vote_(book, data, params);
  if (action === 'push') return push_(book, data);
  return { ok: false, error: 'missing action' };
}

function add_(book, data, params) {
  var id = str_(data.id || params.id);
  if (!id) id = Utilities.getUuid();
  if (!idOk_(id)) return { ok: false, error: 'bad id' };
  var title = clip_(data.title || params.title, 300);
  var note = clip_(data.note || params.note, 5000);
  var category = category_(data.category || params.category);
  var by = person_(data.by || params.by);
  if (!title) return { ok: false, error: 'title is required' };
  if (!category) return { ok: false, error: 'category must be Growth, Problem Solving or Social Media' };
  if (!by) return { ok: false, error: 'by must be Luca or Theo' };
  var found = findIdea_(book.ideas, id);
  if (found) return { ok: true, id: id, duplicate: true };
  var now = new Date().toISOString();
  var idea = {
    id: id, title: title, note: note, category: category, status: '?',
    pinned: false, pinAt: '', by: by, createdAt: now, updatedAt: now,
    doneAt: '', deleted: false
  };
  writeIdea_(book.ideas, 0, idea, now);
  return { ok: true, id: id, duplicate: false, notices: plan_(null, idea, by, true) };
}

function pull_(book, data, params) {
  var sinceMs = time_(data.since || params.since);
  var hasSince = !!str_(data.since || params.since);
  var now = new Date().toISOString();
  var ideas = [];
  var values = data_(book.ideas);
  for (var i = 1; i < values.length; i++) {
    var idea = rowToIdea_(values[i]);
    if (!idea) continue;
    var stamp = time_(idea.serverAt) || time_(idea.updatedAt);
    if (hasSince && stamp < sinceMs) continue;
    ideas.push(publicIdea_(idea));
  }
  var votes = [];
  var vvalues = data_(book.votes);
  for (var j = 1; j < vvalues.length; j++) {
    var vote = rowToVote_(vvalues[j]);
    if (!vote) continue;
    var vst = time_(vote.serverAt) || time_(vote.updatedAt);
    if (hasSince && vst < sinceMs) continue;
    votes.push({ ideaId: vote.ideaId, person: vote.person, on: vote.on, updatedAt: vote.updatedAt });
  }
  return { ok: true, now: now, ideas: ideas, votes: votes };
}

function upsert_(book, data, params) {
  var raw = data.idea || data;
  var actor = person_(data.actor || raw.actor || params.actor || raw.by || params.by);
  var idea = normalize_(raw, params);
  if (idea.error) return { ok: false, error: idea.error };
  var found = findIdea_(book.ideas, idea.id);
  var prev = found ? rowToIdea_(book.ideas.getRange(found, 1, 1, IDEA_HEADERS.length).getValues()[0]) : null;
  if (prev && time_(idea.updatedAt) < time_(prev.updatedAt)) return { ok: true, id: idea.id, applied: false };
  var serverNow = new Date().toISOString();
  writeIdea_(book.ideas, found, idea, serverNow);
  var notices = [];
  if (!idea.deleted) notices = plan_(prev && !prev.deleted ? prev : null, idea, actor, !prev || prev.deleted);
  return { ok: true, id: idea.id, applied: true, notices: notices };
}

function delete_(book, data, params) {
  var id = str_(data.id || params.id);
  var updatedAt = str_(data.updatedAt || params.updatedAt) || new Date().toISOString();
  if (!idOk_(id)) return { ok: false, error: 'bad id' };
  var found = findIdea_(book.ideas, id);
  if (!found) return { ok: true, id: id, applied: true };
  var prev = rowToIdea_(book.ideas.getRange(found, 1, 1, IDEA_HEADERS.length).getValues()[0]);
  if (!prev) return { ok: true, id: id, applied: true };
  if (time_(updatedAt) < time_(prev.updatedAt)) return { ok: true, id: id, applied: false };
  prev.deleted = true;
  prev.updatedAt = updatedAt;
  prev.pinned = false;
  prev.pinAt = '';
  writeIdea_(book.ideas, found, prev, new Date().toISOString());
  return { ok: true, id: id, applied: true };
}

function vote_(book, data, params) {
  var raw = data.vote || data;
  var ideaId = str_(raw.ideaId || params.ideaId);
  var who = person_(raw.person || params.person);
  var updatedAt = str_(raw.updatedAt || params.updatedAt) || new Date().toISOString();
  var on = truth_(raw.on !== undefined ? raw.on : params.on);
  if (!idOk_(ideaId)) return { ok: false, error: 'bad id' };
  if (!who) return { ok: false, error: 'person must be Luca or Theo' };
  var found = findVote_(book.votes, ideaId, who);
  if (found) {
    var prev = rowToVote_(book.votes.getRange(found, 1, 1, VOTE_HEADERS.length).getValues()[0]);
    if (prev && time_(updatedAt) < time_(prev.updatedAt)) return { ok: true, applied: false };
  }
  writeVote_(book.votes, found, { ideaId: ideaId, person: who, on: on, updatedAt: updatedAt }, new Date().toISOString());
  return { ok: true, applied: true };
}

function push_(book, data) {
  var ideas = data.ideas || [];
  var deletes = data.deletes || [];
  var votes = data.votes || [];
  if (!Array.isArray(ideas) || !Array.isArray(deletes) || !Array.isArray(votes)) return { ok: false, error: 'bad push' };
  if (ideas.length + deletes.length + votes.length > 80) return { ok: false, error: 'too many changes' };
  var notices = [];
  var i;
  for (i = 0; i < ideas.length; i++) {
    var one = ideas[i] || {};
    var saved = upsert_(book, { idea: one, actor: one.actor || data.actor || one.by }, {});
    if (!saved.ok) return saved;
    if (saved.notices) notices = notices.concat(saved.notices);
  }
  for (i = 0; i < deletes.length; i++) {
    var removed = delete_(book, deletes[i] || {}, {});
    if (!removed.ok) return removed;
  }
  for (i = 0; i < votes.length; i++) {
    var cast = vote_(book, { vote: votes[i] || {} }, {});
    if (!cast.ok) return cast;
  }
  return { ok: true, notices: notices };
}

function plan_(prev, next, actor, isNew) {
  if (!actor || !next || next.deleted) return [];
  var notes = [];
  function push(kind) {
    notes.push({ kind: kind, actor: actor, category: next.category, title: next.title });
  }
  if (isNew || !prev || prev.deleted) {
    push('created');
    if (next.status === 'In Action') push('action');
    if (next.status === 'Done') push('done');
    return notes;
  }
  if (prev.status !== 'In Action' && next.status === 'In Action') push('action');
  if (prev.status !== 'Done' && next.status === 'Done') push('done');
  return notes;
}

function sendNotices_(list) {
  if (!list || !list.length) return;
  for (var i = 0; i < list.length; i++) sendOne_(list[i]);
}

function sendOne_(note) {
  if (!note) return;
  var topic = topicForOther_(note.actor);
  if (!topic) return;
  var heading = '';
  if (note.kind === 'created') heading = 'New idea from ' + personName_(note.actor);
  else if (note.kind === 'action') heading = 'Moved to In Action';
  else if (note.kind === 'done') heading = 'Done';
  if (!heading) return;
  var body = categoryName_(note.category) + ': ' + clip_(note.title, 180);
  try {
    UrlFetchApp.fetch('https://ntfy.sh/' + encodeURIComponent(topic), {
      method: 'post',
      contentType: 'text/plain; charset=utf-8',
      payload: body,
      headers: { Title: heading, Click: APP_URL },
      muteHttpExceptions: true
    });
  } catch (err) {}
}

function topicForOther_(actor) {
  var prop = '';
  if (actor === 'luca') prop = 'NTFY_TOPIC_THEO';
  else if (actor === 'theo') prop = 'NTFY_TOPIC_LUCA';
  if (!prop) return '';
  var topic = str_(PropertiesService.getScriptProperties().getProperty(prop));
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(topic)) return '';
  return topic;
}

function book_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  var ss = null;
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('Oak Ideas sync');
    props.setProperty('SHEET_ID', ss.getId());
    ss.getSheets()[0].setName('Ideas');
  }
  return { ideas: sheet_(ss, 'Ideas', IDEA_HEADERS), votes: sheet_(ss, 'Votes', VOTE_HEADERS) };
}

function sheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (String(sh.getRange(1, 1).getValue()) !== headers[0]) {
    sh.clear();
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  sh.getRange(1, 1, Math.max(sh.getMaxRows(), 2), headers.length).setNumberFormat('@');
  return sh;
}

function data_(sh) {
  var last = sh.getLastRow();
  if (last < 1) return [];
  return sh.getRange(1, 1, last, sh.getLastColumn()).getValues();
}

function findIdea_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}

function findVote_(sh, ideaId, person) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var rows = sh.getRange(2, 1, last - 1, 2).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === ideaId && String(rows[i][1]) === person) return i + 2;
  }
  return 0;
}

function writeIdea_(sh, rowIndex, idea, serverAt) {
  writeRow_(sh, rowIndex, [
    idea.id, idea.title, idea.note, idea.category, idea.status,
    idea.pinned ? '1' : '0', idea.pinAt || '', idea.by,
    idea.createdAt || '', idea.updatedAt || '', idea.doneAt || '',
    idea.deleted ? '1' : '0', serverAt || ''
  ]);
}

function writeVote_(sh, rowIndex, vote, serverAt) {
  writeRow_(sh, rowIndex, [vote.ideaId, vote.person, vote.on ? '1' : '0', vote.updatedAt || '', serverAt || '']);
}

function writeRow_(sh, rowIndex, values) {
  var row = values.map(asText_);
  if (!rowIndex) rowIndex = sh.getLastRow() + 1;
  var range = sh.getRange(rowIndex, 1, 1, row.length);
  range.setNumberFormat('@');
  range.setValues([row]);
}

function rowToIdea_(row) {
  if (!row || !row[0]) return null;
  return {
    id: cell_(row[0]),
    title: cell_(row[1]),
    note: cell_(row[2]),
    category: cell_(row[3]),
    status: cell_(row[4]),
    pinned: cell_(row[5]) === '1',
    pinAt: cell_(row[6]),
    by: cell_(row[7]),
    createdAt: cell_(row[8]),
    updatedAt: cell_(row[9]),
    doneAt: cell_(row[10]),
    deleted: cell_(row[11]) === '1',
    serverAt: cell_(row[12])
  };
}

function rowToVote_(row) {
  if (!row || !row[0] || !row[1]) return null;
  return {
    ideaId: cell_(row[0]),
    person: cell_(row[1]),
    on: cell_(row[2]) === '1',
    updatedAt: cell_(row[3]),
    serverAt: cell_(row[4])
  };
}

function publicIdea_(idea) {
  return {
    id: idea.id,
    title: idea.title,
    note: idea.note,
    category: idea.category,
    status: idea.status,
    pinned: !!idea.pinned,
    pinAt: idea.pinAt || '',
    by: idea.by,
    createdAt: idea.createdAt || '',
    updatedAt: idea.updatedAt || '',
    doneAt: idea.doneAt || '',
    deleted: !!idea.deleted
  };
}

function normalize_(raw, params) {
  raw = raw || {};
  params = params || {};
  var id = str_(raw.id || params.id);
  if (!idOk_(id)) return { error: 'bad id' };
  var title = clip_(raw.title || params.title, 300);
  var category = category_(raw.category || params.category);
  var by = person_(raw.by || params.by);
  var status = status_(raw.status || params.status) || '?';
  var updatedAt = str_(raw.updatedAt || params.updatedAt);
  if (!title) return { error: 'title is required' };
  if (!category) return { error: 'category must be Growth, Problem Solving or Social Media' };
  if (!by) return { error: 'by must be Luca or Theo' };
  if (!updatedAt) return { error: 'updatedAt is required' };
  if (!status_(raw.status || params.status) && str_(raw.status || params.status)) return { error: 'bad status' };
  var deleted = truth_(raw.deleted);
  return {
    id: id,
    title: title,
    note: clip_(raw.note || params.note, 5000),
    category: category,
    status: status,
    pinned: !deleted && truth_(raw.pinned),
    pinAt: !deleted && truth_(raw.pinned) ? str_(raw.pinAt || updatedAt) : '',
    by: by,
    createdAt: str_(raw.createdAt) || updatedAt,
    updatedAt: updatedAt,
    doneAt: status === 'Done' ? (str_(raw.doneAt) || updatedAt) : '',
    deleted: deleted
  };
}

function category_(value) {
  var s = str_(value).toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
  if (s === 'growth') return 'growth';
  if (s === 'problem solving') return 'problem-solving';
  if (s === 'social media') return 'social-media';
  return '';
}

function status_(value) {
  var s = str_(value).toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
  if (!s) return '';
  if (s === '?' || s === 'question' || s === 'new' || s === 'undecided') return '?';
  if (s === 'in action' || s === 'action' || s === 'doing') return 'In Action';
  if (s === 'done') return 'Done';
  return '';
}

function person_(value) {
  var s = str_(value).toLowerCase();
  if (s === 'luca') return 'luca';
  if (s === 'theo') return 'theo';
  return '';
}

function personName_(id) {
  if (id === 'luca') return 'Luca';
  if (id === 'theo') return 'Theo';
  return '';
}

function categoryName_(id) {
  if (id === 'growth') return 'Growth';
  if (id === 'problem-solving') return 'Problem Solving';
  if (id === 'social-media') return 'Social Media';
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

function idOk_(id) {
  return /^[A-Za-z0-9_-]{8,80}$/.test(id);
}

function truth_(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function time_(value) {
  if (Object.prototype.toString.call(value) === '[object Date]') {
    var ms = value.getTime();
    return isNaN(ms) ? 0 : ms;
  }
  var s = str_(value);
  if (!s) return 0;
  var t = Date.parse(s);
  return isNaN(t) ? 0 : t;
}

function cell_(value) {
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) return value.toISOString();
  return str_(value);
}

function asText_(value) {
  var s = value == null ? '' : String(value);
  if (/^[=+\-@]/.test(s)) return "'" + s;
  return s;
}

function clip_(value, max) {
  var s = str_(value).replace(/\s+/g, ' ');
  if (s.length <= max) return s;
  return s.slice(0, max);
}

function str_(value) {
  return value == null ? '' : String(value).trim();
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.TEXT);
}
