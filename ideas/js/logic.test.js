const assert = require('assert');
const fs = require('fs');
const path = require('path');
const L = require('./logic.js');

assert.deepStrictEqual(L.CATEGORIES.map(function (c) { return c.name; }), ['Growth', 'Problem Solving', 'Social Media']);
assert.deepStrictEqual(L.STATUSES.map(function (s) { return s.name; }), ['?', 'In Action', 'Done']);
assert.strictEqual(L.canonicalCategory('Growth'), 'growth');
assert.strictEqual(L.canonicalCategory('Problem Solving'), 'problem-solving');
assert.strictEqual(L.canonicalCategory('social media'), 'social-media');
assert.strictEqual(L.canonicalCategory('Sourcing'), '');
assert.strictEqual(L.canonicalStatus('?'), '?');
assert.strictEqual(L.canonicalStatus('In Action'), 'In Action');
assert.strictEqual(L.canonicalStatus('Done'), 'Done');
assert.strictEqual(L.canonicalStatus('Shortlist'), '');
assert.strictEqual(L.canonicalPerson('Luca'), 'luca');
assert.strictEqual(L.canonicalPerson('Theo'), 'theo');
assert.strictEqual(L.otherPerson('luca'), 'theo');
assert.strictEqual(L.otherPerson('theo'), 'luca');

const now = '2026-12-04T12:00:00.000Z';
const made = L.createIdea({ title: '  Buy more Carhartt  ', category: 'Growth', by: 'Luca', note: 'Daylight' }, now);
assert.strictEqual(made.idea.status, '?');
assert.strictEqual(made.idea.category, 'growth');
assert.strictEqual(made.idea.by, 'luca');
assert.strictEqual(made.idea.title, 'Buy more Carhartt');
assert.strictEqual(L.createIdea({ title: '', category: 'Growth', by: 'Luca' }, now).error, 'title');
assert.strictEqual(L.createIdea({ title: 'X', category: 'Sourcing', by: 'Luca' }, now).error, 'category');

function idea(partial) {
  return Object.assign({
    id: partial.id,
    title: partial.title || 'Idea',
    note: '',
    category: partial.category || 'growth',
    status: partial.status || '?',
    pinned: !!partial.pinned,
    pinAt: partial.pinAt || '',
    by: partial.by || 'luca',
    createdAt: partial.createdAt || now,
    updatedAt: partial.updatedAt || now,
    doneAt: partial.doneAt || '',
    deleted: false
  }, partial);
}

const list = [
  idea({ id: 'aaaaaaaa', title: 'A', category: 'growth', status: '?', updatedAt: '2026-12-04T10:00:00.000Z' }),
  idea({ id: 'bbbbbbbb', title: 'B', category: 'growth', status: 'In Action', updatedAt: '2026-12-04T11:00:00.000Z' }),
  idea({ id: 'cccccccc', title: 'C', category: 'growth', status: 'Done', doneAt: '2026-12-04T09:00:00.000Z', updatedAt: '2026-12-04T09:00:00.000Z' }),
  idea({ id: 'dddddddd', title: 'D', category: 'social-media', status: '?', updatedAt: '2026-12-04T08:00:00.000Z' }),
  idea({ id: 'eeeeeeee', title: 'E', category: 'problem-solving', status: 'In Action', updatedAt: '2026-12-04T07:00:00.000Z' })
];
assert.strictEqual(L.activeCount(list, 'growth'), 2);
assert.strictEqual(L.activeCount(list, 'social-media'), 1);
assert.strictEqual(L.activeCount(list, 'problem-solving'), 1);
const groups = L.groupCategory(list, 'growth');
assert.deepStrictEqual(groups.map(function (g) { return g.status; }), ['In Action', '?']);
assert.strictEqual(groups[0].items[0].id, 'bbbbbbbb');
assert.strictEqual(groups[1].items[0].id, 'aaaaaaaa');
assert.ok(!JSON.stringify(groups).includes('cccccccc'));

const done = L.doneList(list.concat([
  idea({ id: 'ffffffff', title: 'F', category: 'social-media', status: 'Done', doneAt: '2026-12-04T15:00:00.000Z' })
]));
assert.deepStrictEqual(done.map(function (i) { return i.id; }), ['ffffffff', 'cccccccc']);
assert.strictEqual(done[0].category, 'social-media');

const found = L.searchIdeas(list, 'carhartt');
assert.strictEqual(found.length, 0);
const foundB = L.searchIdeas(list, 'social');
assert.strictEqual(foundB.length, 1);
assert.strictEqual(foundB[0].id, 'dddddddd');
assert.strictEqual(L.searchDone(list, '').length, 1);
assert.strictEqual(L.searchDone(list, 'nope').length, 0);

