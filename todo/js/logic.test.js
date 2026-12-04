const assert = require('assert');
const L = require('./logic.js');

function approx(a, b, eps) {
  assert.ok(Math.abs(a - b) <= (eps || 1), a + ' !~ ' + b);
}

const dec = L.zonedWallToUtc('2026-12-02', '09:30');
assert.strictEqual(dec.toISOString(), '2026-12-02T09:30:00.000Z');

const jul = L.zonedWallToUtc('2026-07-15', '09:30');
assert.strictEqual(jul.toISOString(), '2026-07-15T08:30:00.000Z');

assert.strictEqual(L.londonYMD(new Date('2026-12-02T23:30:00Z')), '2026-12-02');
assert.strictEqual(L.londonYMD(new Date('2026-07-15T23:30:00Z')), '2026-07-16');
assert.strictEqual(L.londonWeekday('2026-12-02'), 2);
assert.strictEqual(L.weekStart('2026-12-02'), '2026-11-30');
assert.strictEqual(L.addDays('2026-12-31', 1), '2027-01-01');
assert.strictEqual(L.monthEnd('2026-02-10'), '2026-02-28');
assert.strictEqual(L.monthEnd('2024-02-10'), '2024-02-29');

const winter = L.splitInterval(Date.parse('2026-12-02T23:30:00Z'), Date.parse('2026-12-03T00:30:00Z'));
assert.strictEqual(winter.length, 2);
assert.strictEqual(winter[0].londonDay, '2026-12-02');
assert.strictEqual(winter[1].londonDay, '2026-12-03');
approx(winter[0].seconds, 1800, 1);
approx(winter[1].seconds, 1800, 1);

const summerStart = L.zonedWallToUtc('2026-07-15', '23:30').getTime();
const summerEnd = L.zonedWallToUtc('2026-07-16', '00:30').getTime();
const summer = L.splitInterval(summerStart, summerEnd);
assert.strictEqual(summer.length, 2);
assert.strictEqual(summer[0].londonDay, '2026-07-15');
assert.strictEqual(summer[1].londonDay, '2026-07-16');
approx(summer[0].seconds, 1800, 1);
approx(summer[1].seconds, 1800, 1);

assert.strictEqual(L.fmtMin(0), '0m');
assert.strictEqual(L.fmtMin(45), '45m');
assert.strictEqual(L.fmtMin(60), '1h');
assert.strictEqual(L.fmtMin(90), '1h 30m');
assert.strictEqual(L.fmtClock(65), '1:05');
assert.strictEqual(L.fmtClock(3661), '1:01:01');
assert.strictEqual(L.fmtTimeHM('09:05'), '9:05 am');
assert.strictEqual(L.fmtTimeHM('00:00'), '12:00 am');
assert.strictEqual(L.fmtTimeHM('15:30'), '3:30 pm');
assert.strictEqual(L.fmtDue('2026-12-02', '2026-12-02'), 'Today');
assert.strictEqual(L.fmtDue('2026-12-03', '2026-12-02'), 'Tomorrow');

const base = L.defaultState();
base.tasks.push(
  { id: '1', kind: 'daily', listDay: '2026-12-01', completed: false, dropped: false, title: 'A', rolledOver: false },
  { id: '2', kind: 'daily', listDay: '2026-12-02', completed: false, dropped: false, title: 'B' },
  { id: '3', kind: 'longer', listDay: '2026-12-01', completed: false, dropped: false, title: 'C' },
  { id: '4', kind: 'daily', listDay: '2026-12-01', completed: true, dropped: false, title: 'D' }
);
const rolled = L.applyRollover(base, '2026-12-02');
assert.strictEqual(base.tasks[0].listDay, '2026-12-01');
assert.strictEqual(rolled.tasks[0].listDay, '2026-12-02');
assert.strictEqual(rolled.tasks[0].rolledOver, true);
assert.strictEqual(rolled.tasks[1].rolledOver, undefined);
assert.strictEqual(rolled.tasks[2].kind, 'longer');
assert.strictEqual(rolled.tasks[2].listDay, '2026-12-01');
assert.strictEqual(rolled.tasks[3].completed, true);
assert.strictEqual(rolled.tasks[3].listDay, '2026-12-01');
const again = L.applyRollover(rolled, '2026-12-02');
assert.strictEqual(again.tasks[0].rolledOver, true);
assert.strictEqual(again.tasks.filter(t => t.rolledOver).length, 1);

base.settings.rollover = false;
const dropped = L.applyRollover(base, '2026-12-02');
assert.strictEqual(dropped.tasks[0].dropped, true);
assert.strictEqual(dropped.tasks[0].listDay, '2026-12-01');
assert.strictEqual(dropped.tasks[2].dropped, false);

