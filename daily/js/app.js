/* Daily — on-device phone app. No network, no account, no analytics. */
(function () {
  'use strict';

  var SVG = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    handle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 7h2.2v2.2H8zm5.8 0H16v2.2h-2.2zM8 11h2.2v2.2H8zm5.8 0H16v2.2h-2.2zM8 15h2.2v2.2H8zm5.8 0H16v2.2h-2.2z"/></svg>',
    business: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 7V5.8A1.8 1.8 0 019.8 4h4.4A1.8 1.8 0 0116 5.8V7M3 12.5h18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    health: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0112 8a3.8 3.8 0 017 2.8C19 15.6 12 20 12 20z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    meals: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v8a2.5 2.5 0 002.5 2.5H8M8 3v18M16 3v7h3.2V3M16 10v11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V10a6 6 0 1112 0v6l1.5 2H4.5L6 16z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 19a2 2 0 004 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };

  var TABS = [
    ['business', 'Business', SVG.business],
    ['health', 'Health', SVG.health],
    ['meals', 'Meals', SVG.meals],
    ['reminders', 'Reminders', SVG.bell]
  ];

  var state = DailyLogic.defaultState();
  var route = { view: 'business', tab: 'business' };
  var backStack = [];
  var mealsDay = null;
  var clockOverride = null;
  var lastCivilDay = null;
  var sheetColor = DailyLogic.PALETTE[0];
  var pendingImport = null;
  var pendingDeleteId = null;
  var toastTimer = 0;
  var closeTimer = 0;
  var renderKey = '';
  var suppressClick = false;
  var booted = false;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function today() {
    if (clockOverride) return clockOverride;
    return DailyLogic.londonYMD(new Date());
  }
  function uid() { return DailyLogic.uid(); }
  function persist() { return DailyStore.save(state); }
  function nextOrder(list) {
    var n = -1;
    (list || []).forEach(function (item) {
      var o = Number(item.order) || 0;
      if (o > n) n = o;
    });
    return n + 1;
  }
  function tooMany(list, max) {
    if ((list || []).length >= max) {
      toast('That list is full');
      return true;
    }
    return false;
  }
  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function categoryById(id) { return byId(state.categories, id); }
  function taskById(id) { return byId(state.tasks, id); }
  function healthById(id) { return byId(state.healthItems, id); }
  function mealById(id) { return byId(state.meals, id); }
  function reminderById(id) { return byId(state.reminders, id); }
  function viewedMealDay() {
    var t = today();
    if (!mealsDay || !DailyLogic.cleanDate(mealsDay) || mealsDay > t) return t;
    return mealsDay;
  }
  function nextColor() {
    var used = {};
    state.categories.forEach(function (c) {
      var color = DailyLogic.validColor(c.color);
      used[color] = (used[color] || 0) + 1;
    });
    var best = DailyLogic.PALETTE[0];
    var bestN = 1e9;
    DailyLogic.PALETTE.forEach(function (c) {
      var n = used[c] || 0;
      if (n < bestN) { bestN = n; best = c; }
    });
    return best;
  }
  function field(id) {
    var el = document.getElementById(id);
    return el ? el.value : '';
  }
  function shake(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    try { el.focus(); } catch (e) {}
  }
  function goalField(n) { return n == null || n === '' ? '' : String(n); }

  function applyTheme(theme) {
    var systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var dark = theme === 'dark' || (theme !== 'light' && systemDark);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#000000' : '#F2F2F7');
    try { localStorage.setItem('daily-theme', theme || 'system'); } catch (e) {}
  }

  function checkBtn(on, color, act, id, name) {
    var action = on ? 'Completed' : 'Mark complete';
    var label = name ? action + ', ' + name : action;
    return '<button type="button" class="check' + (on ? ' on' : '') + '" style="--c:' + DailyLogic.validColor(color) + '" data-act="' + act + '" data-id="' + esc(id) + '" aria-label="' + esc(label) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><i>' + SVG.check + '</i></button>';
  }
  function header(opts) {
    var left = opts.back
      ? '<button type="button" class="icon-btn back" data-act="back" aria-label="Back">' + SVG.back + '</button>'
      : '<button type="button" class="icon-btn" data-act="settings" aria-label="Settings">' + SVG.gear + '</button>';
    var right = opts.plus
      ? '<button type="button" class="icon-btn" data-act="add" aria-label="' + esc(opts.plusLabel || 'Add') + '">' + SVG.plus + '</button>'
      : '<span class="top-side"></span>';
    var mark = '<img class="brand-mark" src="icons/icon-192.png" alt="">';
    return '<div class="topbar">' + left + '<div class="inline-title">' + mark + '<span>' + esc(opts.title) + '</span></div>' + right + '</div>' +
      '<h1 class="large-title">' + mark + '<span>' + esc(opts.title) + '</span></h1>' +
      (opts.sub ? '<p class="subtitle">' + esc(opts.sub) + '</p>' : '');
  }
  function tabbarHTML() {
    var current = route.tab;
    return '<div class="tabbar-row">' + TABS.map(function (item) {
      var on = current === item[0];
      return '<button type="button" class="tab" data-act="goto" data-view="' + item[0] + '"' +
        (on ? ' aria-current="page"' : '') + ' aria-label="' + item[1] + '">' + item[2] + '<b>' + item[1] + '</b></button>';
    }).join('') + '</div>';
  }

  function taskRow(t, color) {
    return '<article class="task reorder" data-id="' + esc(t.id) + '"><div class="task-inner">' +
      '<button type="button" class="handle" aria-label="Reorder">' + SVG.handle + '</button>' +
      checkBtn(!!t.done, color, 'toggle-task', t.id, t.title) +
      '<button type="button" class="task-main" data-act="edit-task" data-id="' + esc(t.id) + '">' +
      '<div class="task-title' + (t.done ? ' done' : '') + '"><span class="name">' + esc(t.title) + '</span></div>' +
      (t.notes ? '<div class="notes">' + esc(t.notes) + '</div>' : '') +
      '</button></div></article>';
  }
  function catBar(activeId) {
    var cats = DailyLogic.sorted(state.categories);
    var chips = cats.map(function (c) {
      var on = c.id === activeId;
      return '<button type="button" class="cat' + (on ? ' on' : '') + '" style="--c:' + DailyLogic.validColor(c.color) + '" data-act="select-category" data-id="' + esc(c.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><i></i>' + esc(c.name) + '</button>';
    }).join('');
    return '<div class="cat-scroll">' + chips +
      '<button type="button" class="cat add" data-act="add-category">New</button>' +
      (cats.length ? '<button type="button" class="cat edit" data-act="manage-categories">Edit</button>' : '') +
      '</div>';
  }
  function categoryRow(c) {
    var tasks = DailyLogic.tasksFor(state, c.id);
    var open = tasks.filter(function (t) { return !t.done; }).length;
    return '<article class="task reorder" data-id="' + esc(c.id) + '"><div class="task-inner">' +
      '<button type="button" class="handle" aria-label="Reorder ' + esc(c.name) + '">' + SVG.handle + '</button>' +
      '<button type="button" class="task-main" data-act="edit-category" data-id="' + esc(c.id) + '">' +
      '<div class="task-title"><i class="color-dot" style="background:' + DailyLogic.validColor(c.color) + '"></i><span class="name">' + esc(c.name) + '</span></div>' +
      '<div class="meta"><span>' + open + ' open · ' + tasks.length + ' task' + (tasks.length === 1 ? '' : 's') + '</span></div>' +
      '</button></div></article>';
  }

  function viewBusiness() {
    var cat = DailyLogic.activeCategory(state);
    if (!cat) {
      return header({ title: 'Business', sub: DailyLogic.fmtDayHeading(today()), plus: true, plusLabel: 'New category' }) +
        '<div class="page"><div class="empty"><strong>Add a category</strong>Split the work into lists you name. Each list keeps its own tasks.</div>' +
        '<div class="inset"><button type="button" class="cell" data-act="add-category"><span>New category</span></button></div>' +
        '<p class="hint">Reorder, rename and delete lists from Edit once you have one.</p></div>';
    }
    if (state.settings.activeCategoryId !== cat.id) state.settings.activeCategoryId = cat.id;
    var tasks = DailyLogic.tasksFor(state, cat.id);
    var open = tasks.filter(function (t) { return !t.done; }).length;
    var list = tasks.length
      ? '<div class="inset"><div class="reorder-list" data-reorder="tasks">' + tasks.map(function (t) { return taskRow(t, cat.color); }).join('') + '</div></div>'
      : '<div class="empty"><strong>Nothing in ' + esc(cat.name) + '</strong>Add a task, then tick it off.</div>';
    return header({ title: 'Business', sub: DailyLogic.fmtDayHeading(today()), plus: true, plusLabel: 'New task' }) +
      '<div class="page">' + catBar(cat.id) +
      '<div class="inset"><form class="quick" data-act="quick-task"><span class="plus-fake" aria-hidden="true"></span>' +
      '<input name="title" placeholder="New task" aria-label="New task" autocomplete="off" enterkeyhint="done" maxlength="300"></form></div>' +
      '<div class="section-h"><h2>' + esc(cat.name) + '</h2><span class="count">' + open + ' open</span></div>' +
      list + '</div>';
  }
  function viewCategories() {
    var rows = DailyLogic.sorted(state.categories).map(categoryRow).join('');
    var body = rows
      ? '<div class="inset"><div class="reorder-list" data-reorder="categories">' + rows + '</div></div>'
      : '<div class="empty"><strong>No categories</strong>Add one and give it a name.</div>';
    return header({ title: 'Categories', sub: 'Drag to reorder', back: true, plus: true, plusLabel: 'New category' }) +
      '<div class="page">' + body +
      '<p class="hint">Tap a category to rename it, change its colour, or delete it. Deleting a category deletes its tasks on this phone.</p></div>';
  }
  function viewHealth() {
    var day = today();
    var items = DailyLogic.healthView(state, day);
    var progress = DailyLogic.healthProgress(state, day);
    var streak = DailyLogic.healthStreak(state, day);
    var history = DailyLogic.healthHistory(state, day, 14);
    var summary = items.length
      ? '<div class="summary"><div><b id="streak">' + streak + '</b><span>day streak</span></div>' +
        '<div><b id="health-done">' + progress.done + ' of ' + progress.total + '</b><span>done today</span></div></div>' +
        (progress.complete ? '<p class="hint done-line">All done for today.</p>' : '')
      : '';
    var list = items.length
      ? '<div class="inset">' + items.map(function (it) {
        return '<article class="task reorder" data-id="' + esc(it.id) + '"><div class="task-inner">' +
          '<button type="button" class="handle" aria-label="Reorder">' + SVG.handle + '</button>' +
          checkBtn(it.done, '#34C759', 'toggle-health', it.id, it.label) +
          '<button type="button" class="task-main" data-act="edit-health" data-id="' + esc(it.id) + '">' +
          '<div class="task-title' + (it.done ? ' done' : '') + '"><span class="name">' + esc(it.label) + '</span></div>' +
          '</button></div></article>';
      }).join('') + '</div>'
      : '<div class="empty"><strong>No health items</strong>Add steps, water, or anything you tick once a day.</div>';
    var histLabel = history.map(function (d) {
      return DailyLogic.fmtDue(d.day, day) + (d.complete ? ' done' : ' not done');
    }).join(', ');
    var strip = items.length
      ? '<section class="inset" aria-label="Last 14 days. ' + esc(histLabel) + '"><div class="card-h"><h2>Last 14 days</h2></div>' +
        '<div class="history">' + history.map(function (d) {
          return '<div class="d' + (d.complete ? ' done' : '') + (d.isToday ? ' today' : '') + '"><span>' + esc(d.initial) + '</span><i></i></div>';
        }).join('') + '</div></section>'
      : '';
    return header({ title: 'Health', sub: DailyLogic.fmtDayHeading(day), plus: true, plusLabel: 'Add health item' }) +
      '<div class="page" id="health-page">' + summary +
      '<div class="section-h"><h2>Today</h2></div>' + list + strip +
      '<p class="hint">Ticks clear at midnight, London time. A day counts toward the streak when every item is ticked. Finished days stay on this phone.</p></div>';
  }
  function goalLine(label, text, ratio) {
    if (ratio == null) return '';
    var pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
    var over = ratio > 1;
    return '<div class="goal-line"><div class="k"><span>' + esc(label) + '</span><span>' + esc(text) + '</span></div>' +
      '<div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="' + esc(label) + '">' +
      '<i style="width:' + pct + '%;background:' + (over ? 'var(--orange)' : 'var(--blue)') + '"></i></div></div>';
  }
  function viewMeals() {
    var day = viewedMealDay();
    var t = today();
    var meals = DailyLogic.mealsForDay(state, day);
    var totals = DailyLogic.mealTotals(meals);
    var goals = state.mealGoals || DailyLogic.emptyGoals();
    var label = day === t ? 'Today' : (day === DailyLogic.addDays(t, -1) ? 'Yesterday' : DailyLogic.fmtDue(day, t));
    var onToday = day === t;
    var nav = '<div class="day-nav"><button type="button" class="icon-btn back" data-act="meal-prev" aria-label="Previous day">' + SVG.back + '</button>' +
      '<div class="mid" id="meal-day"><strong>' + esc(label) + '</strong><span>' + esc(DailyLogic.fmtDayHeading(day)) + '</span></div>' +
      '<button type="button" class="icon-btn" data-act="meal-next" aria-label="Next day"' + (onToday ? ' disabled' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true" style="transform:scaleX(-1)"><path d="M14.5 5.5L8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>';
    var card = '<div class="summary totals" id="totals"><div><b id="kcal-total">' + esc(DailyLogic.groupInt(totals.calories)) + '</b><span>kcal</span></div>' +
      '<div><b id="protein-total">' + esc(DailyLogic.fmtQty(totals.protein)) + 'g</b><span>protein</span></div>' +
      '<div><b id="carb-total">' + esc(DailyLogic.fmtQty(totals.carbs)) + 'g</b><span>carbs</span></div>' +
      '<div><b id="fat-total">' + esc(DailyLogic.fmtQty(totals.fat)) + 'g</b><span>fat</span></div></div>';
    var bars = goalLine('Calories', DailyLogic.groupInt(totals.calories) + (goals.calories ? ' / ' + DailyLogic.groupInt(goals.calories) : ''), DailyLogic.goalRatio(totals.calories, goals.calories)) +
      goalLine('Protein', DailyLogic.fmtQty(totals.protein) + 'g' + (goals.protein ? ' / ' + DailyLogic.fmtQty(goals.protein) + 'g' : ''), DailyLogic.goalRatio(totals.protein, goals.protein)) +
      goalLine('Carbs', DailyLogic.fmtQty(totals.carbs) + 'g' + (goals.carbs ? ' / ' + DailyLogic.fmtQty(goals.carbs) + 'g' : ''), DailyLogic.goalRatio(totals.carbs, goals.carbs)) +
      goalLine('Fat', DailyLogic.fmtQty(totals.fat) + 'g' + (goals.fat ? ' / ' + DailyLogic.fmtQty(goals.fat) + 'g' : ''), DailyLogic.goalRatio(totals.fat, goals.fat));
    var goalsBlock = '<section class="inset"><div class="card-h"><h2>Daily goals</h2><button type="button" data-act="edit-goals">' + (bars ? 'Edit' : 'Set') + '</button></div>' +
      (bars || '<p class="hint">Optional. Leave a goal blank and its bar stays hidden.</p>') + '</section>';
    var list = meals.length
      ? '<div class="inset">' + meals.map(function (m) {
        var bits = DailyLogic.groupInt(m.calories) + ' kcal · P ' + DailyLogic.fmtQty(m.protein) + ' · C ' + DailyLogic.fmtQty(m.carbs) + ' · F ' + DailyLogic.fmtQty(m.fat);
        return '<button type="button" class="day-item" data-act="edit-meal" data-id="' + esc(m.id) + '" aria-label="' + esc(m.name + ', ' + bits) + '"><b>' + esc(m.name) + '</b><span>' + esc(bits) + '</span></button>';
      }).join('') + '</div>'
      : '<div class="empty"><strong>No meals this day</strong>Add one and type the calories, protein, carbs and fat.</div>';
    return header({ title: 'Meals', sub: 'Calories and macros', plus: true, plusLabel: 'Add meal' }) +
      '<div class="page">' + nav + card + goalsBlock +
      '<div class="section-h"><h2>Meals</h2><span class="count">' + meals.length + '</span></div>' + list +
      '<p class="hint">Numbers are what you type. Nothing is looked up or sent off this phone.</p></div>';
  }
  function viewReminders() {
    var day = today();
    var items = DailyLogic.sortReminders(state.reminders);
    var list = items.length
      ? '<div class="inset">' + items.map(function (r) {
        var meta = '';
        if (r.date) meta = DailyLogic.fmtDue(r.date, day) + (r.time ? ' · ' + DailyLogic.fmtTimeHM(r.time) : '');
        var due = DailyLogic.reminderOverdue(r, day);
        return '<article class="task" data-id="' + esc(r.id) + '"><div class="task-inner">' +
          checkBtn(!!r.done, '#007AFF', 'toggle-reminder', r.id, r.title) +
          '<button type="button" class="task-main" data-act="edit-reminder" data-id="' + esc(r.id) + '">' +
          '<div class="task-title' + (r.done ? ' done' : '') + '"><span class="name">' + esc(r.title) + '</span></div>' +
          (r.notes ? '<div class="notes">' + esc(r.notes) + '</div>' : '') +
          (meta ? '<div class="meta">' + (due ? '<span class="pill">Due</span>' : '') + '<span>' + esc(meta) + '</span></div>' : '') +
          '</button></div></article>';
      }).join('') + '</div>'
      : '<div class="empty"><strong>Nothing waiting</strong>A place for reminders that do not belong on the other lists.</div>';
    return header({ title: 'Reminders', sub: 'Kept on this phone', plus: true, plusLabel: 'New reminder' }) +
      '<div class="page"><div class="inset"><form class="quick" data-act="quick-reminder"><span class="plus-fake" aria-hidden="true"></span>' +
      '<input name="title" placeholder="New reminder" aria-label="New reminder" autocomplete="off" enterkeyhint="done" maxlength="300"></form></div>' +
      list + '<p class="hint">Date and time are optional. Open a reminder to add them. Ticked ones stay until you delete them.</p></div>';
  }
  function viewSettings() {
    var theme = state.settings.theme || 'system';
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone;
    var install = standalone
      ? 'This copy is already on your Home Screen. It runs full screen, including with no signal, after the first open.'
      : 'On iPhone, open the Share sheet and tap Add to Home Screen. On Android, open the browser menu and tap Install app or Add to Home screen. You get the icon, full screen, and offline use after the first open.';
    var seg = '<div class="seg" role="group" aria-label="Appearance">' + ['system', 'light', 'dark'].map(function (t) {
      var on = theme === t;
      return '<button type="button" data-act="theme" data-theme="' + t + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + t.charAt(0).toUpperCase() + t.slice(1) + '</button>';
    }).join('') + '</div>';
    return header({ title: 'Settings', sub: 'On this phone only', back: true }) +
      '<div class="page"><p class="block-h">Appearance</p>' + seg +
      '<p class="block-h">Backup</p><div class="inset">' +
      '<button type="button" class="cell" data-act="export"><span>Export JSON</span></button>' +
      '<button type="button" class="cell" data-act="import"><span>Import JSON</span></button>' +
      '<button type="button" class="cell danger" data-act="reset"><span>Erase everything on this phone</span></button></div>' +
      '<p class="hint">Export writes a JSON file through the share sheet or a download. Import replaces what is on this phone. Nothing is uploaded.</p>' +
      '<p class="foot">' + esc(install) + ' Days and the midnight reset use Europe/London. No account, no analytics.</p></div>';
  }

  function viewHTML() {
    if (route.view === 'health') return viewHealth();
    if (route.view === 'meals') return viewMeals();
    if (route.view === 'reminders') return viewReminders();
    if (route.view === 'settings') return viewSettings();
    if (route.view === 'categories') return viewCategories();
    return viewBusiness();
  }

  function render() {
    var screen = document.getElementById('screen');
    var key = route.view + ':' + (state.settings.activeCategoryId || '') + ':' + viewedMealDay() + ':' + today();
    var keep = key === renderKey && screen.innerHTML;
    var top = keep ? screen.scrollTop : 0;
    screen.innerHTML = viewHTML();
    screen.dataset.view = route.view;
    screen.dataset.today = today();
    document.getElementById('tabbar').innerHTML = tabbarHTML();
    screen.scrollTop = top;
    screen.classList.toggle('compact', screen.scrollTop > 36);
    if (!keep) {
      var page = screen.querySelector('.page');
      if (page) page.classList.add('view-in');
      var chip = screen.querySelector('.cat.on');
      if (chip && chip.scrollIntoView) chip.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
    renderKey = key;
  }

  function toast(msg, actionLabel, fn) {
    var el = document.getElementById('toast');
    el.innerHTML = '<span>' + esc(msg) + '</span>' + (actionLabel ? '<button type="button" id="toast-act">' + esc(actionLabel) + '</button>' : '');
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, actionLabel ? 5200 : 2400);
    var btn = document.getElementById('toast-act');
    if (btn) btn.onclick = function () { el.classList.remove('on'); if (fn) fn(); };
  }
  function openOverlay(html) {
    var el = document.getElementById('overlay');
    var toastEl = document.getElementById('toast');
    if (toastEl) toastEl.classList.remove('on');
    clearTimeout(toastTimer);
    clearTimeout(closeTimer);
    el.innerHTML = html;
    el.classList.remove('out');
    el.classList.add('on');
    document.body.classList.add('sheet-open');
    var field = el.querySelector('input, textarea');
    if (field) setTimeout(function () { try { field.focus(); } catch (e) {} }, 60);
  }
  function closeOverlay() {
    var el = document.getElementById('overlay');
    if (!el.classList.contains('on')) return;
    document.body.classList.remove('sheet-open');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      clearTimeout(closeTimer);
      el.classList.remove('on', 'out');
      el.innerHTML = '';
      return;
    }
    el.classList.add('out');
    clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      el.classList.remove('on', 'out');
      el.innerHTML = '';
    }, 260);
  }
  function openConfirm(message, okLabel, act, danger) {
    openOverlay(
      '<div class="backdrop" data-act="close"></div>' +
      '<div class="actionsheet" role="dialog" aria-modal="true" aria-labelledby="confirm-title">' +
      '<div class="group"><p id="confirm-title">' + esc(message) + '</p>' +
      '<button type="button" class="' + (danger ? 'destructive' : '') + '" data-act="' + act + '">' + esc(okLabel) + '</button></div>' +
      '<button type="button" class="cancel" data-act="close">Cancel</button></div>'
    );
  }
  function swatches(current) {
    return DailyLogic.PALETTE.map(function (c) {
      var on = c === current;
      return '<button type="button" data-act="pick-color" data-color="' + c + '" class="' + (on ? 'on' : '') + '" style="background:' + c + '" aria-label="Colour ' + c + '"></button>';
    }).join('');
  }
  function sheetShell(act, id, title, body) {
    return '<div class="backdrop" data-act="close"></div>' +
      '<form class="sheet" novalidate data-act="' + act + '" data-id="' + esc(id || '') + '" role="dialog" aria-modal="true" aria-labelledby="sheet-title">' +
      '<div class="grabber"></div><div class="sheet-bar">' +
      '<button type="button" class="text-btn" data-act="close">Cancel</button>' +
      '<h2 id="sheet-title">' + esc(title) + '</h2>' +
      '<button type="submit" class="text-btn">Save</button></div>' +
      '<div class="sheet-body">' + body + '</div></form>';
  }

  function openCategorySheet(cat) {
    sheetColor = cat ? DailyLogic.validColor(cat.color) : nextColor();
    var moves = cat
      ? '<div class="move-row"><button type="button" data-act="move-category" data-dir="-1" data-id="' + esc(cat.id) + '">Move up</button>' +
        '<button type="button" data-act="move-category" data-dir="1" data-id="' + esc(cat.id) + '">Move down</button></div>'
      : '';
    var del = cat
      ? '<div class="inset"><button type="button" class="cell danger" data-act="ask-delete-category" data-id="' + esc(cat.id) + '"><span>Delete category</span></button></div>'
      : '';
    var body = '<div class="inset"><div class="cell"><span>Name</span>' +
      '<input id="field-name" type="text" maxlength="48" value="' + esc(cat ? cat.name : '') + '" aria-label="Category name" autocomplete="off" enterkeyhint="done"></div></div>' +
      '<p class="block-h">Colour</p><div class="swatches">' + swatches(sheetColor) + '</div>' + moves + del;
    openOverlay(sheetShell('save-category', cat && cat.id, cat ? 'Edit category' : 'New category', body));
  }
  function openTaskSheet(task) {
    var body = '<input id="task-title" class="title-field" type="text" maxlength="300" placeholder="Task" aria-label="Task" value="' + esc(task ? task.title : '') + '" autocomplete="off">' +
      '<textarea id="task-notes" class="notes-field" maxlength="2000" placeholder="Notes" aria-label="Notes">' + esc(task ? task.notes : '') + '</textarea>' +
      (task ? '<div class="inset"><button type="button" class="cell danger" data-act="delete-task" data-id="' + esc(task.id) + '"><span>Delete task</span></button></div>' : '');
    openOverlay(sheetShell('save-task', task && task.id, task ? 'Edit task' : 'New task', body));
  }
  function openHealthSheet(item) {
    var body = '<div class="inset"><div class="stack-row"><label for="health-target">Target</label>' +
      '<input id="health-target" type="text" maxlength="40" value="' + esc(item ? item.target : '') + '" placeholder="15,000" autocomplete="off"></div>' +
      '<div class="stack-row"><label for="health-name">Name</label>' +
      '<input id="health-name" type="text" maxlength="80" value="' + esc(item ? item.title : '') + '" placeholder="steps" autocomplete="off"></div></div>' +
      '<p class="hint">Shown as the target, then the name. For example, 15,000 steps.</p>' +
      (item ? '<div class="inset"><button type="button" class="cell danger" data-act="delete-health" data-id="' + esc(item.id) + '"><span>Delete item</span></button></div>' : '');
    openOverlay(sheetShell('save-health', item && item.id, item ? 'Edit item' : 'New item', body));
  }
  function openMealSheet(meal) {
    function num(v) { return meal ? esc(String(v)) : ''; }
    var body = '<input id="meal-name" class="title-field" type="text" maxlength="120" placeholder="Meal" aria-label="Meal name" value="' + esc(meal ? meal.name : '') + '" autocomplete="off">' +
      '<div class="inset"><div class="stack-row"><label for="meal-cal">Calories</label><input id="meal-cal" type="text" inputmode="decimal" value="' + num(meal && meal.calories) + '" placeholder="0" aria-label="Calories"></div>' +
      '<div class="stack-row"><label for="meal-protein">Protein g</label><input id="meal-protein" type="text" inputmode="decimal" value="' + num(meal && meal.protein) + '" placeholder="0" aria-label="Protein grams"></div>' +
      '<div class="stack-row"><label for="meal-carbs">Carbs g</label><input id="meal-carbs" type="text" inputmode="decimal" value="' + num(meal && meal.carbs) + '" placeholder="0" aria-label="Carb grams"></div>' +
      '<div class="stack-row"><label for="meal-fat">Fat g</label><input id="meal-fat" type="text" inputmode="decimal" value="' + num(meal && meal.fat) + '" placeholder="0" aria-label="Fat grams"></div></div>' +
      (meal ? '<div class="inset"><button type="button" class="cell danger" data-act="delete-meal" data-id="' + esc(meal.id) + '"><span>Delete meal</span></button></div>' : '');
    openOverlay(sheetShell('save-meal', meal && meal.id, meal ? 'Edit meal' : 'New meal', body));
  }
  function openGoalsSheet() {
    var g = state.mealGoals || DailyLogic.emptyGoals();
    var body = '<div class="inset"><div class="stack-row"><label for="goal-cal">Calories</label><input id="goal-cal" type="text" inputmode="decimal" value="' + esc(goalField(g.calories)) + '" placeholder="Blank" aria-label="Calorie goal"></div>' +
      '<div class="stack-row"><label for="goal-protein">Protein g</label><input id="goal-protein" type="text" inputmode="decimal" value="' + esc(goalField(g.protein)) + '" placeholder="Blank" aria-label="Protein goal"></div>' +
      '<div class="stack-row"><label for="goal-carbs">Carbs g</label><input id="goal-carbs" type="text" inputmode="decimal" value="' + esc(goalField(g.carbs)) + '" placeholder="Blank" aria-label="Carb goal"></div>' +
      '<div class="stack-row"><label for="goal-fat">Fat g</label><input id="goal-fat" type="text" inputmode="decimal" value="' + esc(goalField(g.fat)) + '" placeholder="Blank" aria-label="Fat goal"></div></div>' +
      '<p class="hint">Leave a goal blank to hide its bar. These stay on this phone.</p>';
    openOverlay(sheetShell('save-goals', '', 'Daily goals', body));
  }
  function openReminderSheet(item) {
    var body = '<input id="rem-title" class="title-field" type="text" maxlength="300" placeholder="Reminder" aria-label="Reminder" value="' + esc(item ? item.title : '') + '" autocomplete="off">' +
      '<textarea id="rem-notes" class="notes-field" maxlength="2000" placeholder="Notes" aria-label="Notes">' + esc(item ? item.notes : '') + '</textarea>' +
      '<div class="inset"><div class="stack-row"><label for="rem-date">Date</label><input id="rem-date" type="date" value="' + esc(item && item.date || '') + '" aria-label="Date"></div>' +
      '<div class="stack-row"><label for="rem-time">Time</label><input id="rem-time" type="time" value="' + esc(item && item.time || '') + '" aria-label="Time"></div></div>' +
      '<div class="move-row"><button type="button" data-act="clear-when">Clear date and time</button></div>' +
      (item ? '<div class="inset"><button type="button" class="cell danger" data-act="delete-reminder" data-id="' + esc(item.id) + '"><span>Delete reminder</span></button></div>' : '');
    openOverlay(sheetShell('save-reminder', item && item.id, item ? 'Edit reminder' : 'New reminder', body));
  }

  function downloadText(filename, text) {
    var blob = new Blob([text], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  function exportBackup() {
    var text = JSON.stringify(DailyLogic.exportDocument(state, new Date().toISOString()), null, 2);
    try {
      var file = new File([text], 'daily-backup.json', { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Daily backup' }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          downloadText('daily-backup.json', text);
          toast('Backup ready');
        });
        return;
      }
    } catch (e) {}
    downloadText('daily-backup.json', text);
    toast('Backup ready');
  }
  function removeById(listName, id) {
    var list = state[listName];
    var kept = null;
    state[listName] = list.filter(function (item) {
      if (item.id === id) { kept = item; return false; }
      return true;
    });
    return kept;
  }

  var actions = {
    goto: function (el) {
      var view = el.dataset.view;
      if (!view) return;
      backStack = [];
      closeOverlay();
      route.view = view;
      route.tab = view;
      state.settings.lastView = view;
      persist();
      render();
    },
    settings: function () {
      backStack.push({ view: route.view });
      route.view = 'settings';
      render();
    },
    back: function () {
      var prev = backStack.pop();
      route.view = prev ? prev.view : (route.tab || 'business');
      if (route.view === 'categories' && !state.categories.length) route.view = 'business';
      render();
    },
    add: function () {
      if (route.view === 'business') {
        if (!DailyLogic.activeCategory(state)) openCategorySheet(null);
        else openTaskSheet(null);
      } else if (route.view === 'categories') openCategorySheet(null);
      else if (route.view === 'health') openHealthSheet(null);
      else if (route.view === 'meals') openMealSheet(null);
      else if (route.view === 'reminders') openReminderSheet(null);
    },
    'add-category': function () { openCategorySheet(null); },
    'manage-categories': function () {
      backStack.push({ view: route.view });
      route.view = 'categories';
      render();
    },
    'select-category': function (el) {
      state.settings.activeCategoryId = el.dataset.id;
      persist();
      render();
    },
    'edit-category': function (el) {
      var cat = categoryById(el.dataset.id);
      if (cat) openCategorySheet(cat);
    },
    'pick-color': function (el) {
      sheetColor = DailyLogic.validColor(el.dataset.color);
      var buttons = document.querySelectorAll('#overlay .swatches button');
      for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle('on', buttons[i] === el);
    },
    'move-category': function (el) {
      var dir = Number(el.dataset.dir) || 0;
      if (!DailyLogic.moveBy(state.categories, el.dataset.id, dir)) {
        toast(dir < 0 ? 'Already at the top' : 'Already at the bottom');
        return;
      }
      persist();
      render();
      toast(dir < 0 ? 'Moved up' : 'Moved down');
    },
    'save-category': function (el) {
      var form = el.tagName === 'FORM' ? el : el.closest('form');
      var name = field('field-name').trim().slice(0, 48);
      if (!name) { shake('field-name'); return; }
      var id = form.dataset.id;
      if (id) {
        var cat = categoryById(id);
        if (!cat) return;
        cat.name = name;
        cat.color = sheetColor;
      } else {
        if (tooMany(state.categories, 40)) return;
        id = uid();
        state.categories.push({
          id: id, name: name, color: sheetColor, order: nextOrder(state.categories), createdAt: new Date().toISOString()
        });
        state.settings.activeCategoryId = id;
        state.settings.lastView = 'business';
      }
      persist();
      closeOverlay();
      render();
    },
    'ask-delete-category': function (el) {
      pendingDeleteId = el.dataset.id;
      var cat = categoryById(pendingDeleteId);
      var n = DailyLogic.tasksFor(state, pendingDeleteId).length;
      var msg = 'Delete "' + (cat ? cat.name : 'this category') + '"';
      if (n) msg += ' and its ' + n + (n === 1 ? ' task' : ' tasks');
      msg += '? This stays deleted on this phone.';
      openConfirm(msg, 'Delete', 'delete-category-yes', true);
    },
    'delete-category-yes': function () {
      var id = pendingDeleteId;
      pendingDeleteId = null;
      if (!id) { closeOverlay(); return; }
      state = DailyLogic.deleteCategory(state, id);
      if (!state.categories.length) {
        route.view = 'business';
        backStack = [];
      }
      persist();
      closeOverlay();
      render();
      toast('Category deleted');
    },
    'quick-task': function (form) {
      var input = form.querySelector('input');
      var title = String(input.value || '').trim().slice(0, 300);
      if (!title) return;
      var cat = DailyLogic.activeCategory(state);
      if (!cat) return;
      if (tooMany(state.tasks, 500)) return;
      state.tasks.push({
        id: uid(), categoryId: cat.id, title: title, notes: '', done: false,
        order: nextOrder(DailyLogic.tasksFor(state, cat.id)), createdAt: new Date().toISOString()
      });
      persist();
      render();
    },
    'toggle-task': function (el) {
      var t = taskById(el.dataset.id);
      if (!t) return;
      t.done = !t.done;
      persist();
      render();
    },
    'edit-task': function (el) {
      var t = taskById(el.dataset.id);
      if (t) openTaskSheet(t);
    },
    'save-task': function (el) {
      var form = el.tagName === 'FORM' ? el : el.closest('form');
      var title = field('task-title').trim().slice(0, 300);
      if (!title) { shake('task-title'); return; }
      var notes = field('task-notes').slice(0, 2000);
      var id = form.dataset.id;
      if (id) {
        var t = taskById(id);
        if (!t) return;
        t.title = title;
        t.notes = notes;
      } else {
        var cat = DailyLogic.activeCategory(state);
        if (!cat) return;
        if (tooMany(state.tasks, 500)) return;
        state.tasks.push({
          id: uid(), categoryId: cat.id, title: title, notes: notes, done: false,
          order: nextOrder(DailyLogic.tasksFor(state, cat.id)), createdAt: new Date().toISOString()
        });
      }
      persist();
      closeOverlay();
      render();
    },
    'delete-task': function (el) {
      var id = el.dataset.id;
      var copy = removeById('tasks', id);
      if (!copy) return;
      persist();
      closeOverlay();
      render();
      toast('Task deleted', 'Undo', function () {
        state.tasks.push(copy);
        persist();
        render();
      });
    },
    'toggle-health': function (el) {
      var id = el.dataset.id;
      var day = today();
      var current = DailyLogic.healthView(state, day);
      var item = null;
      current.forEach(function (it) { if (it.id === id) item = it; });
      if (!item) return;
      state = DailyLogic.setHealthTick(state, day, id, !item.done);
      persist();
      render();
    },
    'edit-health': function (el) {
      var item = healthById(el.dataset.id);
      if (item) openHealthSheet(item);
    },
    'save-health': function (el) {
      var form = el.tagName === 'FORM' ? el : el.closest('form');
      var title = field('health-name').trim().slice(0, 80);
      var target = field('health-target').trim().slice(0, 40);
      if (!title && !target) { shake('health-name'); return; }
      var id = form.dataset.id;
      if (id) {
        var item = healthById(id);
        if (!item) return;
        item.title = title;
        item.target = target;
      } else {
        if (tooMany(state.healthItems, 30)) return;
        state.healthItems.push({
          id: uid(), title: title, target: target, order: nextOrder(state.healthItems), createdAt: new Date().toISOString()
        });
      }
      state = DailyLogic.recomputeToday(state, today());
      persist();
      closeOverlay();
      render();
    },
    'delete-health': function (el) {
      var copy = removeById('healthItems', el.dataset.id);
      if (!copy) return;
      state = DailyLogic.recomputeToday(state, today());
      persist();
      closeOverlay();
      render();
      toast('Item deleted', 'Undo', function () {
        state.healthItems.push(copy);
        state = DailyLogic.recomputeToday(state, today());
        persist();
        render();
      });
    },
    'meal-prev': function () {
      mealsDay = DailyLogic.shiftDay(viewedMealDay(), -1, today());
      render();
    },
    'meal-next': function () {
      var t = today();
      var v = viewedMealDay();
      if (v >= t) return;
      mealsDay = DailyLogic.shiftDay(v, 1, t);
      render();
    },
    'edit-goals': function () { openGoalsSheet(); },
    'save-goals': function () {
      state.mealGoals = {
        calories: DailyLogic.parseGoal(field('goal-cal'), true),
        protein: DailyLogic.parseGoal(field('goal-protein'), false),
        carbs: DailyLogic.parseGoal(field('goal-carbs'), false),
        fat: DailyLogic.parseGoal(field('goal-fat'), false)
      };
      persist();
      closeOverlay();
      render();
    },
    'edit-meal': function (el) {
      var meal = mealById(el.dataset.id);
      if (meal) openMealSheet(meal);
    },
    'save-meal': function (el) {
      var form = el.tagName === 'FORM' ? el : el.closest('form');
      var name = field('meal-name').trim().slice(0, 120);
      var calories = DailyLogic.parseAmount(field('meal-cal'), { integer: true });
      var protein = DailyLogic.parseAmount(field('meal-protein'));
      var carbs = DailyLogic.parseAmount(field('meal-carbs'));
      var fat = DailyLogic.parseAmount(field('meal-fat'));
      if (!name && !(calories || protein || carbs || fat)) { shake('meal-name'); return; }
      if (!name) name = 'Meal';
      var id = form.dataset.id;
      if (id) {
        var meal = mealById(id);
        if (!meal) return;
        meal.name = name;
        meal.calories = calories;
        meal.protein = protein;
        meal.carbs = carbs;
        meal.fat = fat;
      } else {
        if (tooMany(state.meals, 2000)) return;
        state.meals.push({
          id: uid(), day: viewedMealDay(), name: name, calories: calories, protein: protein, carbs: carbs, fat: fat,
          createdAt: new Date().toISOString()
        });
      }
      persist();
      closeOverlay();
      render();
    },
    'delete-meal': function (el) {
      var copy = removeById('meals', el.dataset.id);
      if (!copy) return;
      persist();
      closeOverlay();
      render();
      toast('Meal deleted', 'Undo', function () {
        state.meals.push(copy);
        persist();
        render();
      });
    },
    'quick-reminder': function (form) {
      var input = form.querySelector('input');
      var title = String(input.value || '').trim().slice(0, 300);
      if (!title) return;
      if (tooMany(state.reminders, 300)) return;
      state.reminders.push({
        id: uid(), title: title, notes: '', date: null, time: null, done: false,
        order: nextOrder(state.reminders), createdAt: new Date().toISOString()
      });
      persist();
      render();
    },
    'toggle-reminder': function (el) {
      var r = reminderById(el.dataset.id);
      if (!r) return;
      r.done = !r.done;
      persist();
      render();
    },
    'edit-reminder': function (el) {
      var r = reminderById(el.dataset.id);
      if (r) openReminderSheet(r);
    },
    'clear-when': function () {
      var d = document.getElementById('rem-date');
      var t = document.getElementById('rem-time');
      if (d) d.value = '';
      if (t) t.value = '';
    },
    'save-reminder': function (el) {
      var form = el.tagName === 'FORM' ? el : el.closest('form');
      var title = field('rem-title').trim().slice(0, 300);
      if (!title) { shake('rem-title'); return; }
      var notes = field('rem-notes').slice(0, 2000);
      var date = DailyLogic.cleanDate(field('rem-date'));
      var time = DailyLogic.cleanTime(field('rem-time'));
      var id = form.dataset.id;
      if (id) {
        var r = reminderById(id);
        if (!r) return;
        r.title = title;
        r.notes = notes;
        r.date = date;
        r.time = time;
      } else {
        if (tooMany(state.reminders, 300)) return;
        state.reminders.push({
          id: uid(), title: title, notes: notes, date: date, time: time, done: false,
          order: nextOrder(state.reminders), createdAt: new Date().toISOString()
        });
      }
      persist();
      closeOverlay();
      render();
    },
    'delete-reminder': function (el) {
      var copy = removeById('reminders', el.dataset.id);
      if (!copy) return;
      persist();
      closeOverlay();
      render();
      toast('Reminder deleted', 'Undo', function () {
        state.reminders.push(copy);
        persist();
        render();
      });
    },
    theme: function (el) {
      var theme = el.dataset.theme;
      if (theme !== 'light' && theme !== 'dark' && theme !== 'system') return;
      state.settings.theme = theme;
      applyTheme(theme);
      persist();
      render();
    },
    export: function () { exportBackup(); },
    import: function () {
      var input = document.getElementById('import-file');
      if (input) input.click();
    },
    'import-file': function (input) {
      var file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      if (file.size > 2000000) { toast('That backup is too large'); return; }
      var reader = new FileReader();
      reader.onload = function () {
        try { pendingImport = DailyLogic.importDocument(String(reader.result || '')); }
        catch (err) { pendingImport = null; toast(err.message || 'Could not read that file'); return; }
        openConfirm('Replace everything on this phone with this backup?', 'Replace', 'import-yes', true);
      };
      reader.onerror = function () { toast('Could not read that file'); };
      reader.readAsText(file);
    },
    'import-yes': function () {
      if (!pendingImport) { closeOverlay(); return; }
      state = pendingImport;
      pendingImport = null;
      mealsDay = null;
      backStack = [];
      route.tab = state.settings.lastView || 'business';
      route.view = route.tab;
      applyTheme(state.settings.theme);
      persist();
      closeOverlay();
      render();
      toast('Backup restored on this phone');
    },
    reset: function () {
      openConfirm('Erase categories, health, meals and reminders on this phone? This cannot be undone.', 'Erase', 'reset-yes', true);
    },
    'reset-yes': function () {
      var theme = state.settings.theme;
      state = DailyLogic.defaultState();
      state.settings.theme = theme;
      mealsDay = null;
      backStack = [];
      route = { view: 'business', tab: 'business' };
      pendingImport = null;
      persist();
      closeOverlay();
      render();
      toast('Erased on this phone');
    },
    close: function () {
      pendingImport = null;
      pendingDeleteId = null;
      closeOverlay();
    }
  };

  function applyReorder(kind, ids) {
    var list = kind === 'categories' ? state.categories : kind === 'tasks' ? state.tasks : kind === 'health' ? state.healthItems : null;
    if (!list) return;
    if (!DailyLogic.reorder(list, ids)) return;
    persist();
    render();
  }
  function startReorder(e) {
    var handle = e.target.closest && e.target.closest('.handle');
    if (!handle) return false;
    var item = handle.closest('.reorder');
    var container = item && item.parentElement;
    if (!item || !container || !container.classList.contains('reorder-list')) return false;
    e.preventDefault();
    item.classList.add('dragging');
    try { handle.setPointerCapture(e.pointerId); } catch (err) {}
    var pointerId = e.pointerId;
    function move(ev) {
      if (ev.pointerId !== pointerId) return;
      ev.preventDefault();
      var y = ev.clientY;
      var siblings = [].filter.call(container.children, function (n) { return n !== item && n.classList.contains('reorder'); });
      var before = null;
      for (var i = 0; i < siblings.length; i++) {
        var r = siblings[i].getBoundingClientRect();
        if (y < r.top + r.height / 2) { before = siblings[i]; break; }
      }
      if (before) { if (item.nextElementSibling !== before) container.insertBefore(item, before); }
      else if (container.lastElementChild !== item) container.appendChild(item);
    }
    function up(ev) {
      if (ev.pointerId !== pointerId) return;
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      item.classList.remove('dragging');
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 350);
      var ids = [];
      for (var i = 0; i < container.children.length; i++) {
        var node = container.children[i];
        if (node.classList.contains('reorder') && node.dataset.id) ids.push(node.dataset.id);
      }
      applyReorder(container.dataset.reorder, ids);
    }
    handle.addEventListener('pointermove', move, { passive: false });
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
    return true;
  }

  function watchDay() {
    var real = DailyLogic.londonYMD(new Date());
    if (clockOverride) return;
    if (lastCivilDay && real !== lastCivilDay) {
      lastCivilDay = real;
      if (mealsDay && mealsDay > real) mealsDay = real;
      render();
      return;
    }
    lastCivilDay = real;
  }

  function bind() {
    var screen = document.getElementById('screen');
    screen.addEventListener('scroll', function () {
      screen.classList.toggle('compact', screen.scrollTop > 36);
    }, { passive: true });
    screen.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      startReorder(e);
    }, { passive: false });
    document.body.addEventListener('click', function (e) {
      if (suppressClick) return;
      var el = e.target.closest && e.target.closest('[data-act]');
      if (!el || el.tagName === 'FORM' || !actions[el.dataset.act]) return;
      actions[el.dataset.act](el, e);
    });
    document.addEventListener('click', function (e) {
      if (!suppressClick) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    document.body.addEventListener('submit', function (e) {
      var form = e.target;
      if (form && form.dataset && form.dataset.act && actions[form.dataset.act]) {
        e.preventDefault();
        actions[form.dataset.act](form, e);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') actions.close();
    });
    var input = document.getElementById('import-file');
    if (input) input.addEventListener('change', function () { actions['import-file'](input); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) watchDay();
    });
  }

  function boot() {
    bind();
    DailyStore.load().then(function (raw) {
      state = raw ? DailyLogic.normalize(raw) : DailyLogic.defaultState();
      var view = state.settings.lastView || 'business';
      route = { view: view, tab: view };
      applyTheme(state.settings.theme);
      lastCivilDay = today();
      booted = true;
      persist();
      render();
    }).catch(function () {
      state = DailyLogic.defaultState();
      applyTheme('system');
      booted = true;
      render();
      toast('Could not open saved data');
    });
    setInterval(watchDay, 15000);
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
      });
    }
    window.__DAILY__ = {
      getState: function () { return state; },
      logic: DailyLogic,
      replaceState: function (next) {
        state = DailyLogic.normalize(next);
        applyTheme(state.settings.theme);
        if (!booted) booted = true;
        persist();
        render();
      },
      setToday: function (ymd) {
        clockOverride = DailyLogic.cleanDate(ymd);
        if (!clockOverride) lastCivilDay = DailyLogic.londonYMD(new Date());
        if (mealsDay && clockOverride && mealsDay > clockOverride) mealsDay = clockOverride;
        render();
      },
      today: today
    };
  }

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onScheme = function () { if ((state.settings.theme || 'system') === 'system') applyTheme('system'); };
    if (mq.addEventListener) mq.addEventListener('change', onScheme);
    else if (mq.addListener) mq.addListener(onScheme);
  }

  boot();
})();
