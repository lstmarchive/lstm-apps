/* Pure date and checklist helpers for Daily.
   No DOM and no storage. Days are civil dates in Europe/London.
   Health ticks are stored per London day, so a new day starts clear
   and finished days stay in the history. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DailyLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TZ = 'Europe/London';
  var PALETTE = ['#007AFF', '#FF9500', '#AF52DE', '#34C759', '#FF2D55', '#5AC8FA', '#FFCC00', '#FF3B30'];
  var VIEWS = { business: true, health: true, meals: true, reminders: true };
  var WEEK_INITIAL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function londonYMD(date) {
    var fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
    });
    return fmt.format(date instanceof Date ? date : new Date(date));
  }

  function londonLong(date) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long'
    }).format(date instanceof Date ? date : new Date(date));
  }

  function londonWeekday(ymd) {
    var p = ymd.split('-');
    var wd = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
    return (wd + 6) % 7;
  }

  function weekdayInitial(ymd) { return WEEK_INITIAL[londonWeekday(ymd)] || ''; }

  function addDays(ymd, n) {
    var p = ymd.split('-');
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
  }

  function uid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function byOrder(a, b) {
    return (Number(a.order) || 0) - (Number(b.order) || 0) || String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  }

  function sorted(list) { return (list || []).slice().sort(byOrder); }

  function cleanId(id) {
    var s = String(id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
    return s || uid();
  }

  function cleanDate(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return null;
    var p = v.split('-');
    var y = +p[0], m = +p[1], d = +p[2];
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return v;
  }

  function cleanTime(v) {
    if (!/^\d{2}:\d{2}$/.test(v || '')) return null;
    var p = v.split(':');
    if (+p[0] > 23 || +p[1] > 59) return null;
    return p[0] + ':' + p[1];
  }

  function validColor(c, fb) {
    return /^#[0-9A-Fa-f]{6}$/.test(c || '') ? c.toUpperCase() : (fb || PALETTE[0]);
  }

  function parseAmount(raw, opts) {
    opts = opts || {};
    var s = String(raw == null ? '' : raw).trim().replace(/,/g, '');
    if (!s) return 0;
    var n = Number(s);
    if (!isFinite(n) || n < 0) return 0;
    if (opts.integer) n = Math.round(n);
    else n = Math.round(n * 10) / 10;
    var cap = opts.cap || (opts.integer ? 100000 : 10000);
    if (n > cap) n = cap;
    return n;
  }

  function parseGoal(raw, integer) {
    var s = String(raw == null ? '' : raw).trim().replace(/,/g, '');
    if (!s) return null;
    var n = Number(s);
    if (!isFinite(n) || n <= 0) return null;
    if (integer) n = Math.round(n);
    else n = Math.round(n * 10) / 10;
    var cap = integer ? 100000 : 10000;
    if (n > cap) n = cap;
    return n;
  }

  function groupInt(n) {
    var s = String(Math.round(Number(n) || 0));
    var sign = '';
    if (s.charAt(0) === '-') { sign = '-'; s = s.slice(1); }
    return sign + s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function fmtQty(n) {
    var r = Math.round((Number(n) || 0) * 10) / 10;
    if (Math.abs(r - Math.round(r)) < 0.001) return groupInt(r);
    var sign = r < 0 ? '-' : '';
    var abs = Math.abs(r).toFixed(1);
    var bits = abs.split('.');
    return sign + bits[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + bits[1];
  }

  function defaultHealthItems() {
    return [
      { id: 'health-steps', title: 'steps', target: '15,000', order: 0, createdAt: null },
      { id: 'health-water', title: 'water', target: '3.5 L', order: 1, createdAt: null }
    ];
  }

  function defaultState() {
    return {
      version: 1,
      settings: { theme: 'system', lastView: 'business', activeCategoryId: null },
      categories: [],
      tasks: [],
      healthItems: defaultHealthItems(),
      healthDays: {},
      meals: [],
      mealGoals: { calories: null, protein: null, carbs: null, fat: null },
      reminders: []
    };
  }

  function healthLabel(item) {
    var title = String(item && item.title || '').trim();
    var target = String(item && item.target || '').trim();
    if (target && title) return target + ' ' + title;
    return target || title || 'Item';
  }

  function emptyGoals() {
    return { calories: null, protein: null, carbs: null, fat: null };
  }

  function normalizeGoals(raw) {
    raw = raw || {};
    return {
      calories: parseGoal(raw.calories, true),
      protein: parseGoal(raw.protein, false),
      carbs: parseGoal(raw.carbs, false),
      fat: parseGoal(raw.fat, false)
    };
  }

  function uniqueIds(items, idOf) {
    var seen = {};
    items.forEach(function (item) {
      var id = idOf(item);
      if (seen[id]) {
        item.id = uid();
        id = item.id;
      }
      seen[id] = true;
    });
    return items;
  }

  function normalize(raw) {
    var base = defaultState();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    var settingsIn = raw.settings || {};
    var theme = settingsIn.theme === 'light' || settingsIn.theme === 'dark' ? settingsIn.theme : 'system';
    var lastView = VIEWS[settingsIn.lastView] ? settingsIn.lastView : 'business';

    var categories = Array.isArray(raw.categories) ? raw.categories.map(function (c, i) {
      if (!c || typeof c !== 'object') return null;
      var name = String(c.name || '').trim().slice(0, 48);
      if (!name) return null;
      return {
        id: cleanId(c.id),
        name: name,
        color: validColor(c.color, PALETTE[i % PALETTE.length]),
        order: Number(c.order) || i,
        createdAt: typeof c.createdAt === 'string' ? c.createdAt.slice(0, 40) : null
      };
    }).filter(Boolean) : [];
    uniqueIds(categories, function (c) { return c.id; });
    var catIds = {};
    categories.forEach(function (c) { catIds[c.id] = true; });

    var active = settingsIn.activeCategoryId ? cleanId(settingsIn.activeCategoryId) : null;
    if (!active || !catIds[active]) active = categories.length ? sorted(categories)[0].id : null;

    var tasks = Array.isArray(raw.tasks) ? raw.tasks.map(function (t, i) {
      if (!t || typeof t !== 'object') return null;
      var title = String(t.title || '').trim().slice(0, 300);
      var categoryId = cleanId(t.categoryId);
      if (!title || !catIds[categoryId]) return null;
      return {
        id: cleanId(t.id),
        categoryId: categoryId,
        title: title,
        notes: String(t.notes || '').slice(0, 2000),
        done: !!t.done,
        order: Number(t.order) || i,
        createdAt: typeof t.createdAt === 'string' ? t.createdAt.slice(0, 40) : null
      };
    }).filter(Boolean) : [];
    uniqueIds(tasks, function (t) { return t.id; });

    var healthItems = Array.isArray(raw.healthItems) ? raw.healthItems.map(function (it, i) {
      if (!it || typeof it !== 'object') return null;
      var title = String(it.title || '').trim().slice(0, 80);
      var target = String(it.target || '').trim().slice(0, 40);
      if (!title && !target) return null;
      return {
        id: cleanId(it.id),
        title: title,
        target: target,
        order: Number(it.order) || i,
        createdAt: typeof it.createdAt === 'string' ? it.createdAt.slice(0, 40) : null
      };
    }).filter(Boolean) : defaultHealthItems();
    uniqueIds(healthItems, function (it) { return it.id; });

    var healthDays = {};
    var dayKeys = raw.healthDays && typeof raw.healthDays === 'object' ? Object.keys(raw.healthDays).filter(cleanDate).sort() : [];
    if (dayKeys.length > 800) dayKeys = dayKeys.slice(dayKeys.length - 800);
    dayKeys.forEach(function (day) {
      var rec = raw.healthDays[day] || {};
      var ticks = {};
      var src = rec.ticks && typeof rec.ticks === 'object' ? rec.ticks : {};
      Object.keys(src).forEach(function (k) {
        if (!src[k]) return;
        var id = String(k).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
        if (id) ticks[id] = true;
      });
      healthDays[day] = { ticks: ticks, complete: rec.complete === true };
    });

    var meals = Array.isArray(raw.meals) ? raw.meals.map(function (m) {
      if (!m || typeof m !== 'object') return null;
      var day = cleanDate(m.day);
      if (!day) return null;
      var name = String(m.name || '').trim().slice(0, 120);
      var calories = parseAmount(m.calories, { integer: true });
      var protein = parseAmount(m.protein);
      var carbs = parseAmount(m.carbs);
      var fat = parseAmount(m.fat);
      if (!name && !(calories || protein || carbs || fat)) return null;
      return {
        id: cleanId(m.id),
        day: day,
        name: name || 'Meal',
        calories: calories,
        protein: protein,
        carbs: carbs,
        fat: fat,
        createdAt: typeof m.createdAt === 'string' ? m.createdAt.slice(0, 40) : null
      };
    }).filter(Boolean) : [];
    uniqueIds(meals, function (m) { return m.id; });

    var reminders = Array.isArray(raw.reminders) ? raw.reminders.map(function (r, i) {
      if (!r || typeof r !== 'object') return null;
      var title = String(r.title || '').trim().slice(0, 300);
      if (!title) return null;
      return {
        id: cleanId(r.id),
        title: title,
        notes: String(r.notes || '').slice(0, 2000),
        date: cleanDate(r.date),
        time: cleanTime(r.time),
        done: !!r.done,
        order: Number(r.order) || i,
        createdAt: typeof r.createdAt === 'string' ? r.createdAt.slice(0, 40) : null
      };
    }).filter(Boolean) : [];
    uniqueIds(reminders, function (r) { return r.id; });

    return {
      version: 1,
      settings: { theme: theme, lastView: lastView, activeCategoryId: active },
      categories: categories,
      tasks: tasks,
      healthItems: healthItems,
      healthDays: healthDays,
      meals: meals,
      mealGoals: normalizeGoals(raw.mealGoals),
      reminders: reminders
    };
  }

  function exportDocument(state, iso) {
    var snap = clone(normalize(state));
    return {
      app: 'daily',
      version: 1,
      exportedAt: typeof iso === 'string' && iso ? iso : new Date().toISOString(),
      state: snap
    };
  }

  function importDocument(raw) {
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); }
      catch (e) { throw new Error('That file is not valid JSON.'); }
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('That file is not a Daily backup.');
    if (raw.app !== 'daily') throw new Error('That file is not a Daily backup.');
    if (raw.version !== 1) throw new Error('This backup is from a different version of Daily.');
    if (!raw.state || typeof raw.state !== 'object' || Array.isArray(raw.state)) throw new Error('That backup has no data.');
    return normalize(raw.state);
  }

  function dayRecord(state, day) {
    return (state.healthDays && state.healthDays[day]) || null;
  }

  function healthView(state, day) {
    var rec = dayRecord(state, day);
    var ticks = rec && rec.ticks || {};
    return sorted(state.healthItems).map(function (item) {
      return {
        id: item.id,
        title: item.title,
        target: item.target,
        label: healthLabel(item),
        order: item.order,
        done: !!ticks[item.id]
      };
    });
  }

  function healthProgress(state, day) {
    var items = healthView(state, day);
    var done = items.filter(function (it) { return it.done; }).length;
    return { done: done, total: items.length, complete: items.length > 0 && done === items.length };
  }

  function setHealthTick(state, day, itemId, done) {
    var next = clone(state);
    if (!cleanDate(day)) return next;
    var known = (next.healthItems || []).some(function (it) { return it.id === itemId; });
    if (!known) return next;
    if (!next.healthDays) next.healthDays = {};
    if (!next.healthDays[day]) next.healthDays[day] = { ticks: {}, complete: false };
    var ticks = next.healthDays[day].ticks;
    if (done) ticks[itemId] = true;
    else delete ticks[itemId];
    var items = next.healthItems || [];
    next.healthDays[day].complete = items.length > 0 && items.every(function (it) { return !!ticks[it.id]; });
    return next;
  }

  function recomputeToday(state, today) {
    var next = clone(state);
    if (!cleanDate(today) || !next.healthDays || !next.healthDays[today]) return next;
    var ticks = next.healthDays[today].ticks || {};
    var items = next.healthItems || [];
    next.healthDays[today].complete = items.length > 0 && items.every(function (it) { return !!ticks[it.id]; });
    return next;
  }

  function isCompleteDay(state, day) {
    var rec = dayRecord(state, day);
    return !!(rec && rec.complete);
  }

  function healthStreak(state, today) {
    if (!state || !state.healthItems || !state.healthItems.length || !cleanDate(today)) return 0;
    var day = isCompleteDay(state, today) ? today : addDays(today, -1);
    var n = 0;
    while (isCompleteDay(state, day) && n < 5000) {
      n++;
      day = addDays(day, -1);
    }
    return n;
  }

  function healthHistory(state, today, count) {
    count = count || 14;
    var out = [];
    if (!cleanDate(today)) return out;
    for (var i = count - 1; i >= 0; i--) {
      var day = addDays(today, -i);
      out.push({
        day: day,
        complete: isCompleteDay(state, day),
        isToday: day === today,
        initial: weekdayInitial(day)
      });
    }
    return out;
  }

  function deleteCategory(state, id) {
    var next = clone(state);
    next.categories = (next.categories || []).filter(function (c) { return c.id !== id; });
    next.tasks = (next.tasks || []).filter(function (t) { return t.categoryId !== id; });
    if (next.settings.activeCategoryId === id) {
      var left = sorted(next.categories);
      next.settings.activeCategoryId = left.length ? left[0].id : null;
    }
    return next;
  }

  function reorder(list, ids) {
    var order = {};
    (ids || []).forEach(function (id, i) { order[id] = i; });
    var changed = false;
    (list || []).forEach(function (item) {
      if (!Object.prototype.hasOwnProperty.call(order, item.id)) return;
      if (item.order !== order[item.id]) {
        item.order = order[item.id];
        changed = true;
      }
    });
    return changed;
  }

  function moveBy(list, id, delta) {
    var items = sorted(list);
    var idx = -1;
    for (var i = 0; i < items.length; i++) if (items[i].id === id) idx = i;
    if (idx < 0) return false;
    var next = idx + delta;
    if (next < 0 || next >= items.length) return false;
    var swap = items[next];
    items[next] = items[idx];
    items[idx] = swap;
    items.forEach(function (item, i) { item.order = i; });
    return true;
  }

  function activeCategory(state) {
    var cats = sorted(state.categories);
    if (!cats.length) return null;
    var id = state.settings && state.settings.activeCategoryId;
    for (var i = 0; i < cats.length; i++) if (cats[i].id === id) return cats[i];
    return cats[0];
  }

  function tasksFor(state, categoryId) {
    return (state.tasks || []).filter(function (t) { return t.categoryId === categoryId; }).sort(byOrder);
  }

  function mealsForDay(state, day) {
    return (state.meals || []).filter(function (m) { return m.day === day; }).sort(function (a, b) {
      return String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.id).localeCompare(String(b.id));
    });
  }

  function mealTotals(list) {
    var totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    (list || []).forEach(function (m) {
      totals.calories += Number(m.calories) || 0;
      totals.protein += Number(m.protein) || 0;
      totals.carbs += Number(m.carbs) || 0;
      totals.fat += Number(m.fat) || 0;
    });
    totals.calories = Math.round(totals.calories);
    totals.protein = Math.round(totals.protein * 10) / 10;
    totals.carbs = Math.round(totals.carbs * 10) / 10;
    totals.fat = Math.round(totals.fat * 10) / 10;
    return totals;
  }

  function goalRatio(total, goal) {
    if (goal == null || !(Number(goal) > 0)) return null;
    return (Number(total) || 0) / Number(goal);
  }

  function shiftDay(ymd, delta, today) {
    var next = addDays(ymd, delta);
    if (today && next > today) return today;
    return next;
  }

  function sortReminders(list) {
    return (list || []).slice().sort(function (a, b) {
      if (!!a.done !== !!b.done) return a.done ? 1 : -1;
      var ad = a.date || '9999-99-99';
      var bd = b.date || '9999-99-99';
      if (ad !== bd) return ad < bd ? -1 : 1;
      var at = a.time || '99:99';
      var bt = b.time || '99:99';
      if (at !== bt) return at < bt ? -1 : 1;
      return (Number(a.order) || 0) - (Number(b.order) || 0);
    });
  }

  function reminderOverdue(r, today) {
    return !!(r && !r.done && r.date && today && r.date < today);
  }

  function fmtDue(ymd, today) {
    if (!ymd) return '';
    if (today && ymd === today) return 'Today';
    if (today && ymd === addDays(today, 1)) return 'Tomorrow';
    if (today && ymd === addDays(today, -1)) return 'Yesterday';
    var p = ymd.split('-');
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    var sameYear = !today || today.slice(0, 4) === ymd.slice(0, 4);
    return dt.toLocaleDateString('en-GB', {
      weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
      year: sameYear ? undefined : 'numeric'
    });
  }

  function fmtDayHeading(ymd) {
    var p = String(ymd || '').split('-');
    if (p.length !== 3) return '';
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return dt.toLocaleDateString('en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'
    });
  }

  function fmtTimeHM(hm) {
    if (!hm) return '';
    var p = hm.split(':');
    var h = +p[0], m = +p[1] || 0;
    var ap = h >= 12 ? 'pm' : 'am';
    var hr = h % 12 || 12;
    return hr + ':' + pad(m) + ' ' + ap;
  }

  return {
    TZ: TZ,
    PALETTE: PALETTE,
    londonYMD: londonYMD,
    londonLong: londonLong,
    londonWeekday: londonWeekday,
    weekdayInitial: weekdayInitial,
    addDays: addDays,
    uid: uid,
    clone: clone,
    byOrder: byOrder,
    sorted: sorted,
    cleanDate: cleanDate,
    cleanTime: cleanTime,
    validColor: validColor,
    parseAmount: parseAmount,
    parseGoal: parseGoal,
    groupInt: groupInt,
    fmtQty: fmtQty,
    defaultState: defaultState,
    healthLabel: healthLabel,
    normalize: normalize,
    exportDocument: exportDocument,
    importDocument: importDocument,
    healthView: healthView,
    healthProgress: healthProgress,
    setHealthTick: setHealthTick,
    recomputeToday: recomputeToday,
    healthStreak: healthStreak,
    healthHistory: healthHistory,
    deleteCategory: deleteCategory,
    reorder: reorder,
    moveBy: moveBy,
    activeCategory: activeCategory,
    tasksFor: tasksFor,
    mealsForDay: mealsForDay,
    mealTotals: mealTotals,
    goalRatio: goalRatio,
    shiftDay: shiftDay,
    sortReminders: sortReminders,
    reminderOverdue: reminderOverdue,
    fmtDue: fmtDue,
    fmtDayHeading: fmtDayHeading,
    fmtTimeHM: fmtTimeHM,
    emptyGoals: emptyGoals
  };
});