const ics = L.buildICS({
  id: 't1', title: 'Cut, samples', notes: 'Line 1\nLine 2', url: 'https://example.com',
  due: '2026-12-02', dueTime: '09:30'
}, '2026-12-01T00:00:00Z');
assert.ok(ics.indexOf('BEGIN:VCALENDAR') === 0);
assert.ok(ics.indexOf('DTSTART:20261202T093000Z') >= 0);
assert.ok(ics.indexOf('DTEND:20261202T103000Z') >= 0);
assert.ok(ics.indexOf('SUMMARY:Cut\\, samples') >= 0);
assert.ok(ics.indexOf('\\n') >= 0);
assert.ok(ics.endsWith('\r\n'));

const icsDay = L.buildICS({ id: 't2', title: 'Shoot', due: '2026-07-15' });
assert.ok(icsDay.indexOf('DTSTART;VALUE=DATE:20260715') >= 0);
assert.ok(icsDay.indexOf('DTEND;VALUE=DATE:20260716') >= 0);

const gWinter = L.googleCalUrl({ title: 'Cut', notes: 'n', due: '2026-12-02', dueTime: '09:30' });
assert.ok(gWinter.indexOf('https://calendar.google.com/calendar/render?action=TEMPLATE') === 0);
assert.ok(gWinter.indexOf('dates=20261202T093000Z/20261202T103000Z') >= 0);
const gSummer = L.googleCalUrl({ title: 'Cut', due: '2026-07-15', dueTime: '09:30' });
assert.ok(gSummer.indexOf('dates=20260715T083000Z/20260715T093000Z') >= 0);
const gDay = L.googleCalUrl({ title: 'Shoot', due: '2026-07-15' });
assert.ok(gDay.indexOf('dates=20260715/20260716') >= 0);

const st = L.defaultState();
st.tasks.push(
  { id: 'a', tabId: 'work-1', title: 'Samples', estimateMin: 60, completed: true, completedAt: '2026-12-02T10:00:00Z', kind: 'daily' },
  { id: 'b', tabId: 'work-2', title: 'Script', estimateMin: 30, completed: false, kind: 'daily' }
);
st.logs.push(
  { id: 'l1', taskId: 'a', tabId: 'work-1', taskTitle: 'Samples', londonDay: '2026-12-01', seconds: 3600, source: 'timer' },
  { id: 'l2', taskId: 'a', tabId: 'work-1', taskTitle: 'Samples', londonDay: '2026-12-02', seconds: 1800, source: 'manual' },
  { id: 'l3', taskId: 'b', tabId: 'work-2', taskTitle: 'Script', londonDay: '2026-12-02', seconds: 900, source: 'timer' }
);
st.timer = { taskId: 'b', tabId: 'work-2', startedAt: Date.parse('2026-12-02T11:00:00Z') };
const now = Date.parse('2026-12-02T11:15:00Z');
const week = L.stats(st, 'week', '2026-12-02', now);
approx(week.totalSeconds, 3600 + 1800 + 900 + 900, 1);
assert.strictEqual(week.streak, 2);
assert.strictEqual(week.busiest.tabId, 'work-1');
assert.strictEqual(week.completions, 1);
assert.ok(week.estimate);
approx(week.estimate.estSeconds, 90 * 60, 1);
approx(week.avgPerWeekSeconds, week.totalSeconds, 1);
assert.strictEqual(week.dayBuckets.length, 7);
assert.strictEqual(week.dayBuckets[0].label, 'Mon');
assert.strictEqual(week.weekday.length, 7);

const slices = L.pieSlices(st, 'week', '2026-12-02', 'tabs', null, now);
assert.strictEqual(slices.length, 2);
assert.strictEqual(slices[0].label, 'Oak Garms');
const taskSlices = L.pieSlices(st, 'today', '2026-12-02', 'tasks', 'work-2', now);
assert.strictEqual(taskSlices.length, 1);
assert.strictEqual(taskSlices[0].label, 'Script');

const svg = L.pieSVG(slices);
assert.ok(svg.indexOf('<path') >= 0);
assert.ok(L.pieSVG([{ label: 'Only', value: 10, color: '#007AFF' }]).indexOf('<circle') >= 0);
assert.ok(L.barsSVG([{ label: 'Mon', value: 10 }, { label: 'Tue', value: 0 }]).indexOf('<rect') >= 0);

const cells = L.monthMatrix(2026, 12);
assert.strictEqual(cells[0], null);
assert.strictEqual(cells.filter(Boolean)[0], '2026-12-01');
assert.strictEqual(L.londonWeekday('2026-12-01'), 1);

const g = { progressMode: 'milestones', milestones: [{ done: true }, { done: false }, { done: true }, { done: false }] };
assert.strictEqual(L.goalProgress(g), 50);
assert.strictEqual(L.goalProgress({ progress: 130 }), 100);

