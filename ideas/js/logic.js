/* Pure rules for Oak Ideas. No DOM and no storage.
   Days are civil dates in Europe/London. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.IdeasLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TZ = 'Europe/London';
  var APP_URL = 'https://lstmarchive.github.io/lstm-apps/ideas/';
  var CATEGORIES = [
    { id: 'growth', name: 'Growth', color: '#34C759' },
    { id: 'problem-solving', name: 'Problem Solving', color: '#FF9500' },
    { id: 'social-media', name: 'Social Media', color: '#AF52DE' }
  ];
  var STATUSES = [
    { id: '?', name: '?' },
    { id: 'In Action', name: 'In Action' },
    { id: 'Done', name: 'Done' }
  ];
  var PEOPLE = [
    { id: 'luca', name: 'Luca' },
    { id: 'theo', name: 'Theo' }
  ];

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function cmpTime(a, b) {
    var ta = Date.parse(a || '') || 0;
    var tb = Date.parse(b || '') || 0;
    if (ta === tb) return 0;
    return ta < tb ? -1 : 1;
  }

  function londonYMD(date) {
    var fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
    });
    return fmt.format(date instanceof Date ? date : new Date(date));
  }

  function addDays(ymd, n) {
    var p = ymd.split('-');
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
  }

  function uid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    var s = '';
    for (var i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
    return s.slice(0, 8) + '-' + s.slice(8, 12) + '-' + s.slice(12, 16) + '-' + s.slice(16, 20) + '-' + s.slice(20);
  }

  function squash(value) {
    return String(value || '').trim().toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
  }

  function canonicalCategory(value) {
    var s = squash(value);
    if (s === 'growth') return 'growth';
    if (s === 'problem solving') return 'problem-solving';
    if (s === 'social media') return 'social-media';
    return '';
  }

  function canonicalStatus(value) {
    var s = squash(value);
    if (s === '?' || s === 'question' || s === 'new' || s === 'undecided') return '?';
    if (s === 'in action' || s === 'action' || s === 'doing') return 'In Action';
    if (s === 'done') return 'Done';
    return '';
  }

  function canonicalPerson(value) {
    var s = String(value || '').trim().toLowerCase();
    if (s === 'luca') return 'luca';
    if (s === 'theo') return 'theo';
    return '';
  }

  function categoryName(id) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i].name;
    return '';
  }

  function categoryColor(id) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i].color;
    return '#8E8E93';
  }

  function personName(id) {
    if (id === 'luca') return 'Luca';
    if (id === 'theo') return 'Theo';
    return '';
  }

  function otherPerson(id) {
    if (id === 'luca') return 'theo';
    if (id === 'theo') return 'luca';
    return '';
  }

  function asBool(value) {
    return value === true || value === 1 || value === '1' || value === 'true';
  }

  function validId(id) {
    return /^[A-Za-z0-9_-]{8,80}$/.test(String(id || ''));
  }

  function blankState() {
    return {
      version: 1,
      settings: { theme: 'system', who: '', lastCategory: 'growth' },
      ideas: [],
      votes: {},
      outbox: []
    };
  }

  function sanitizeIdea(raw) {
    if (!raw) return null;
    var id = String(raw.id || '').trim();
    if (!validId(id)) return null;
    var deleted = asBool(raw.deleted);
    var updatedAt = String(raw.updatedAt || '');
    var category = canonicalCategory(raw.category);
    var by = canonicalPerson(raw.by);
    var title = String(raw.title || '').trim().replace(/\s+/g, ' ').slice(0, 300);
    var status = canonicalStatus(raw.status) || '?';
    if (!deleted && (!category || !by || !title || !updatedAt)) return null;
    return {
      id: id,
      title: title,
      note: String(raw.note || '').trim().slice(0, 5000),
      category: category || 'growth',
      status: status,
      pinned: !deleted && asBool(raw.pinned),
      pinAt: !deleted && asBool(raw.pinned) ? String(raw.pinAt || updatedAt || '') : '',
      by: by || 'luca',
      createdAt: String(raw.createdAt || updatedAt || ''),
      updatedAt: updatedAt,
      doneAt: status === 'Done' ? String(raw.doneAt || updatedAt || '') : '',
      deleted: deleted
    };
  }

  function findId(ideas, id) {
    for (var i = 0; i < ideas.length; i++) if (ideas[i] && ideas[i].id === id && !ideas[i].deleted) return ideas[i];
    return null;
  }

  function isOpen(idea) {
    return !!idea && !idea.deleted && idea.status !== 'Done';
  }

  function activeCount(ideas, categoryId) {
    var n = 0;
    (ideas || []).forEach(function (idea) {
      if (isOpen(idea) && idea.category === categoryId) n++;
    });
    return n;
  }

  function byUpdatedDesc(a, b) {
    var c = cmpTime(b.updatedAt, a.updatedAt);
    if (c) return c;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  function groupCategory(ideas, categoryId) {
    var action = [];
    var question = [];
    (ideas || []).forEach(function (idea) {
      if (!idea || idea.deleted || idea.category !== categoryId) return;
      if (idea.status === 'In Action') action.push(idea);
      else if (idea.status === '?') question.push(idea);
    });
    action.sort(byUpdatedDesc);
    question.sort(byUpdatedDesc);
    var groups = [];
    if (action.length) groups.push({ status: 'In Action', items: action });
    if (question.length) groups.push({ status: '?', items: question });
    return groups;
  }

  function doneList(ideas) {
    return (ideas || []).filter(function (idea) {
      return idea && !idea.deleted && idea.status === 'Done';
    }).sort(function (a, b) {
      var c = cmpTime(b.doneAt || b.updatedAt, a.doneAt || a.updatedAt);
      if (c) return c;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
  }

  function matches(idea, q) {
    var blob = [
      idea.title, idea.note, categoryName(idea.category), personName(idea.by), idea.status
    ].join('\n').toLowerCase();
    return blob.indexOf(q) >= 0;
  }

  function searchIdeas(ideas, query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    return (ideas || []).filter(function (idea) {
      return idea && !idea.deleted && matches(idea, q);
    }).sort(byUpdatedDesc);
  }

  function searchDone(ideas, query) {
    var list = doneList(ideas);
    var q = String(query || '').trim().toLowerCase();
    if (!q) return list;
    return list.filter(function (idea) { return matches(idea, q); });
  }

  function pinSort(a, b) {
    var c = cmpTime(b.pinAt, a.pinAt);
    if (c) return c;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  function pinnedIdeas(ideas) {
    return (ideas || []).filter(function (idea) { return idea && idea.pinned && !idea.deleted; }).sort(pinSort);
  }

  function topPins(ideas) {
    return pinnedIdeas(ideas).slice(0, 3);
  }

  function voteOn(votes, ideaId, person) {
    return !!(votes && votes[ideaId] && votes[ideaId][person] && votes[ideaId][person].on);
  }

  function bothFired(votes, ideaId) {
    return voteOn(votes, ideaId, 'luca') && voteOn(votes, ideaId, 'theo');
  }

  function withId(ideas, id, fn) {
    return (ideas || []).map(function (idea) {
      if (!idea || idea.id !== id) return idea;
      return fn(clone(idea));
    });
  }

  function applyPin(ideas, id, now) {
    return withId(ideas, id, function (idea) {
      idea.pinned = true;
      idea.pinAt = now;
      idea.updatedAt = now;
      return idea;
    });
  }

  function applyUnpin(ideas, id, now) {
    return withId(ideas, id, function (idea) {
      idea.pinned = false;
      idea.pinAt = '';
      idea.updatedAt = now;
      return idea;
    });
  }

  function requestPin(ideas, id, now) {
    var idea = findId(ideas, id);
    if (!idea) return { error: 'missing' };
    if (idea.pinned) return { ideas: applyUnpin(ideas, id, now) };
    if (pinnedIdeas(ideas).length >= 3) return { needUnpin: pinnedIdeas(ideas) };
    return { ideas: applyPin(ideas, id, now) };
  }

  function unpinAndPin(ideas, unpinId, pinId, now) {
    var t1 = now;
    var t2 = new Date((Date.parse(now) || Date.now()) + 1).toISOString();
    return applyPin(applyUnpin(ideas, unpinId, t1), pinId, t2);
  }

  function capPins(ideas, now) {
    var extra = pinnedIdeas(ideas).slice(3);
    if (!extra.length) return { ideas: ideas, changed: [] };
    var drop = {};
    extra.forEach(function (idea) { drop[idea.id] = true; });
    var changed = [];
    var next = (ideas || []).map(function (idea) {
      if (!drop[idea.id]) return idea;
      changed.push(idea.id);
      var copy = clone(idea);
      copy.pinned = false;
      copy.pinAt = '';
      copy.updatedAt = now;
      return copy;
    });
    return { ideas: next, changed: changed };
  }

  function applyStatus(ideas, id, status, now) {
    var nextStatus = canonicalStatus(status);
    if (!nextStatus) return { error: 'status' };
    var idea = findId(ideas, id);
    if (!idea) return { error: 'missing' };
    if (idea.status === nextStatus) return { ideas: ideas, changed: false };
    var next = withId(ideas, id, function (copy) {
      copy.status = nextStatus;
      copy.updatedAt = now;
      if (nextStatus === 'Done') {
        copy.doneAt = now;
        copy.pinned = false;
        copy.pinAt = '';
      } else {
        copy.doneAt = '';
      }
      return copy;
    });
    return { ideas: next, changed: true };
  }

  function createIdea(fields, now) {
    var title = String(fields.title || '').trim().replace(/\s+/g, ' ');
    if (!title) return { error: 'title' };
    var category = canonicalCategory(fields.category);
    if (!category) return { error: 'category' };
    var by = canonicalPerson(fields.by);
    if (!by) return { error: 'by' };
    var status = fields.status ? canonicalStatus(fields.status) : '?';
    if (!status) return { error: 'status' };
    var note = String(fields.note || '').trim().slice(0, 5000);
    var created = fields.createdAt || now;
    var updated = fields.updatedAt || now;
    return {
      idea: {
        id: fields.id && validId(fields.id) ? String(fields.id) : uid(),
        title: title.slice(0, 300),
        note: note,
        category: category,
        status: status,
        pinned: false,
        pinAt: '',
        by: by,
        createdAt: created,
        updatedAt: updated,
        doneAt: status === 'Done' ? (fields.doneAt || updated) : '',
        deleted: false
      }
    };
  }

  function editIdea(idea, fields, now) {
    if (!idea) return { error: 'missing' };
    var title = String(fields.title == null ? idea.title : fields.title).trim().replace(/\s+/g, ' ');
    if (!title) return { error: 'title' };
    var category = fields.category == null ? idea.category : canonicalCategory(fields.category);
    if (!category) return { error: 'category' };
    var next = clone(idea);
    next.title = title.slice(0, 300);
    next.note = String(fields.note == null ? idea.note : fields.note).trim().slice(0, 5000);
    next.category = category;
    next.updatedAt = now;
    if (fields.status != null) {
      var status = canonicalStatus(fields.status);
      if (!status) return { error: 'status' };
      if (status !== idea.status) {
        next.status = status;
        if (status === 'Done') {
          next.doneAt = now;
          next.pinned = false;
          next.pinAt = '';
        } else {
          next.doneAt = '';
        }
      }
    }
    return { idea: next };
  }

  function toggleVote(votes, ideaId, person, now) {
    var who = canonicalPerson(person);
    if (!validId(ideaId) || !who) return { error: 'vote' };
    var next = clone(votes || {});
    if (!next[ideaId]) next[ideaId] = {};
    var cur = next[ideaId][who];
    var on = !(cur && cur.on);
    next[ideaId][who] = { on: on, updatedAt: now };
    return { votes: next, vote: { ideaId: ideaId, person: who, on: on, updatedAt: now } };
  }

  function enqueue(outbox, op) {
    var box = (outbox || []).slice();
    if (!op || !op.kind) return box;
    if (op.kind === 'upsert' && op.idea && op.idea.id) {
      var idea = clone(op.idea);
      var actor = canonicalPerson(op.actor) || idea.by;
      box = box.filter(function (item) {
        if (item.kind === 'delete' && item.id === idea.id) return false;
        if (item.kind === 'upsert' && item.idea && item.idea.id === idea.id) return false;
        return true;
      });
      box.push({ kind: 'upsert', idea: idea, actor: actor });
      return box;
    }
    if (op.kind === 'delete' && op.id) {
      box = box.filter(function (item) {
        if (item.kind === 'upsert' && item.idea && item.idea.id === op.id) return false;
        if (item.kind === 'delete' && item.id === op.id) return false;
        if (item.kind === 'vote' && item.vote && item.vote.ideaId === op.id) return false;
        return true;
      });
      box.push({ kind: 'delete', id: op.id, updatedAt: op.updatedAt });
      return box;
    }
    if (op.kind === 'vote' && op.vote && op.vote.ideaId && op.vote.person) {
      box = box.filter(function (item) {
        return !(item.kind === 'vote' && item.vote && item.vote.ideaId === op.vote.ideaId && item.vote.person === op.vote.person);
      });
      box.push({ kind: 'vote', vote: clone(op.vote) });
    }
    return box;
  }

  function lastOp(box, pred) {
    for (var i = box.length - 1; i >= 0; i--) if (pred(box[i])) return box[i];
    return null;
  }

  function mergeRemote(localIdeas, localVotes, outbox, remoteIdeas, remoteVotes) {
    var ideas = {};
    (localIdeas || []).forEach(function (raw) {
      var idea = sanitizeIdea(raw);
      if (idea && !idea.deleted) ideas[idea.id] = idea;
    });
    var votes = clone(localVotes || {});
    var box = (outbox || []).slice();

    (remoteIdeas || []).forEach(function (raw) {
      var remote = sanitizeIdea(raw);
      if (!remote) return;
      var up = lastOp(box, function (item) { return item.kind === 'upsert' && item.idea && item.idea.id === remote.id; });
      var del = lastOp(box, function (item) { return item.kind === 'delete' && item.id === remote.id; });
      if (remote.deleted) {
        if (up && cmpTime(up.idea.updatedAt, remote.updatedAt) >= 0) {
          ideas[remote.id] = clone(up.idea);
          return;
        }
        var kept = ideas[remote.id];
        if (kept && cmpTime(kept.updatedAt, remote.updatedAt) > 0 && !del) {
          box = enqueue(box, { kind: 'upsert', idea: kept, actor: kept.by });
          return;
        }
        delete ideas[remote.id];
        delete votes[remote.id];
        box = box.filter(function (item) {
          if (item.kind === 'upsert' && item.idea && item.idea.id === remote.id) return false;
          if (item.kind === 'vote' && item.vote && item.vote.ideaId === remote.id) return false;
          return true;
        });
        return;
      }
      if (del && cmpTime(del.updatedAt, remote.updatedAt) >= 0) {
        delete ideas[remote.id];
        return;
      }
      if (up && cmpTime(up.idea.updatedAt, remote.updatedAt) >= 0) {
        ideas[remote.id] = clone(up.idea);
        return;
      }
      var cur = ideas[remote.id];
      if (!cur || cmpTime(remote.updatedAt, cur.updatedAt) >= 0) {
        ideas[remote.id] = remote;
        box = box.filter(function (item) {
          if (item.kind === 'upsert' && item.idea && item.idea.id === remote.id && cmpTime(item.idea.updatedAt, remote.updatedAt) < 0) return false;
          return true;
        });
        return;
      }
      box = enqueue(box, { kind: 'upsert', idea: cur, actor: cur.by });
    });

    (remoteVotes || []).forEach(function (raw) {
      var vote = sanitizeVote(raw);
      if (!vote || !ideas[vote.ideaId]) return;
      var pend = lastOp(box, function (item) {
        return item.kind === 'vote' && item.vote && item.vote.ideaId === vote.ideaId && item.vote.person === vote.person;
      });
      if (pend && cmpTime(pend.vote.updatedAt, vote.updatedAt) >= 0) return;
      if (!votes[vote.ideaId]) votes[vote.ideaId] = {};
      var curVote = votes[vote.ideaId][vote.person];
      if (!curVote || cmpTime(vote.updatedAt, curVote.updatedAt) >= 0) {
        votes[vote.ideaId][vote.person] = { on: vote.on, updatedAt: vote.updatedAt };
        box = box.filter(function (item) {
          if (item.kind === 'vote' && item.vote && item.vote.ideaId === vote.ideaId && item.vote.person === vote.person && cmpTime(item.vote.updatedAt, vote.updatedAt) < 0) return false;
          return true;
        });
      }
    });

    Object.keys(votes).forEach(function (id) { if (!ideas[id]) delete votes[id]; });
    return {
      ideas: Object.keys(ideas).map(function (id) { return ideas[id]; }),
      votes: votes,
      outbox: box
    };
  }

  function sanitizeVote(raw) {
    if (!raw) return null;
    var ideaId = String(raw.ideaId || '').trim();
    var person = canonicalPerson(raw.person);
    var updatedAt = String(raw.updatedAt || '');
    if (!validId(ideaId) || !person || !updatedAt) return null;
    return { ideaId: ideaId, person: person, on: asBool(raw.on), updatedAt: updatedAt };
  }

  function safeDecode(s) {
    try { return decodeURIComponent(String(s || '').replace(/\+/g, ' ')); }
    catch (e) { return String(s || ''); }
  }

  function unwrapSyncText(raw) {
    var text = String(raw || '').trim();
    if (text.indexOf('sync=') === 0) text = text.slice(5).trim();
    for (var n = 0; n < 2; n++) {
      if (text.indexOf('%3A') < 0 && text.indexOf('%23') < 0 && text.indexOf('%2F') < 0) break;
      var decoded = safeDecode(text);
      if (!decoded || decoded === text) break;
      text = decoded.trim();
    }
    var pipe = text.split('|');
    if (pipe.length === 2 && /^https?:\/\//i.test(pipe[0].trim())) return pipe[0].trim() + '#' + pipe[1].trim();
    var lines = text.split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    if (lines.length >= 2 && /^https?:\/\//i.test(lines[0]) && lines[1].indexOf('http') !== 0) {
      var keyLine = lines[1].indexOf('=') >= 0 ? lines[1].split('=').slice(1).join('=').trim() : lines[1];
      var first = lines[0];
      if (/^url=/i.test(first)) first = first.split('=').slice(1).join('=').trim();
      return first + '#' + keyLine;
    }
    return text;
  }

  function parseSyncLink(input) {
    if (input == null) return null;
    var raw = unwrapSyncText(input);
    if (!raw) return null;
    var url = raw;
    var key = '';
    var hashAt = raw.indexOf('#');
    if (hashAt >= 0) {
      url = raw.slice(0, hashAt);
      var frag = raw.slice(hashAt + 1);
      key = frag.indexOf('key=') === 0 ? safeDecode(frag.slice(4)) : frag;
      if (key.indexOf('#') >= 0 && key.indexOf('%') >= 0) key = safeDecode(key);
    }
    var qAt = url.indexOf('?');
    if (qAt >= 0) {
      var qs = url.slice(qAt + 1);
      url = url.slice(0, qAt);
      qs.split('&').forEach(function (part) {
        var eq = part.indexOf('=');
        if (eq < 0) return;
        if (safeDecode(part.slice(0, eq)) === 'key' && !key) key = safeDecode(part.slice(eq + 1));
      });
    }
    url = url.replace(/\/+$/, '');
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) return null;
    key = String(key || '').trim();
    if (!/^[A-Za-z0-9_-]{8,200}$/.test(key)) return null;
    return { url: url, key: key };
  }

  function notificationPlan(prev, next, actor, isNew) {
    var who = canonicalPerson(actor);
    if (!who || !next || next.deleted) return [];
    var plan = [];
    function push(kind) {
      plan.push({ kind: kind, actor: who, category: next.category, title: next.title });
    }
    if (isNew || !prev || prev.deleted) {
      push('created');
      if (next.status === 'In Action') push('action');
      if (next.status === 'Done') push('done');
      return plan;
    }
    if (prev.status !== 'In Action' && next.status === 'In Action') push('action');
    if (prev.status !== 'Done' && next.status === 'Done') push('done');
    return plan;
  }

  function notificationText(item) {
    var name = personName(item && item.actor);
    var cat = categoryName(item && item.category);
    var title = String(item && item.title || '').replace(/\s+/g, ' ').trim();
    if (title.length > 180) title = title.slice(0, 179) + '…';
    var heading = '';
    if (item.kind === 'created') heading = 'New idea from ' + name;
    else if (item.kind === 'action') heading = 'Moved to In Action';
    else if (item.kind === 'done') heading = 'Done';
    if (!heading || !cat) return null;
    return { title: heading, body: cat + ': ' + title, click: APP_URL };
  }

  function formatWhen(iso, nowIso) {
    if (!iso || isNaN(Date.parse(iso))) return '';
    var day = londonYMD(iso);
    var today = londonYMD(nowIso || new Date().toISOString());
    if (day === today) return 'Today';
    if (day === addDays(today, -1)) return 'Yesterday';
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: TZ, day: 'numeric', month: 'short'
      }).format(new Date(iso));
    } catch (e) { return day; }
  }

  return {
    TZ: TZ,
    APP_URL: APP_URL,
    CATEGORIES: CATEGORIES,
    STATUSES: STATUSES,
    PEOPLE: PEOPLE,
    clone: clone,
    cmpTime: cmpTime,
    londonYMD: londonYMD,
    uid: uid,
    canonicalCategory: canonicalCategory,
    canonicalStatus: canonicalStatus,
    canonicalPerson: canonicalPerson,
    categoryName: categoryName,
    categoryColor: categoryColor,
    personName: personName,
    otherPerson: otherPerson,
    validId: validId,
    blankState: blankState,
    sanitizeIdea: sanitizeIdea,
    findId: findId,
    isOpen: isOpen,
    activeCount: activeCount,
    groupCategory: groupCategory,
    doneList: doneList,
    searchIdeas: searchIdeas,
    searchDone: searchDone,
    topPins: topPins,
    pinnedIdeas: pinnedIdeas,
    voteOn: voteOn,
    bothFired: bothFired,
    applyPin: applyPin,
    applyUnpin: applyUnpin,
    requestPin: requestPin,
    unpinAndPin: unpinAndPin,
    capPins: capPins,
    applyStatus: applyStatus,
    createIdea: createIdea,
    editIdea: editIdea,
    toggleVote: toggleVote,
    enqueue: enqueue,
    mergeRemote: mergeRemote,
    parseSyncLink: parseSyncLink,
    notificationPlan: notificationPlan,
    notificationText: notificationText,
    formatWhen: formatWhen
  };
});
