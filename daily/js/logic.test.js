const assert = require('assert');
const L = require('./logic.js');

assert.strictEqual(L.londonYMD(new Date('2026-12-04T23:59:00Z')), '2026-12-04');
assert.strictEqual(L.londonYMD(new Date('2026-12-05T00:00:00Z')), '2026-12-05');
assert.strictEqual(L.londonYMD(new Date('2026-07-15T22:59:00Z')), '2026-07-15');
assert.strictEqual(L.londonYMD(new Date('2026-07-15T23:00:00Z')), '2026-07-16');
assert.strictEqual(L.londonWeekday('2026-12-02'), 2);
assert.strictEqual(L.weekdayInitial('2026-12-04'), 'F');
assert.strictEqual(L.addDays('2026-12-31', 1), '2027-01-01');
assert.strictEqual(L.cleanDate('2026-02-31'), null);
assert.strictEqual(L.cleanDate('2024-02-29'), '2024-02-29');
assert.strictEqual(L.cleanTime('23:59'), '23:59');
assert.strictEqual(L.cleanTime('24:00'), null);
assert.strictEqual(L.fmtDue('2026-12-04', '2026-12-04'), 'Today');
assert.strictEqual(L.fmtDue('2026-12-05', '2026-12-04'), 'Tomorrow');
assert.strictEqual(L.fmtDue('2026-12-03', '2026-12-04'), 'Yesterday');
assert.strictEqual(L.fmtTimeHM('15:05'), '3:05 pm');
assert.strictEqual(L.fmtTimeHM('00:00'), '12:00 am');
assert.strictEqual(L.fmtDayHeading('2026-12-04'), 'Friday 4 December');
assert.strictEqual(L.shiftDay('2026-12-04', 1, '2026-12-04'), '2026-12-04');
assert.strictEqual(L.shiftDay('2026-12-04', -1, '2026-12-04'), '2026-12-03');
assert.strictEqual(L.parseAmount('1,200', { integer: true }), 1200);
assert.strictEqual(L.parseAmount('-4'), 0);
assert.strictEqual(L.parseAmount(''), 0);
assert.strictEqual(L.parseAmount('12.26'), 12.3);
assert.strictEqual(L.parseGoal('', true), null);
assert.strictEqual(L.parseGoal('0', true), null);
assert.strictEqual(L.parseGoal('2,000', true), 2000);
assert.strictEqual(L.fmtQty(1240), '1,240');
assert.strictEqual(L.fmtQty(12.26), '12.3');

const fresh = L.defaultState();
assert.strictEqual(fresh.categories.length, 0);
assert.strictEqual(fresh.tasks.length, 0);
assert.strictEqual(fresh.meals.length, 0);
assert.strictEqual(fresh.reminders.length, 0);
assert.deepStrictEqual(fresh.healthItems.map(function (it) { return L.healthLabel(it); }), ['15,000 steps', '3.5 L water']);

const steps = fresh.healthItems[0].id;
const water = fresh.healthItems[1].id;
const day = '2026-12-04';
const nextDay = '2026-12-05';
let health = L.setHealthTick(fresh, day, steps, true);
assert.strictEqual(fresh.healthDays[day], undefined);
health = L.setHealthTick(health, day, water, true);
assert.strictEqual(L.healthProgress(health, day).complete, true);
assert.strictEqual(L.healthStreak(health, day), 1);
assert.strictEqual(L.healthView(health, day).every(function (it) { return it.done; }), true);

const cleared = L.healthView(health, nextDay);
assert.strictEqual(cleared.length, 2);
assert.strictEqual(cleared.some(function (it) { return it.done; }), false);
assert.strictEqual(L.healthProgress(cleared && health, nextDay).done, 0);
assert.strictEqual(health.healthDays[day].complete, true);
assert.strictEqual(L.healthStreak(health, nextDay), 1);

const evening = '2026-07-15';
const morningAfter = L.londonYMD(new Date('2026-07-15T23:30:00Z'));
assert.strictEqual(morningAfter, '2026-07-16');
let summer = L.setHealthTick(L.defaultState(), evening, steps, true);
summer = L.setHealthTick(summer, evening, water, true);
assert.strictEqual(L.healthView(summer, morningAfter).filter(function (it) { return it.done; }).length, 0);
assert.strictEqual(L.healthStreak(summer, morningAfter), 1);

let chain = L.defaultState();
['2026-12-02', '2026-12-03', '2026-12-04'].forEach(function (d) {
  chain = L.setHealthTick(chain, d, steps, true);
  chain = L.setHealthTick(chain, d, water, true);
});
assert.strictEqual(L.healthStreak(chain, '2026-12-04'), 3);
chain = L.setHealthTick(chain, '2026-12-04', water, false);
assert.strictEqual(L.healthStreak(chain, '2026-12-04'), 2);
assert.strictEqual(L.healthHistory(chain, '2026-12-04', 4).map(function (d) { return d.complete; }).join(','), 'false,true,true,false');

let grown = L.setHealthTick(L.setHealthTick(L.defaultState(), day, steps, true), day, water, true);
grown.healthItems.push({ id: 'health-sleep', title: 'sleep', target: '8 h', order: 2, createdAt: null });
grown = L.recomputeToday(grown, day);
assert.strictEqual(grown.healthDays[day].complete, false);
let prior = L.setHealthTick(L.defaultState(), '2026-12-03', steps, true);
prior = L.setHealthTick(prior, '2026-12-03', water, true);
prior.healthItems.push({ id: 'health-sleep', title: 'sleep', target: '8 h', order: 2, createdAt: null });
prior = L.recomputeToday(prior, day);
assert.strictEqual(prior.healthDays['2026-12-03'].complete, true);