let pins = [];
['11111111', '22222222', '33333333'].forEach(function (id, n) {
  pins.push(idea({ id: id, title: 'P' + n, pinned: true, pinAt: '2026-12-04T12:00:0' + n + '.000Z' }));
});
assert.strictEqual(L.topPins(pins).length, 3);
const fourth = idea({ id: '44444444', title: 'P3' });
pins.push(fourth);
const asked = L.requestPin(pins, '44444444', '2026-12-04T13:00:00.000Z');
assert.strictEqual(asked.ideas, undefined);
assert.strictEqual(asked.needUnpin.length, 3);
const swapped = L.unpinAndPin(pins, '11111111', '44444444', '2026-12-04T13:00:00.000Z');
assert.strictEqual(L.findId(swapped, '11111111').pinned, false);
assert.strictEqual(L.findId(swapped, '44444444').pinned, true);
assert.strictEqual(L.pinnedIdeas(swapped).length, 3);

const overflow = pins.map(function (item) { return Object.assign({}, item, { pinned: true, pinAt: item.pinAt || '2026-12-04T12:00:00.000Z' }); });
const capped = L.capPins(overflow, '2026-12-04T14:00:00.000Z');
assert.strictEqual(L.pinnedIdeas(capped.ideas).length, 3);
assert.deepStrictEqual(capped.changed, ['44444444']);

const moved = L.applyStatus(list, 'aaaaaaaa', 'Done', '2026-12-04T16:00:00.000Z');
const doneA = L.findId(moved.ideas, 'aaaaaaaa');
assert.strictEqual(doneA.status, 'Done');
assert.strictEqual(doneA.doneAt, '2026-12-04T16:00:00.000Z');
assert.strictEqual(doneA.pinned, false);
const back = L.applyStatus(moved.ideas, 'aaaaaaaa', '?', '2026-12-04T17:00:00.000Z');
assert.strictEqual(L.findId(back.ideas, 'aaaaaaaa').doneAt, '');
assert.strictEqual(L.findId(back.ideas, 'aaaaaaaa').status, '?');

const votes = {};
const v1 = L.toggleVote(votes, 'aaaaaaaa', 'luca', '2026-12-04T12:00:00.000Z');
assert.strictEqual(v1.vote.on, true);
const v2 = L.toggleVote(v1.votes, 'aaaaaaaa', 'theo', '2026-12-04T12:01:00.000Z');
assert.strictEqual(L.bothFired(v2.votes, 'aaaaaaaa'), true);
assert.strictEqual(L.bothFired(v1.votes, 'aaaaaaaa'), false);

const local = [idea({ id: 'aaaaaaaa', title: 'Local', updatedAt: '2026-12-04T12:00:00.000Z' })];
const remoteNewer = [idea({ id: 'aaaaaaaa', title: 'Remote', updatedAt: '2026-12-04T13:00:00.000Z', note: 'from theo' })];
const merged = L.mergeRemote(local, { aaaaaaaa: { luca: { on: true, updatedAt: '2026-12-04T18:00:00.000Z' } } }, [], remoteNewer, [
  { ideaId: 'aaaaaaaa', person: 'theo', on: true, updatedAt: '2026-12-04T13:00:00.000Z' },
  { ideaId: 'aaaaaaaa', person: 'luca', on: false, updatedAt: '2026-12-04T11:00:00.000Z' }
]);
assert.strictEqual(merged.ideas[0].title, 'Remote');
assert.strictEqual(merged.votes.aaaaaaaa.luca.on, true);
assert.strictEqual(merged.votes.aaaaaaaa.theo.on, true);
assert.strictEqual(L.bothFired(merged.votes, 'aaaaaaaa'), true);

const kept = L.mergeRemote(local, {}, [], [idea({ id: 'aaaaaaaa', title: 'Old', updatedAt: '2026-12-04T11:00:00.000Z' })], []);
assert.strictEqual(kept.ideas[0].title, 'Local');
assert.strictEqual(kept.outbox.length, 1);
assert.strictEqual(kept.outbox[0].kind, 'upsert');

const pending = L.enqueue([], { kind: 'upsert', idea: local[0], actor: 'luca' });
const pendingWins = L.mergeRemote([], {}, pending, [idea({ id: 'aaaaaaaa', title: 'Older remote', updatedAt: '2026-12-04T11:00:00.000Z' })], []);
assert.strictEqual(pendingWins.ideas[0].title, 'Local');

const tomb = L.mergeRemote(local, { aaaaaaaa: { luca: { on: true, updatedAt: now } } }, [], [
  idea({ id: 'aaaaaaaa', title: 'Local', updatedAt: '2026-12-04T13:00:00.000Z', deleted: true })
], []);
assert.strictEqual(tomb.ideas.length, 0);
assert.deepStrictEqual(tomb.votes, {});