assert.deepStrictEqual(L.completionPrefill(20 * 60, 60), { minutes: 20, source: 'timer' });
assert.deepStrictEqual(L.completionPrefill(20, 60), { minutes: 1, source: 'timer' });
assert.deepStrictEqual(L.completionPrefill(0, 45), { minutes: 45, source: 'estimate' });
assert.deepStrictEqual(L.completionPrefill(0, null), { minutes: null, source: 'none' });
assert.deepStrictEqual(L.completionPrefill(0, 0), { minutes: null, source: 'none' });

assert.strictEqual(L.openEstimateMinutes({
  tasks: [
    { tabId: 'work-1', kind: 'daily', listDay: '2026-12-02', estimateMin: 15, completed: false },
    { tabId: 'work-1', kind: 'longer', estimateMin: 120, completed: false },
    { tabId: 'work-1', kind: 'daily', listDay: '2026-12-01', estimateMin: 50, completed: false },
    { tabId: 'work-1', kind: 'daily', listDay: '2026-12-02', estimateMin: 10, completed: true }
  ]
}, 'work-1', '2026-12-02'), 135);

const todayOnly = L.stats(st, 'today', '2026-12-02', now);
assert.ok(todayOnly.totalSeconds < week.totalSeconds);
const all = L.stats(st, 'all', '2026-12-02', now);
assert.ok(all.totalSeconds >= week.totalSeconds - 1);

const link = 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec#examplekey12';
assert.deepStrictEqual(L.parseSyncLink(link), {
  url: 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec',
  key: 'examplekey12'
});
assert.deepStrictEqual(
  L.parseSyncLink('https://script.google.com/macros/s/DEPLOYMENT_ID/exec?key=examplekey12'),
  { url: 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec', key: 'examplekey12' }
);
assert.deepStrictEqual(
  L.parseSyncLink(encodeURIComponent(link)),
  { url: 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec', key: 'examplekey12' }
);
assert.strictEqual(L.parseSyncLink('https://script.google.com/macros/s/DEPLOYMENT_ID/exec#short'), null);
assert.strictEqual(L.parseSyncLink('https://example.com/exec#examplekey12'), null);

assert.strictEqual(L.listKind('Today'), 'daily');
assert.strictEqual(L.listKind('Longer tasks'), 'longer');
assert.strictEqual(L.listKind('weekly'), null);

const syncBase = L.defaultState();
syncBase.tasks.push({
  id: 'local-1', tabId: 'work-1', kind: 'daily', title: 'Keep my wording', listDay: '2026-12-04',
  completed: false, dropped: false, order: 3, notes: 'edited on the phone'
});
const merged = L.mergeRemoteAdds(syncBase, [
  { id: 'remote-old', tab: 'oak garms', list: 'today', title: 'Older add', createdAt: '2026-12-04T09:00:00Z' },
  { id: 'remote-new', tab: 'work-2', list: 'Longer tasks', title: 'Skill drill', notes: 'from the assistant', createdAt: '2026-12-04T10:00:00Z' },
  { id: 'local-1', tab: 'Oak Garms', list: 'today', title: 'Overwrite me', createdAt: '2026-12-04T11:00:00Z' },
  { id: 'remote-old', tab: 'Oak Garms', list: 'today', title: 'Older add again', createdAt: '2026-12-04T09:00:00Z' },
  { id: 'no-tab', tab: 'Not a list', list: 'today', title: 'Nowhere', createdAt: '2026-12-04T12:00:00Z' }
], '2026-12-04');
assert.strictEqual(merged.added, 2);
assert.strictEqual(merged.skipped, 1);
assert.strictEqual(merged.state.tasks.length, 3);
const local = merged.state.tasks.filter(function (t) { return t.id === 'local-1'; })[0];
assert.strictEqual(local.title, 'Keep my wording');
assert.strictEqual(local.notes, 'edited on the phone');
const older = merged.state.tasks.filter(function (t) { return t.id === 'remote-old'; })[0];
const newer = merged.state.tasks.filter(function (t) { return t.id === 'remote-new'; })[0];
assert.strictEqual(older.tabId, 'work-1');
assert.strictEqual(older.kind, 'daily');
assert.strictEqual(older.listDay, '2026-12-04');
assert.strictEqual(newer.tabId, 'work-2');
assert.strictEqual(newer.kind, 'longer');
assert.strictEqual(newer.listDay, null);
assert.strictEqual(newer.notes, 'from the assistant');
assert.ok(newer.order < older.order, 'newer remote add sorts first');
assert.ok(newer.order < local.order);
const mergedAgain = L.mergeRemoteAdds(merged.state, [
  { id: 'remote-new', tab: 'AI Skills', list: 'longer', title: 'Skill drill' }
], '2026-12-04');
assert.strictEqual(mergedAgain.added, 0);
assert.strictEqual(mergedAgain.state.tasks.length, 3);
assert.strictEqual(L.isPristine(L.defaultState()), true);
assert.strictEqual(L.isPristine(syncBase), false);
assert.strictEqual(L.isPristine(merged.state), false);

console.log('logic.test.js: all assertions passed');