const biz = L.defaultState();
biz.categories = [
  { id: 'cat-a', name: 'Orders', color: '#007AFF', order: 0, createdAt: '2026-12-01T00:00:00.000Z' },
  { id: 'cat-b', name: 'Admin', color: '#FF9500', order: 1, createdAt: '2026-12-01T00:00:00.000Z' }
];
biz.settings.activeCategoryId = 'cat-a';
biz.tasks = [
  { id: 't1', categoryId: 'cat-a', title: 'Pack', notes: '', done: false, order: 0, createdAt: null },
  { id: 't2', categoryId: 'cat-b', title: 'Invoice', notes: '', done: false, order: 0, createdAt: null }
];
const removed = L.deleteCategory(biz, 'cat-a');
assert.strictEqual(biz.tasks.length, 2);
assert.strictEqual(removed.tasks.length, 1);
assert.strictEqual(removed.tasks[0].categoryId, 'cat-b');
assert.strictEqual(removed.settings.activeCategoryId, 'cat-b');
assert.strictEqual(L.moveBy(removed.categories, 'cat-b', -1), false);
removed.categories.push({ id: 'cat-c', name: 'Shop', color: '#34C759', order: 5, createdAt: null });
assert.strictEqual(L.moveBy(removed.categories, 'cat-c', -1), true);
assert.deepStrictEqual(L.sorted(removed.categories).map(function (c) { return c.id; }), ['cat-c', 'cat-b']);
assert.strictEqual(L.reorder(removed.categories, ['cat-b', 'cat-c']), true);
assert.deepStrictEqual(L.sorted(removed.categories).map(function (c) { return c.id; }), ['cat-b', 'cat-c']);

const meals = [
  { day: day, name: 'Breakfast', calories: 400, protein: 20, carbs: 40, fat: 12, createdAt: 'a', id: 'm1' },
  { day: day, name: 'Lunch', calories: 700, protein: 35.5, carbs: 60, fat: 22, createdAt: 'b', id: 'm2' },
  { day: nextDay, name: 'Dinner', calories: 100, protein: 1, carbs: 1, fat: 1, createdAt: 'c', id: 'm3' }
];
const totals = L.mealTotals(L.mealsForDay({ meals: meals }, day));
assert.strictEqual(totals.calories, 1100);
assert.strictEqual(totals.protein, 55.5);
assert.strictEqual(totals.fat, 34);
assert.strictEqual(L.goalRatio(totals.calories, 2000), 0.55);
assert.strictEqual(L.goalRatio(totals.calories, null), null);
assert.strictEqual(L.goalRatio(totals.calories, 0), null);

const reminders = L.sortReminders([
  { id: 'r1', title: 'Later', done: false, date: '2026-12-06', time: null, order: 0 },
  { id: 'r2', title: 'Done', done: true, date: '2026-12-01', time: null, order: 1 },
  { id: 'r3', title: 'Anytime', done: false, date: null, time: null, order: 2 },
  { id: 'r4', title: 'Soon', done: false, date: '2026-12-04', time: '09:00', order: 3 }
]);
assert.deepStrictEqual(reminders.map(function (r) { return r.id; }), ['r4', 'r1', 'r3', 'r2']);
assert.strictEqual(L.reminderOverdue(reminders[3], '2026-12-04'), false);
assert.strictEqual(L.reminderOverdue({ done: false, date: '2026-12-03' }, '2026-12-04'), true);

const doc = L.exportDocument(health, '2026-12-04T12:00:00.000Z');
assert.strictEqual(doc.app, 'daily');
assert.strictEqual(doc.version, 1);
const back = L.importDocument(JSON.stringify(doc));
assert.strictEqual(back.healthDays[day].complete, true);
assert.strictEqual(L.healthView(back, nextDay).some(function (it) { return it.done; }), false);
assert.throws(function () { L.importDocument({ app: 'the-todo', version: 1, state: {} }); }, /Daily backup/);
assert.throws(function () { L.importDocument({ app: 'daily', version: 2, state: {} }); }, /version/);
assert.throws(function () { L.importDocument('{'); }, /JSON/);

const messy = L.normalize({
  settings: { theme: 'nope', lastView: 'stats', activeCategoryId: 'missing' },
  categories: [{ id: 'c1', name: '  Shop  ', color: 'red', order: 0 }],
  tasks: [
    { id: 'ok', categoryId: 'c1', title: 'Call', done: false, order: 1 },
    { id: 'orphan', categoryId: 'gone', title: 'Nope', done: false }
  ],
  healthItems: [],
  meals: [{ id: 'bad', day: '2026-02-31', name: 'Ghost', calories: 10 }],
  reminders: [{ id: 'n', title: '  Ring  ', date: '2026-13-01', time: '99:00' }],
  mealGoals: { calories: '2,200', protein: '0', carbs: '', fat: '70' }
});
assert.strictEqual(messy.settings.theme, 'system');
assert.strictEqual(messy.settings.lastView, 'business');
assert.strictEqual(messy.settings.activeCategoryId, 'c1');
assert.strictEqual(messy.categories[0].name, 'Shop');
assert.strictEqual(messy.categories[0].color, '#007AFF');
assert.strictEqual(messy.tasks.length, 1);
assert.strictEqual(messy.healthItems.length, 0);
assert.strictEqual(messy.meals.length, 0);
assert.strictEqual(messy.reminders[0].date, null);
assert.strictEqual(messy.reminders[0].time, null);
assert.strictEqual(messy.mealGoals.calories, 2200);
assert.strictEqual(messy.mealGoals.protein, null);
assert.strictEqual(messy.mealGoals.fat, 70);
assert.strictEqual(L.normalize(null).healthItems.length, 2);

console.log('logic.test.js: all assertions passed');