const box = L.enqueue(L.enqueue([], { kind: 'upsert', idea: local[0], actor: 'luca' }), {
  kind: 'delete', id: 'aaaaaaaa', updatedAt: '2026-12-04T13:00:00.000Z'
});
assert.strictEqual(box.length, 1);
assert.strictEqual(box[0].kind, 'delete');
const revived = L.enqueue(box, { kind: 'upsert', idea: local[0], actor: 'theo' });
assert.strictEqual(revived.length, 1);
assert.strictEqual(revived[0].kind, 'upsert');
assert.strictEqual(revived[0].actor, 'theo');

const link = 'https://script.google.com/macros/s/AbCdEfGh123456/exec#super-secret-key';
const parsed = L.parseSyncLink(link);
assert.strictEqual(parsed.url, 'https://script.google.com/macros/s/AbCdEfGh123456/exec');
assert.strictEqual(parsed.key, 'super-secret-key');
const encoded = encodeURIComponent(link);
assert.deepStrictEqual(L.parseSyncLink(encoded), parsed);
assert.strictEqual(L.parseSyncLink('https://example.com/exec#super-secret-key'), null);
assert.strictEqual(L.parseSyncLink('https://script.google.com/macros/s/AbCdEfGh123456/exec#short'), null);

const fresh = idea({ id: 'aaaaaaaa', title: 'Photograph the jackets', category: 'problem-solving', status: '?', by: 'theo' });
const created = L.notificationPlan(null, fresh, 'theo', true);
assert.deepStrictEqual(created.map(function (n) { return n.kind; }), ['created']);
assert.strictEqual(L.notificationText(created[0]).title, 'New idea from Theo');
assert.strictEqual(L.notificationText(created[0]).body, 'Problem Solving: Photograph the jackets');
assert.strictEqual(L.notificationText(created[0]).click, L.APP_URL);

const toAction = L.notificationPlan(fresh, Object.assign({}, fresh, { status: 'In Action' }), 'luca', false);
assert.deepStrictEqual(toAction.map(function (n) { return n.kind; }), ['action']);
assert.strictEqual(L.notificationText(toAction[0]).title, 'Moved to In Action');
assert.strictEqual(L.notificationText(toAction[0]).body, 'Problem Solving: Photograph the jackets');

const toDone = L.notificationPlan(Object.assign({}, fresh, { status: 'In Action' }), Object.assign({}, fresh, { status: 'Done' }), 'luca', false);
assert.strictEqual(L.notificationText(toDone[0]).title, 'Done');
assert.strictEqual(toDone[0].kind, 'done');

const same = L.notificationPlan(fresh, Object.assign({}, fresh, { title: 'Renamed' }), 'luca', false);
assert.deepStrictEqual(same, []);
const bornDone = L.notificationPlan(null, Object.assign({}, fresh, { status: 'Done', by: 'luca' }), 'luca', true);
assert.deepStrictEqual(bornDone.map(function (n) { return n.kind; }), ['created', 'done']);
assert.strictEqual(L.notificationText(bornDone[0]).title, 'New idea from Luca');
assert.deepStrictEqual(L.notificationPlan(fresh, Object.assign({}, fresh, { deleted: true }), 'luca', false), []);
assert.deepStrictEqual(L.notificationPlan(null, fresh, '', true), []);

assert.strictEqual(L.formatWhen('2026-12-04T12:00:00.000Z', '2026-12-04T18:00:00.000Z'), 'Today');
assert.strictEqual(L.formatWhen('2026-12-03T12:00:00.000Z', '2026-12-04T18:00:00.000Z'), 'Yesterday');

const gs = fs.readFileSync(path.join(__dirname, '../sync/Code.gs'), 'utf8');
assert.ok(gs.includes("SpreadsheetApp.create('Oak Ideas sync')"));
assert.ok(gs.includes("getProperty('SYNC_KEY')"));
assert.ok(gs.includes("'NTFY_TOPIC_LUCA'"));
assert.ok(gs.includes("'NTFY_TOPIC_THEO'"));
assert.ok(gs.includes('getProperty(prop)'));
assert.ok(gs.includes('New idea from '));
assert.ok(gs.includes('Moved to In Action'));
assert.ok(gs.includes("'Done'"));
assert.ok(gs.includes('https://lstmarchive.github.io/lstm-apps/ideas/'));
assert.ok(gs.includes('https://ntfy.sh/'));
assert.ok(!/NTFY_TOPIC_[A-Z]+'\s*,\s*'[^']+'/.test(gs));
assert.ok(!/SYNC_KEY'\s*,\s*'[^']+'/.test(gs));
assert.ok(!gs.includes('sk_live'));
assert.ok(!gs.includes('super-secret'));

const py = fs.readFileSync(path.join(__dirname, '../sync/ideas_add.py'), 'utf8');
assert.ok(py.includes('IDEAS_SYNC_URL'));
assert.ok(py.includes('IDEAS_SYNC_KEY'));
assert.ok(py.includes('Growth'));
assert.ok(py.includes('Problem Solving'));
assert.ok(py.includes('Social Media'));

console.log('logic.test.js: all assertions passed');
