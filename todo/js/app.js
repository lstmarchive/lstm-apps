/* The To Do — on-device iPhone app. No network, no account. */
(function () {
  'use strict';

  var SVG = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none" d="M6 21V4"/><path fill="currentColor" d="M6.6 4.2h10.6l-2.3 3.5 2.3 3.5H6.6z"/></svg>',
    handle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 7h2.2v2.2H8zm5.8 0H16v2.2h-2.2zM8 11h2.2v2.2H8zm5.8 0H16v2.2h-2.2zM8 15h2.2v2.2H8zm5.8 0H16v2.2h-2.2z"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 006.4.2l1.8-1.8a4.5 4.5 0 00-6.4-6.4L10.6 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M14 10a4.5 4.5 0 00-6.4-.2l-1.8 1.8a4.5 4.5 0 006.4 6.4l1.2-1.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 7.2v9.6l8.2-4.8z"/></svg>',
    stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="8" height="8" rx="1.6" fill="currentColor"/></svg>',
    target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 3a6 6 0 00-3.2 11c.4.4.7 1 .7 1.6V17h5v-1.4c0-.6.3-1.2.7-1.6A6 6 0 0012 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 3.5V7M16 3.5V7M4 10h16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V10M10 19V5M15 19v-6M20 19V8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    inbox: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l2.2-7.5h11.6L20 13v5.5a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 18.5V13z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 13h4.5l1.2 2h4.6l1.2-2H20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>'
  };
  var SWATCHES = ['#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#007AFF', '#5AC8FA', '#AF52DE', '#8E8E93'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  var state = TodoLogic.defaultState();
  var route = { view: 'work', tabId: 'work-1' };
  var backStack = [];
  var cal = { ym: '', day: '' };
  var sheetType = null;
  var closeTimer = 0;
  var toastTimer = 0;
  var suppressClick = false;
  var swipe = null;
  var pinch = null;
  var renderKey = '';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function today() { return TodoLogic.londonYMD(new Date()); }
  function uid() { return TodoLogic.uid(); }
  function validColor(c, fb) { return /^#[0-9A-Fa-f]{6}$/.test(c || '') ? c : (fb || '#007AFF'); }
  function tabById(id) {
    var tabs = state.settings.tabs;
    for (var i = 0; i < tabs.length; i++) if (tabs[i].id === id) return tabs[i];
    return null;
  }
  function tabLabel(tab, i) {
    var n = tab && String(tab.name || '').trim();
    return n || ('List ' + ((i || 0) + 1));
  }
  function taskById(id) {
    for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) return state.tasks[i];
    return null;
  }
  function goalById(id) {
    for (var i = 0; i < state.goals.length; i++) if (state.goals[i].id === id) return state.goals[i];
    return null;
  }
  function ideaById(id) {
    for (var i = 0; i < state.ideas.length; i++) if (state.ideas[i].id === id) return state.ideas[i];
    return null;
  }
  function sectionById(id) {
    for (var i = 0; i < state.sections.length; i++) if (state.sections[i].id === id) return state.sections[i];
    return null;
  }
  function byOrder(a, b) {
    return (Number(a.order) || 0) - (Number(b.order) || 0) || String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  }
  function nextOrder(list, where) {
    var n = 0;
    (list || []).forEach(function (item) {
      var o = Number(item.order) || 0;
      if (where === 'end') { if (o > n) n = o; }
      else if (o < n) n = o;
    });
    return where === 'end' ? n + 1 : n - 1;
  }
  function safeUrl(u) {
    var s = String(u || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (/^mailto:/i.test(s)) return s;
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
    return 'https://' + s.replace(/^\/+/, '');
  }
  function fmtSecs(seconds) {
    if (!seconds || seconds <= 0) return '0m';
    var mins = Math.round(seconds / 60);
    if (mins < 1) return '<1m';
    return TodoLogic.fmtMin(mins);
  }
  function periodLabel(p) {
    return p === 'today' ? 'Today' : p === 'week' ? 'This week' : p === 'month' ? 'This month' : 'All time';
  }
  function chev(open) {
    return '<svg viewBox="0 0 24 24" class="chev' + (open ? ' open' : '') + '" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function checkBtn(on, color, act, id) {
    return '<button type="button" class="check' + (on ? ' on' : '') + '" style="--c:' + validColor(color) + '" data-act="' + act + '"' +
      (id ? ' data-id="' + esc(id) + '"' : '') + ' aria-label="' + (on ? 'Completed' : 'Mark complete') + '" aria-pressed="' + (on ? 'true' : 'false') + '"><i>' + SVG.check + '</i></button>';
  }
  function persist() {
    var saved = TodoStore.save(state);
    schedulePush();
    return saved;
  }

  function numOrNull(v) {
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function normalizeTask(t) {
    if (!t || !t.id || !t.title) return null;
    var pri = ['low', 'medium', 'high'].indexOf(t.priority) >= 0 ? t.priority : null;
    return {
      id: String(t.id),
      tabId: t.tabId || state.settings.tabs[0].id,
      kind: t.kind === 'longer' ? 'longer' : 'daily',
      title: String(t.title).slice(0, 300),
      notes: String(t.notes || '').slice(0, 5000),
      listDay: t.listDay || null,
      due: /^\d{4}-\d{2}-\d{2}$/.test(t.due || '') ? t.due : null,
      dueTime: /^\d{2}:\d{2}$/.test(t.dueTime || '') ? t.dueTime : null,
      priority: pri,
      url: String(t.url || '').slice(0, 1000),
      subtasks: Array.isArray(t.subtasks) ? t.subtasks.filter(function (s) { return s && s.title; }).map(function (s) {
        return { id: String(s.id || uid()), title: String(s.title).slice(0, 300), done: !!s.done };
      }) : [],
      flagged: !!t.flagged,
      estimateMin: t.estimateMin ? Math.max(0, Math.round(Number(t.estimateMin))) : null,
      rolledOver: !!t.rolledOver,
      completed: !!t.completed,
      completedAt: t.completedAt || null,
      dropped: !!t.dropped,
      droppedAt: t.droppedAt || null,
      order: Number(t.order) || 0,
      createdAt: t.createdAt || new Date().toISOString(),
      calendar: !!t.calendar,
      fromIdea: t.fromIdea || null,
      completionLogId: t.completionLogId ? String(t.completionLogId) : null
    };
  }
  function migrate(raw) {
    var base = TodoLogic.defaultState();
    if (!raw || typeof raw !== 'object') return base;
    var srcTabs = raw.settings && Array.isArray(raw.settings.tabs) ? raw.settings.tabs : [];
    var tabs = [0, 1, 2].map(function (i) {
      var t = srcTabs[i] || {};
      var d = base.settings.tabs[i];
      return {
        id: t.id ? String(t.id) : d.id,
        name: typeof t.name === 'string' ? t.name.slice(0, 40) : d.name,
        color: validColor(t.color, d.color),
        longerOpen: t.longerOpen !== false
      };
    });
    var settingsIn = raw.settings || {};
    var sections = Array.isArray(raw.sections) ? raw.sections.filter(function (s) { return s && s.id; }).map(function (s, i) {
      return { id: String(s.id), name: String(s.name || 'Section').slice(0, 80), collapsed: !!s.collapsed, order: Number(s.order) || i };
    }) : [];
    if (!sections.length) sections = base.sections.map(function (s) { return Object.assign({}, s); });
    var known = {};
    sections.forEach(function (s) { known[s.id] = true; });
    var ideas = Array.isArray(raw.ideas) ? raw.ideas.filter(function (i) { return i && i.id && i.title; }).map(function (i, n) {
      return {
        id: String(i.id),
        sectionId: known[i.sectionId] ? i.sectionId : sections[0].id,
        title: String(i.title).slice(0, 300),
        notes: String(i.notes || '').slice(0, 5000),
        order: Number(i.order) || n,
        createdAt: i.createdAt || new Date().toISOString(),
        sent: Array.isArray(i.sent) ? i.sent.filter(function (x) { return x && x.tabId && x.taskId; }).map(function (x) {
          return { tabId: String(x.tabId), taskId: String(x.taskId), kind: x.kind === 'longer' ? 'longer' : 'daily' };
        }) : []
      };
    }) : [];
    var goals = Array.isArray(raw.goals) ? raw.goals.filter(function (g) { return g && g.id && g.title; }).map(function (g, n) {
      return {
        id: String(g.id),
        title: String(g.title).slice(0, 300),
        notes: String(g.notes || '').slice(0, 5000),
        targetDate: /^\d{4}-\d{2}-\d{2}$/.test(g.targetDate || '') ? g.targetDate : null,
        progress: Math.max(0, Math.min(100, Math.round(Number(g.progress) || 0))),
        progressMode: g.progressMode === 'milestones' ? 'milestones' : 'manual',
        color: validColor(g.color, TodoLogic.PALETTE[n % TodoLogic.PALETTE.length]),
        order: Number(g.order) || n,
        createdAt: g.createdAt || new Date().toISOString(),
        milestones: Array.isArray(g.milestones) ? g.milestones.filter(function (m) { return m && m.title; }).map(function (m) {
          return {
            id: String(m.id || uid()),
            title: String(m.title).slice(0, 300),
            date: /^\d{4}-\d{2}-\d{2}$/.test(m.date || '') ? m.date : null,
            done: !!m.done
          };
        }) : []
      };
    }) : [];
    var held = TodoLogic.defaultState();
    held.settings = state.settings;
    var tasks = Array.isArray(raw.tasks) ? raw.tasks.map(function (t) {
      var prev = state;
      state = held;
      var n = normalizeTask(t);
      state = prev;
      return n;
    }).filter(Boolean) : [];
    var logs = Array.isArray(raw.logs) ? raw.logs.filter(function (l) { return l && l.taskId && Number(l.seconds) > 0; }).map(function (l) {
      return {
        id: String(l.id || uid()),
        taskId: String(l.taskId),
        tabId: l.tabId ? String(l.tabId) : null,
        taskTitle: String(l.taskTitle || 'Task').slice(0, 300),
        londonDay: /^\d{4}-\d{2}-\d{2}$/.test(l.londonDay || '') ? l.londonDay : null,
        startedAt: l.startedAt || null,
        endedAt: l.endedAt || null,
        seconds: Number(l.seconds),
        source: l.source === 'manual' ? 'manual' : (l.source === 'completion' ? 'completion' : 'timer')
      };
    }).filter(function (l) { return l.londonDay; }) : [];
    var timer = null;
    if (raw.timer && raw.timer.taskId && raw.timer.startedAt) {
      timer = {
        taskId: String(raw.timer.taskId),
        tabId: raw.timer.tabId || null,
        taskTitle: raw.timer.taskTitle || '',
        startedAt: Number(raw.timer.startedAt)
      };
    }
    return {
      version: 1,
      settings: {
        theme: ['system', 'light', 'dark'].indexOf(settingsIn.theme) >= 0 ? settingsIn.theme : 'system',
        rollover: settingsIn.rollover !== false,
        period: ['today', 'week', 'month', 'all'].indexOf(settingsIn.period) >= 0 ? settingsIn.period : 'week',
        pieMode: settingsIn.pieMode === 'tasks' ? 'tasks' : 'tabs',
        pieTab: settingsIn.pieTab || tabs[0].id,
        ideaKind: settingsIn.ideaKind === 'longer' ? 'longer' : 'daily',
        timelinePx: TodoLogic.clamp(Number(settingsIn.timelinePx) || 28, 8, 96),
        lastTab: settingsIn.lastTab || tabs[0].id,
        tabs: tabs
      },
      tasks: tasks,
      logs: logs,
      timer: timer,
      goals: goals,
      sections: sections,
      ideas: ideas,
      lastRollDay: raw.lastRollDay || null
    };
  }

  function applyTheme(theme) {
    var systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var dark = theme === 'dark' || (theme !== 'light' && systemDark);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#000000' : '#F2F2F7');
    try { localStorage.setItem('the-todo-theme', theme || 'system'); } catch (e) {}
  }

  function visibleTasks(tabId, kind) {
    var tday = today();
    return state.tasks.filter(function (t) {
      if (t.tabId !== tabId || t.kind !== kind || t.completed || t.dropped) return false;
      if (kind === 'daily' && t.listDay !== tday) return false;
      return true;
    }).sort(byOrder);
  }
  function historyTasks(tabId) {
    return state.tasks.filter(function (t) { return t.tabId === tabId && (t.completed || t.dropped); }).sort(function (a, b) {
      return String(b.completedAt || b.droppedAt || '').localeCompare(String(a.completedAt || a.droppedAt || ''));
    });
  }
  function taskSeconds(id) {
    var s = 0;
    state.logs.forEach(function (l) { if (l.taskId === id) s += l.seconds || 0; });
    if (state.timer && state.timer.taskId === id) s += Math.max(0, (Date.now() - state.timer.startedAt) / 1000);
    return s;
  }

  function header(opts) {
    var left = opts.back
      ? '<button type="button" class="icon-btn back" data-act="back" aria-label="Back">' + SVG.back + '</button>'
      : '<button type="button" class="icon-btn" data-act="settings" aria-label="Settings">' + SVG.gear + '</button>';
    var right = opts.plus
      ? '<button type="button" class="icon-btn" data-act="add" aria-label="Add">' + SVG.plus + '</button>'
      : '<span class="top-side"></span>';
    var mark = '<img class="brand-mark" src="icons/icon-192.png" alt="to-doloo">';
    return '<div class="topbar">' + left + '<div class="inline-title">' + mark + '<span>' + esc(opts.title) + '</span></div>' + right + '</div>' +
      '<h1 class="large-title">' + mark + (opts.dot ? '<i class="color-dot" style="background:' + opts.dot + '"></i>' : '') +
      '<span>' + esc(opts.title) + '</span></h1>' +
      (opts.sub ? '<p class="subtitle">' + esc(opts.sub) + '</p>' : '');
  }
  function bannerHTML() {
    if (!state.timer) return '';
    var t = taskById(state.timer.taskId);
    var title = t ? t.title : (state.timer.taskTitle || 'Timer');
    var sec = Math.max(0, (Date.now() - state.timer.startedAt) / 1000);
    return '<div class="timer-banner"><b data-timer>' + esc(TodoLogic.fmtClock(sec)) + '</b><span>' + esc(title) +
      '</span><button type="button" data-act="timer" data-id="' + esc(state.timer.taskId) + '">Stop</button></div>';
  }
  function tabbarHTML() {
    var current = route.view === 'done' || route.view === 'settings' ? 'work' : route.view;
    var curTab = route.view === 'settings' && backStack.length ? backStack[backStack.length - 1].tabId : route.tabId;
    var html = '<div class="tabbar-scroll">';
    state.settings.tabs.forEach(function (tab, i) {
      var on = (route.view === 'work' || route.view === 'done') && route.tabId === tab.id;
      if (route.view === 'settings' && backStack.length) {
        var prev = backStack[backStack.length - 1];
        on = prev.view === 'work' && prev.tabId === tab.id;
      }
      var letter = (tabLabel(tab, i).trim().charAt(0) || '•').toUpperCase();
      html += '<button type="button" class="tab" data-act="goto" data-view="work" data-tab="' + esc(tab.id) + '"' +
        (on ? ' aria-current="page"' : '') + ' aria-label="' + esc(tabLabel(tab, i)) + '">' +
        '<span class="letter" style="background:' + validColor(tab.color) + '">' + esc(letter) + '</span><b>' + esc(tabLabel(tab, i)) + '</b></button>';
    });
    [['goals', 'Goals', SVG.target], ['ideas', 'Ideas', SVG.bulb], ['calendar', 'Calendar', SVG.cal], ['stats', 'Stats', SVG.chart]].forEach(function (item) {
      var on = current === item[0] && route.view !== 'settings';
      html += '<button type="button" class="tab" data-act="goto" data-view="' + item[0] + '"' + (on ? ' aria-current="page"' : '') + '>' +
        item[2] + '<b>' + item[1] + '</b></button>';
    });
    return html + '</div>';
  }

  function taskRow(t) {
    var tab = tabById(t.tabId);
    var color = validColor(tab && tab.color);
    var subs = t.subtasks || [];
    var doneSubs = subs.filter(function (s) { return s.done; }).length;
    var logged = taskSeconds(t.id);
    var running = state.timer && state.timer.taskId === t.id;
    var bits = [];
    if (t.dropped) bits.push('<span>Not finished</span>');
    else if (t.rolledOver && !t.completed) bits.push('<span class="pill">Rolled over</span>');
    if (t.due) bits.push('<span>' + esc(TodoLogic.fmtDue(t.due, today())) + (t.dueTime ? ' · ' + esc(TodoLogic.fmtTimeHM(t.dueTime)) : '') + '</span>');
    if (t.estimateMin) bits.push('<span>' + esc(TodoLogic.fmtMin(t.estimateMin)) + ' est</span>');
    if (logged > 0) bits.push('<span>' + esc(fmtSecs(logged)) + ' logged</span>');
    if (subs.length) bits.push('<span>' + doneSubs + '/' + subs.length + '</span>');
    if (t.priority) bits.push('<span class="pri pri-' + t.priority + '">' + esc(t.priority.charAt(0).toUpperCase() + t.priority.slice(1)) + '</span>');
    var restore = t.completed || t.dropped;
    var href = safeUrl(t.url);
    return '<article class="task reorder" data-id="' + esc(t.id) + '">' +
      '<div class="swipe-bg"><span>' + (restore ? 'Restore' : 'Complete') + '</span><span>Delete</span></div>' +
      '<div class="task-inner">' +
      '<button type="button" class="handle" aria-label="Reorder">' + SVG.handle + '</button>' +
      checkBtn(!!t.completed, color, 'toggle', t.id) +
      '<button type="button" class="task-main" data-act="edit-task" data-id="' + esc(t.id) + '">' +
      '<div class="task-title' + (t.completed ? ' done' : '') + '">' + (t.flagged ? '<span class="flag">' + SVG.flag + '</span>' : '') +
      '<span class="name">' + esc(t.title) + '</span></div>' +
      (t.notes ? '<div class="notes">' + esc(t.notes) + '</div>' : '') +
      (bits.length ? '<div class="meta">' + bits.join('') + '</div>' : '') +
      (running ? '<div class="live-line" data-timer>' + esc(TodoLogic.fmtClock((Date.now() - state.timer.startedAt) / 1000)) + '</div>' : '') +
      '</button>' +
      (href ? '<a class="linkout" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" aria-label="Open link">' + SVG.link + '</a>' : '') +
      '<button type="button" class="play' + (running ? ' live' : '') + '" data-act="timer" data-id="' + esc(t.id) + '" aria-label="' + (running ? 'Stop timer' : 'Start timer') + '">' +
      (running ? SVG.stop : SVG.play) + '</button></div></article>';
  }

  function periodSeg(current) {
    return '<div class="seg" role="tablist">' + ['today', 'week', 'month', 'all'].map(function (p) {
      var label = p === 'today' ? 'Today' : p === 'week' ? 'Week' : p === 'month' ? 'Month' : 'All';
      return '<button type="button" role="tab" data-act="period" data-p="' + p + '" class="' + (current === p ? 'on' : '') + '" aria-selected="' + (current === p) + '">' + label + '</button>';
    }).join('') + '</div>';
  }
  function pieSection(forcedTab) {
    var period = state.settings.period || 'week';
    var mode = state.settings.pieMode === 'tasks' ? 'tasks' : 'tabs';
    var tabId = forcedTab || state.settings.pieTab || state.settings.tabs[0].id;
    var slices = TodoLogic.pieSlices(state, period, today(), mode, mode === 'tasks' ? tabId : null, Date.now());
    var total = slices.reduce(function (sum, s) { return sum + s.value; }, 0);
    var legend = slices.map(function (s) {
      var pct = total ? Math.round(100 * s.value / total) : 0;
      return '<li><i style="background:' + validColor(s.color) + '"></i><span>' + esc(s.label) + '</span><b>' + pct + '%</b><span class="sub">' + esc(fmtSecs(s.value)) + '</span></li>';
    }).join('');
    var tabsPick = '';
    if (!forcedTab && mode === 'tasks') {
      tabsPick = '<div class="seg">' + state.settings.tabs.map(function (t) {
        return '<button type="button" data-act="pie-tab" data-tab="' + esc(t.id) + '" class="' + (t.id === tabId ? 'on' : '') + '">' + esc(tabLabel(t)) + '</button>';
      }).join('') + '</div>';
    }
    var described = slices.length ? slices.map(function (s) { return s.label + ' ' + fmtSecs(s.value); }).join(', ') : 'No time logged';
    var chart = slices.length
      ? '<div class="pie-wrap">' + TodoLogic.pieSVG(slices, 168) + '<ul class="legend">' + legend + '</ul></div>'
      : '<div class="empty"><strong>No time logged</strong>Start a timer or add time to see the split for ' + esc(periodLabel(period).toLowerCase()) + '.</div>';
    return '<section class="inset pie-card" aria-label="Pie chart of time spent. ' + esc(described) + '">' +
      '<div class="card-h"><h2>Time spent</h2><span>' + esc(periodLabel(period)) + '</span></div>' +
      periodSeg(period) +
      '<div class="seg"><button type="button" data-act="pie-mode" data-mode="tabs" class="' + (mode === 'tabs' ? 'on' : '') + '">By list</button>' +
      '<button type="button" data-act="pie-mode" data-mode="tasks" class="' + (mode === 'tasks' ? 'on' : '') + '">' + (forcedTab ? 'By task' : 'By task') + '</button></div>' +
      tabsPick + chart + '</section>';
  }

  function viewWork() {
    var tab = tabById(route.tabId) || state.settings.tabs[0];
    route.tabId = tab.id;
    var period = state.settings.period || 'week';
    var info = TodoLogic.stats(state, period, today(), Date.now());
    var row = null;
    info.byTab.forEach(function (t) { if (t.tabId === tab.id) row = t; });
    var logged = row ? row.seconds : 0;
    var est = TodoLogic.openEstimateMinutes(state, tab.id, today());
    var todays = visibleTasks(tab.id, 'daily');
    var longer = visibleTasks(tab.id, 'longer');
    var done = historyTasks(tab.id);
    var todayList = '<div class="inset"><form class="quick" data-act="quick"><span class="plus-fake" aria-hidden="true"></span>' +
      '<input name="title" placeholder="New today task" enterkeyhint="done" aria-label="New today task" autocomplete="off"></form>' +
      '<div class="reorder-list" data-reorder="tasks">' + todays.map(taskRow).join('') + '</div></div>';
    if (!todays.length) todayList += '<p class="hint">Nothing open for today. Add one above, or it will roll over tomorrow if you leave it unfinished.</p>';
    var longerBlock = '<div class="section-h"><h2><button type="button" data-act="toggle-longer" aria-expanded="' + (tab.longerOpen ? 'true' : 'false') + '">' +
      chev(tab.longerOpen) + 'Longer tasks</button></h2><button type="button" class="trailing" data-act="add-longer">Add</button></div>';
    if (tab.longerOpen) {
      longerBlock += longer.length
        ? '<div class="inset"><div class="reorder-list" data-reorder="tasks">' + longer.map(taskRow).join('') + '</div></div>'
        : '<p class="hint">Multi-day work stays here until you mark it done.</p>';
    }
    return header({ title: tabLabel(tab), sub: TodoLogic.londonLong(new Date()), dot: validColor(tab.color), plus: true }) +
      '<div class="page"><div class="summary"><div><b id="logged-total">' + esc(fmtSecs(logged)) + '</b><span>Logged · ' + esc(periodLabel(period).toLowerCase()) + '</span></div>' +
      '<div><b>' + esc(TodoLogic.fmtMin(est)) + '</b><span>Estimated open</span></div></div>' +
      '<div class="section-h"><h2>Today</h2>' +
      (done.length ? '<button type="button" class="trailing" data-act="open-done">Done · ' + done.length + '</button>' : '') +
      '</div>' + todayList + longerBlock + pieSection(tab.id) + '</div>' + bannerHTML();
  }

  function viewDone() {
    var tab = tabById(route.tabId) || state.settings.tabs[0];
    var items = historyTasks(tab.id);
    var groups = [];
    var map = {};
    items.forEach(function (t) {
      var key = t.completed && t.completedAt ? TodoLogic.londonYMD(t.completedAt) : (t.droppedAt || 'Earlier');
      if (!map[key]) { map[key] = []; groups.push({ key: key, items: map[key] }); }
      map[key].push(t);
    });
    var body = groups.length ? groups.map(function (g) {
      var label = g.key === 'Earlier' ? 'Earlier' : TodoLogic.fmtDue(g.key, today());
      return '<div class="section-h"><h2>' + esc(label) + '</h2></div><div class="inset">' + g.items.map(taskRow).join('') + '</div>';
    }).join('') : '<div class="empty">' + SVG.inbox + '<strong>Nothing finished yet</strong>Completed and unfinished tasks land here.</div>';
    return header({ title: 'Done', sub: tabLabel(tab), back: true }) + '<div class="page">' + body +
      '<p class="hint">Swipe right to put something back on the list. Logged time stays in Stats either way.</p></div>' + bannerHTML();
  }

  function viewGoals() {
    var goals = state.goals.slice().sort(byOrder);
    var list = goals.length ? '<div class="inset"><div class="reorder-list" data-reorder="goals">' + goals.map(function (g) {
      var p = TodoLogic.goalProgress(g);
      var when = g.targetDate ? TodoLogic.fmtDue(g.targetDate, today()) : 'No target date';
      var miles = (g.milestones || []).length;
      var md = (g.milestones || []).filter(function (m) { return m.done; }).length;
      return '<div class="reorder" data-id="' + esc(g.id) + '" style="display:flex;align-items:center">' +
        '<button type="button" class="handle" aria-label="Reorder">' + SVG.handle + '</button>' +
        '<button type="button" class="goal" data-act="edit-goal" data-id="' + esc(g.id) + '">' +
        '<span class="ring" style="--c:' + validColor(g.color) + ';--p:' + p + '"><span>' + p + '</span></span>' +
        '<span class="g-main"><span class="g-title">' + esc(g.title) + '</span>' +
        (g.notes ? '<span class="g-notes">' + esc(g.notes) + '</span>' : '') +
        '<span class="track" style="--c:' + validColor(g.color) + '"><i style="width:' + p + '%;background:' + validColor(g.color) + '"></i></span>' +
        '<span class="g-meta">' + esc(when) + (miles ? ' · ' + md + '/' + miles + ' milestones' : '') + '</span></span></button></div>';
    }).join('') + '</div></div>' : '<div class="empty">' + SVG.target + '<strong>No goals yet</strong>Add something you are working towards, with a date you can see on the timeline.</div>';
    return header({ title: 'Goals', sub: 'Longer than a task list', plus: true }) +
      '<div class="page goals-page"><div class="goals-list">' + list + '</div>' + timelineHTML() + '</div>' + bannerHTML();
  }

  function timelineHTML() {
    var tday = today();
    var end = TodoLogic.addDays(tday, 21);
    state.goals.forEach(function (g) {
      if (g.targetDate && g.targetDate > end) end = g.targetDate;
      (g.milestones || []).forEach(function (m) { if (m.date && m.date > end) end = m.date; });
    });
    end = TodoLogic.addDays(end, 3);
    var px = state.settings.timelinePx || 28;
    var totalDays = Math.max(1, TodoLogic.daysBetween(tday, end));
    var width = Math.max(totalDays * px + 56, 320);
    var months = '';
    var cursor = tday.slice(0, 7);
    var endMonth = end.slice(0, 7);
    var guard = 0;
    while (cursor <= endMonth && guard++ < 240) {
      var first = cursor + '-01';
      var origin = first < tday ? tday : first;
      var x = 28 + TodoLogic.daysBetween(tday, origin) * px;
      months += '<span class="tl-month" style="left:' + x + 'px">' + MONTHS[+cursor.slice(5) - 1].slice(0, 3) + '</span>';
      var y = +cursor.slice(0, 4);
      var m = +cursor.slice(5) + 1;
      if (m > 12) { m = 1; y++; }
      cursor = y + '-' + TodoLogic.pad(m);
    }
    var ticks = '';
    var step = px >= 18 ? 1 : 7;
    for (var d = 0; d <= totalDays; d += step) {
      ticks += '<i class="tl-tick" style="left:' + (28 + d * px) + 'px"></i>';
    }
    var markers = [];
    state.goals.forEach(function (g) {
      if (g.targetDate) {
        var overdue = g.targetDate < tday;
        var dayOff = Math.max(0, TodoLogic.daysBetween(tday, g.targetDate));
        markers.push({ type: 'goal', id: g.id, title: g.title, color: validColor(g.color), x: 28 + dayOff * px, overdue: overdue, date: g.targetDate });
      }
      (g.milestones || []).forEach(function (m) {
        if (!m.date) return;
        var off = Math.max(0, TodoLogic.daysBetween(tday, m.date));
        markers.push({ type: 'mile', id: m.id, goalId: g.id, title: m.title, color: validColor(g.color), x: 28 + off * px, overdue: m.date < tday });
      });
    });
    var lanes = [-1000, -1000];
    markers.filter(function (m) { return m.type === 'goal'; }).sort(function (a, b) { return a.x - b.x; }).forEach(function (m) {
      var lane = (m.x - lanes[0] < 96) ? 1 : 0;
      if (lane === 1 && m.x - lanes[1] < 96) lane = 0;
      m.lane = lane;
      lanes[lane] = m.x;
    });
    var marks = markers.map(function (m) {
      var cls = 'marker ' + m.type + (m.lane ? ' lane' + m.lane : '') + (m.overdue ? ' overdue' : '');
      return '<button type="button" class="' + cls + '" style="left:' + m.x + 'px" data-act="edit-goal" data-id="' + esc(m.goalId || m.id) + '" aria-label="' + esc(m.title) + '">' +
        '<span class="tag">' + esc(m.title) + '</span><i class="dot" style="background:' + m.color + '"></i></button>';
    }).join('');
    var endLabel = TodoLogic.fmtDue(end, tday);
    return '<section class="timeline" aria-label="Timeline from today to ' + esc(endLabel) + '">' +
      '<div class="tl-tools"><p>Today → ' + esc(endLabel) + ' · scroll, pinch or zoom</p><div class="zooms">' +
      '<button type="button" data-act="zoom" data-z="out" aria-label="Zoom out">−</button>' +
      '<button type="button" data-act="zoom" data-z="in" aria-label="Zoom in">+</button></div></div>' +
      '<div class="tl-scroll"><div class="tl-canvas" style="width:' + width + 'px">' +
      months + '<div class="tl-axis"></div>' + ticks +
      '<div class="tl-today" style="left:28px"><em>Today</em></div>' + marks +
      '</div></div></section>';
  }

  function viewIdeas() {
    var kind = state.settings.ideaKind === 'longer' ? 'longer' : 'daily';
    var sections = state.sections.slice().sort(byOrder);
    var body = '<div class="seg"><button type="button" data-act="idea-kind" data-kind="daily" class="' + (kind === 'daily' ? 'on' : '') + '">Add as today</button>' +
      '<button type="button" data-act="idea-kind" data-kind="longer" class="' + (kind === 'longer' ? 'on' : '') + '">Add as longer task</button></div>' +
      '<p class="hint">Tap a coloured list on an idea. It is copied across in one tap and stays here too.</p>' +
      '<div class="reorder-list" data-reorder="sections">' + sections.map(function (sec) {
        var ideas = state.ideas.filter(function (i) { return i.sectionId === sec.id; }).sort(byOrder);
        var list = sec.collapsed ? '' : '<div class="reorder-list" data-reorder="ideas">' + (ideas.length ? ideas.map(ideaRow).join('') : '<p class="hint">No ideas in this section yet.</p>') + '</div>';
        return '<section class="inset reorder" data-id="' + esc(sec.id) + '"><div class="idea-head">' +
          '<button type="button" class="icon-btn" data-act="collapse" data-id="' + esc(sec.id) + '" aria-label="' + (sec.collapsed ? 'Expand' : 'Collapse') + '" aria-expanded="' + (!sec.collapsed) + '">' + chev(!sec.collapsed) + '</button>' +
          '<input class="section-name" data-live="section-name" data-id="' + esc(sec.id) + '" value="' + esc(sec.name) + '" aria-label="Section name" maxlength="80">' +
          '<button type="button" class="handle" aria-label="Reorder section">' + SVG.handle + '</button>' +
          '<button type="button" class="icon-btn" data-act="add-idea" data-section="' + esc(sec.id) + '" aria-label="Add idea">' + SVG.plus + '</button>' +
          '</div>' + list +
          '<button type="button" class="row-link danger" data-act="delete-section" data-id="' + esc(sec.id) + '">Delete section</button></section>';
      }).join('') + '</div>' +
      '<button type="button" class="row-link" data-act="add-section" style="margin:4px 16px;width:auto">New section</button>';
    return header({ title: 'Ideas', sub: 'Things you might do', plus: true }) + '<div class="page">' + body + '</div>' + bannerHTML();
  }
  function ideaRow(idea) {
    var sent = sentLabel(idea);
    var pills = state.settings.tabs.map(function (tab) {
      return '<button type="button" data-act="idea-to-task" data-id="' + esc(idea.id) + '" data-tab="' + esc(tab.id) + '" style="background:' + validColor(tab.color) + '">' + esc(tabLabel(tab)) + '</button>';
    }).join('');
    return '<article class="idea reorder" data-id="' + esc(idea.id) + '">' +
      '<button type="button" class="handle" aria-label="Reorder">' + SVG.handle + '</button>' +
      '<div style="flex:1;min-width:0"><button type="button" class="idea-body" data-act="edit-idea" data-id="' + esc(idea.id) + '">' +
      '<strong>' + esc(idea.title) + '</strong>' + (idea.notes ? '<p>' + esc(idea.notes) + '</p>' : '') + '</button>' +
      '<div class="pills">' + pills + '</div>' + (sent ? '<div class="sent">' + esc(sent) + '</div>' : '') + '</div></article>';
  }
  function sentLabel(idea) {
    var sent = idea.sent || [];
    if (!sent.length) return '';
    var names = [];
    sent.forEach(function (s) {
      var tab = tabById(s.tabId);
      var n = tab ? tabLabel(tab) : 'a list';
      if (names.indexOf(n) < 0) names.push(n);
    });
    return 'Added to ' + names.join(', ');
  }

  function marksMap() {
    var marks = {};
    function bump(day, key) {
      if (!day) return;
      if (!marks[day]) marks[day] = { task: false, goal: false };
      marks[day][key] = true;
    }
    state.tasks.forEach(function (t) { bump(t.due, 'task'); });
    state.goals.forEach(function (g) {
      bump(g.targetDate, 'goal');
      (g.milestones || []).forEach(function (m) { bump(m.date, 'goal'); });
    });
    return marks;
  }
  function viewCalendar() {
    if (!cal.ym) cal.ym = today().slice(0, 7);
    if (!cal.day) cal.day = today();
    var y = +cal.ym.slice(0, 4);
    var m = +cal.ym.slice(5);
    var cells = TodoLogic.monthMatrix(y, m);
    var marks = marksMap();
    var tday = today();
    var dows = TodoLogic.WEEKDAYS.map(function (d) { return '<div class="dow">' + d.charAt(0) + '</div>'; }).join('');
    var grid = cells.map(function (day) {
      if (!day) return '<span class="cal-cell muted"></span>';
      var mark = marks[day] || {};
      var dots = (mark.task ? '<i></i>' : '') + (mark.goal ? '<i class="g"></i>' : '');
      var cls = 'cal-cell' + (day === tday ? ' today' : '') + (day === cal.day ? ' on' : '');
      return '<button type="button" class="' + cls + '" data-act="cal-day" data-day="' + day + '" aria-label="' + esc(TodoLogic.fmtDue(day, tday)) + '"><span>' + (+day.slice(8)) + '</span><span class="dots">' + dots + '</span></button>';
    }).join('');
    var items = itemsOn(cal.day);
    var list = items.length ? '<div class="inset">' + items.map(function (item) {
      if (item.kind === 'task') {
        var tab = tabById(item.task.tabId);
        return '<button type="button" class="day-item" data-act="open-task" data-id="' + esc(item.task.id) + '"><i class="color-dot" style="background:' + validColor(tab && tab.color) + '"></i><span><b>' + esc(item.task.title) + '</b><span>' +
          esc((tab ? tabLabel(tab) : 'Task') + (item.task.dueTime ? ' · ' + TodoLogic.fmtTimeHM(item.task.dueTime) : '') + (item.task.completed ? ' · Done' : '')) + '</span></span></button>';
      }
      if (item.kind === 'goal') {
        return '<button type="button" class="day-item" data-act="edit-goal" data-id="' + esc(item.goal.id) + '"><i class="color-dot" style="background:' + validColor(item.goal.color, '#AF52DE') + '"></i><span><b>' + esc(item.goal.title) + '</b><span>Goal · target</span></span></button>';
      }
      return '<button type="button" class="day-item" data-act="edit-goal" data-id="' + esc(item.goal.id) + '"><i class="color-dot" style="background:' + validColor(item.goal.color, '#AF52DE') + '"></i><span><b>' + esc(item.ms.title) + '</b><span>Milestone · ' + esc(item.goal.title) + '</span></span></button>';
    }).join('') + '</div>' : '<p class="hint">Nothing dated on this day.</p>';
    return header({ title: 'Calendar', sub: 'Tasks and goals with a date' }) + '<div class="page"><div class="inset"><div class="cal-head">' +
      '<button type="button" class="icon-btn" data-act="cal-move" data-dir="-1" aria-label="Previous month">' + SVG.back + '</button>' +
      '<h2>' + MONTHS[m - 1] + ' ' + y + '</h2>' +
      '<button type="button" class="icon-btn" data-act="cal-move" data-dir="1" aria-label="Next month" style="transform:scaleX(-1)">' + SVG.back + '</button></div>' +
      '<div class="cal-grid">' + dows + grid + '</div></div>' +
      '<div class="section-h"><h2>' + esc(TodoLogic.fmtDue(cal.day, tday)) + '</h2></div>' + list +
      '<p class="hint">Blue dots are dated tasks. Purple dots are goals or milestones. Days follow Europe/London.</p></div>' + bannerHTML();
  }
  function itemsOn(day) {
    var out = [];
    state.tasks.forEach(function (t) { if (t.due === day) out.push({ kind: 'task', task: t }); });
    state.goals.forEach(function (g) {
      if (g.targetDate === day) out.push({ kind: 'goal', goal: g });
      (g.milestones || []).forEach(function (ms) { if (ms.date === day) out.push({ kind: 'mile', goal: g, ms: ms }); });
    });
    return out;
  }

  function viewStats() {
    var period = state.settings.period || 'week';
    var info = TodoLogic.stats(state, period, today(), Date.now());
    var tday = today();
    var hours = info.dayBuckets.map(function (b) {
      return { label: b.label, value: b.seconds / 3600, future: !!b.future, emphasis: b.day === tday };
    });
    var comps = info.dayBuckets.map(function (b) {
      return { label: b.label, value: b.completions, future: !!b.future, emphasis: b.day === tday };
    });
    var weekday = info.weekday.map(function (w, i) {
      return { label: w.label.charAt(0), value: w.seconds / 3600, emphasis: TodoLogic.londonWeekday(tday) === i };
    });
    var busiest = info.busiest ? info.busiest.name + ' · ' + fmtSecs(info.busiest.seconds) : 'No time logged yet';
    var est = info.estimate;
    var estBody = est
      ? fmtSecs(est.actSeconds) + ' logged against ' + fmtSecs(est.estSeconds) + ' estimated. ' + accuracyPhrase(est)
      : 'Add an estimate and log time on the same task to see accuracy.';
    return header({ title: 'Stats', sub: 'London days, from timers and logged time' }) + '<div class="page">' +
      periodSeg(period) +
      '<div class="stat-grid">' +
      '<div class="stat wide"><em>' + esc(info.periodLabel) + '</em><strong>' + esc(fmtSecs(info.totalSeconds)) + '</strong><p>Time logged</p></div>' +
      '<div class="stat"><em>Daily average</em><strong>' + esc(fmtSecs(info.avgPerDaySeconds)) + '</strong><p>' + info.elapsedDays + ' day' + (info.elapsedDays === 1 ? '' : 's') + ' in range</p></div>' +
      '<div class="stat"><em>Weekly average</em><strong>' + esc(fmtSecs(info.avgPerWeekSeconds)) + '</strong><p>Mean of the weeks in range</p></div>' +
      '<div class="stat"><em>Work streak</em><strong>' + info.streak + ' day' + (info.streak === 1 ? '' : 's') + '</strong><p>In a row, with time logged or a task finished</p></div>' +
      '<div class="stat"><em>Busiest list</em><strong style="font-size:18px">' + esc(info.busiest ? info.busiest.name : '—') + '</strong><p>' + esc(busiest) + '</p></div>' +
      '</div>' +
      '<section class="chart-card"><h2>Hours per ' + (info.dayMode === 'week' ? 'week' : 'day') + '</h2>' +
      (info.totalSeconds > 0 ? TodoLogic.barsSVG(hours, { height: 140 }) : '<p class="hint">Log time and this fills in.</p>') + '</section>' +
      '<section class="chart-card"><h2>Average by weekday</h2>' + TodoLogic.barsSVG(weekday, { height: 120, color: '#AF52DE' }) + '</section>' +
      '<section class="chart-card"><h2>Tasks completed</h2><p class="hint" style="margin:0 4px 8px">' + info.completions + ' in this period</p>' +
      TodoLogic.barsSVG(comps, { height: 120, color: '#34C759' }) + '</section>' +
      '<section class="inset"><div class="card-h"><h2>Estimate vs actual</h2></div><p class="hint">' + esc(estBody) + '</p></section>' +
      pieSection(null) +
      '<p class="foot">A day counts once you log time or finish a task. Averages include quiet days in the range, so a blank Tuesday lowers the Tuesday bar.</p></div>' + bannerHTML();
  }
  function accuracyPhrase(est) {
    var pct = Math.round((est.ratio - 1) * 100);
    var tail = Math.abs(pct) <= 5 ? 'Right on your estimates' : (pct > 0 ? pct + '% over estimate' : Math.abs(pct) + '% under estimate');
    return tail + ', across ' + est.count + ' task' + (est.count === 1 ? '' : 's') + '.';
  }

  function viewSettings() {
    var theme = state.settings.theme || 'system';
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone;
    var install = standalone
      ? 'This copy is already on your Home Screen and runs full screen, including offline.'
      : 'On iPhone, open the Share sheet and tap Add to Home Screen. You get the icon, full screen, and offline use after the first open.';
    var lists = state.settings.tabs.map(function (tab, i) {
      var sw = SWATCHES.map(function (c) {
        return '<button type="button" data-act="tab-color" data-id="' + esc(tab.id) + '" data-color="' + c + '" class="' + (validColor(tab.color).toLowerCase() === c.toLowerCase() ? 'on' : '') + '" style="background:' + c + '" aria-label="Colour ' + c + '"></button>';
      }).join('');
      return '<div class="inset settings-group"><div class="cell"><span>Name</span>' +
        '<input type="text" data-live="tab-name" data-id="' + esc(tab.id) + '" value="' + esc(tab.name) + '" maxlength="40" aria-label="Name of list ' + (i + 1) + '"></div>' +
        '<div class="swatches">' + sw + '</div></div>';
    }).join('');
    return header({ title: 'Settings', sub: 'On this device only', back: true }) + '<div class="page">' +
      '<p class="block-h">Appearance</p><div class="seg">' + ['system', 'light', 'dark'].map(function (t) {
        return '<button type="button" data-act="theme" data-theme="' + t + '" class="' + (theme === t ? 'on' : '') + '">' + t.charAt(0).toUpperCase() + t.slice(1) + '</button>';
      }).join('') + '</div>' +
      '<p class="block-h">Today list</p><div class="inset"><div class="cell"><span>Roll unfinished tasks to the next day</span>' +
      '<button type="button" class="switch' + (state.settings.rollover ? ' on' : '') + '" data-act="rollover" role="switch" aria-checked="' + (state.settings.rollover ? 'true' : 'false') + '" aria-label="Roll unfinished tasks over"><i></i></button></div></div>' +
      '<p class="hint">On by default. At midnight in London, anything still open is marked Rolled over and stays on Today. Turn this off and those tasks move to Done as not finished instead. The change applies the next time a London day begins.</p>' +
      '<p class="block-h">Work lists</p>' + lists +
      '<p class="hint">These three names are yours. A remote add matches a tab by this name, or by its id.</p>' +
      syncSection() +
      '<p class="block-h">Backup</p><div class="inset">' +
      '<button type="button" class="cell" data-act="export"><span>Export JSON</span></button>' +
      '<button type="button" class="cell" data-act="import"><span>Import JSON</span></button>' +
      '<input id="import-file" type="file" accept="application/json,.json" hidden>' +
      '<button type="button" class="cell danger" data-act="reset"><span>Erase everything on this device</span></button></div>' +
      '<p class="foot">' + esc(install) + ' With sync off, nothing leaves this phone. Days, streaks and the midnight rollover use Europe/London.</p></div>';
  }

  function syncSection() {
    var on = !!loadSyncConfig();
    return '<p class="block-h">Sync</p><div class="inset">' +
      '<textarea id="sync-link" class="sync-link" rows="3" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Sync link" placeholder="' +
      (on ? 'Link saved on this phone. Paste a new one to replace it.' : 'https://script.google.com/macros/s/…/exec#key') + '"></textarea>' +
      '<button type="button" class="cell" data-act="save-sync"><span>Save link</span></button>' +
      '<button type="button" class="cell" data-act="sync-now"><span>Sync now</span></button>' +
      (on ? '<button type="button" class="cell danger" data-act="sync-off"><span>Turn sync off</span></button>' : '') +
      '</div><p class="hint" id="sync-status">' + esc(syncStatusText()) + '</p>' +
      '<p class="hint">Paste one link: the web app URL with the key after #. It stays on this phone. New tasks from your assistant show up when the app opens, when you come back to it, and about every minute while it is open. Sync off keeps everything on this phone, as before.</p>';
  }

  function viewHTML() {
    if (route.view === 'goals') return viewGoals();
    if (route.view === 'ideas') return viewIdeas();
    if (route.view === 'calendar') return viewCalendar();
    if (route.view === 'stats') return viewStats();
    if (route.view === 'settings') return viewSettings();
    if (route.view === 'done') return viewDone();
    return viewWork();
  }

  function render() {
    var screen = document.getElementById('screen');
    var key = route.view + ':' + (route.tabId || '');
    var keep = key === renderKey;
    var top = keep ? screen.scrollTop : 0;
    var oldTl = document.querySelector('.tl-scroll');
    var tl = oldTl ? { left: oldTl.scrollLeft, w: oldTl.scrollWidth } : null;
    screen.innerHTML = viewHTML();
    document.getElementById('tabbar').innerHTML = tabbarHTML();
    screen.scrollTop = top;
    screen.classList.toggle('compact', top > 36);
    var neu = document.querySelector('.tl-scroll');
    if (tl && neu && tl.w) neu.scrollLeft = tl.left * (neu.scrollWidth / tl.w);
    if (!keep) {
      var active = document.querySelector('#tabbar [aria-current="page"]');
      if (active) active.scrollIntoView({ inline: 'center', block: 'nearest' });
      var page = screen.querySelector('.page');
      if (page) page.classList.add('view-in');
    }
    renderKey = key;
  }
  function paintTabs() { document.getElementById('tabbar').innerHTML = tabbarHTML(); }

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
    clearTimeout(closeTimer);
    var overlay = document.getElementById('overlay');
    overlay.classList.remove('out');
    overlay.classList.add('on');
    overlay.innerHTML = html;
  }
  function closeOverlay() {
    var overlay = document.getElementById('overlay');
    if (!overlay.classList.contains('on')) { overlay.innerHTML = ''; sheetType = null; return; }
    overlay.classList.add('out');
    clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      overlay.innerHTML = '';
      overlay.classList.remove('on', 'out');
      sheetType = null;
    }, 220);
  }
  function confirmSheet(message, okLabel, fn) {
    var overlay = document.getElementById('overlay');
    overlay.classList.add('on');
    var layer = document.createElement('div');
    layer.className = 'confirm-layer';
    layer.innerHTML = '<div class="backdrop" data-act="close-confirm"></div><div class="actionsheet"><div class="group"><p>' + esc(message) +
      '</p><button type="button" class="destructive" data-act="confirm-ok">' + esc(okLabel) + '</button></div>' +
      '<button type="button" class="cancel" data-act="close-confirm">Cancel</button></div>';
    overlay.appendChild(layer);
    confirmSheet.fn = fn;
  }
  function openAction(title, items) {
    openAction.items = items;
    openOverlay('<div class="backdrop" data-act="close-sheet"></div><div class="actionsheet" role="dialog"><div class="group"><p>' + esc(title) + '</p>' +
      items.map(function (item, i) { return '<button type="button" data-act="action-pick" data-i="' + i + '">' + esc(item.label) + '</button>'; }).join('') +
      '</div><button type="button" class="cancel" data-act="close-sheet">Cancel</button></div>');
  }

  function blankTask(presets) {
    return {
      id: null,
      tabId: (presets && presets.tabId) || route.tabId || state.settings.tabs[0].id,
      kind: (presets && presets.kind) || 'daily',
      title: '', notes: '', listDay: today(), due: null, dueTime: null, priority: null, url: '',
      subtasks: [], flagged: false, estimateMin: null, calendar: false,
      rolledOver: false, completed: false, completedAt: null, dropped: false, droppedAt: null,
      order: 0, createdAt: null
    };
  }
  function openTaskSheet(task, presets) {
    sheetType = 'task';
    var t = task ? Object.assign({}, task, { subtasks: (task.subtasks || []).map(function (s) { return Object.assign({}, s); }) }) : blankTask(presets);
    openTaskSheet.current = t;
    var chips = [15, 30, 60, 120];
    var known = chips.indexOf(t.estimateMin) >= 0;
    var estCustom = t.estimateMin && !known;
    var pri = t.priority || 'none';
    openOverlay(
      '<div class="backdrop" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + (t.id ? 'Edit task' : 'New task') + '">' +
      '<div class="grabber"></div><header class="sheet-bar"><button type="button" class="text-btn" data-act="close-sheet">Cancel</button><h2>' + (t.id ? 'Details' : 'New task') + '</h2>' +
      '<button type="button" class="text-btn" data-act="save-task">' + (t.id ? 'Done' : 'Add') + '</button></header><div class="sheet-body">' +
      '<div class="inset"><div style="padding:12px 16px 8px"><input class="title-field" id="task-title" placeholder="Title" value="' + esc(t.title) + '" aria-label="Title" maxlength="300" autocomplete="off">' +
      '<textarea class="notes-field" id="task-notes" placeholder="Notes" aria-label="Notes" maxlength="5000">' + esc(t.notes) + '</textarea></div></div>' +
      '<div class="seg" style="margin-top:12px"><button type="button" data-act="pick-kind" data-kind="daily" class="' + (t.kind !== 'longer' ? 'on' : '') + '">Today</button>' +
      '<button type="button" data-act="pick-kind" data-kind="longer" class="' + (t.kind === 'longer' ? 'on' : '') + '">Longer task</button></div>' +
      '<div class="inset"><div class="stack-row"><span class="k">List</span><div class="choice">' + state.settings.tabs.map(function (tab) {
        return '<button type="button" data-act="pick-tab" data-tabpick="' + esc(tab.id) + '" class="' + (tab.id === t.tabId ? 'on' : '') + '">' + esc(tabLabel(tab)) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="stack-row"><label for="due">Date</label><input id="due" type="date" value="' + esc(t.due || '') + '"><button type="button" class="text-btn" data-act="clear-due">Clear</button></div>' +
      '<div class="stack-row"><label for="due-time">Time</label><input id="due-time" type="time" value="' + esc(t.dueTime || '') + '"></div>' +
      '<div class="stack-row"><span class="k">Priority</span><div class="choice">' +
      [['none', 'None', ''], ['low', 'Low', 'low'], ['medium', 'Medium', 'medium'], ['high', 'High', 'high']].map(function (p) {
        return '<button type="button" data-act="pick-pri" data-pri="' + p[0] + '" class="' + p[2] + (pri === p[0] ? ' on' : '') + '">' + p[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="stack-row"><label for="url">URL</label><input id="url" type="text" inputmode="url" placeholder="Optional" value="' + esc(t.url) + '" autocapitalize="off" autocorrect="off"></div>' +
      '<div class="stack-row"><span class="k">Flag</span><button type="button" id="flag" class="switch' + (t.flagged ? ' on' : '') + '" data-act="toggle-flag" role="switch" aria-checked="' + (t.flagged ? 'true' : 'false') + '"><i></i></button></div></div>' +
      '<p class="block-h">How long will this take?</p><div class="chips">' +
      chips.map(function (n) {
        return '<button type="button" data-act="pick-est" data-est="' + n + '" class="' + (t.estimateMin === n ? 'on' : '') + '">' + esc(TodoLogic.fmtMin(n)) + '</button>';
      }).join('') +
      '<button type="button" data-act="pick-est" data-est="custom" class="' + (estCustom ? 'on' : '') + '">Custom</button></div>' +
      '<div id="est-custom" class="stack-row" ' + (estCustom ? '' : 'hidden') + '><label for="est-num">Custom</label>' +
      '<input id="est-num" data-live="est-num" type="number" min="1" max="10000" inputmode="numeric" value="' + (estCustom ? t.estimateMin : '') + '">' +
      '<select id="est-unit" data-live="est-num"><option value="m" selected>min</option><option value="h">hours</option></select></div>' +
      '<input type="hidden" id="estimate" value="' + (t.estimateMin || '') + '">' +
      '<div id="time-block">' + timeBlock(t) + '</div>' +
      '<div id="cal-block"></div>' +
      '<p class="block-h">Subtasks</p><div class="inset" style="padding:6px 0"><div id="subs">' + (t.subtasks || []).map(subRow).join('') + '</div>' +
      '<button type="button" class="row-link" data-act="add-sub">Add subtask</button></div>' +
      (t.id ? '<button type="button" class="row-link danger" data-act="delete-task" style="margin-top:8px">Delete task</button>' : '') +
      ((t.completed || t.dropped) ? '<button type="button" class="row-link" data-act="restore-task">Put back on the list</button>' : '') +
      '</div></div>'
    );
    refreshCalBlock();
    if (!t.id) setTimeout(function () { var f = document.getElementById('task-title'); if (f) f.focus(); }, 350);
  }
  function subRow(s) {
    return '<div class="sub" data-id="' + esc(s.id) + '">' + checkBtn(!!s.done, '#007AFF', 'sub-toggle') +
      '<input value="' + esc(s.title) + '" aria-label="Subtask" maxlength="300">' +
      '<button type="button" class="x" data-act="sub-del" aria-label="Remove subtask">×</button></div>';
  }
  function timeBlock(t) {
    var logs = state.logs.filter(function (l) { return t.id && l.taskId === t.id; }).slice().sort(function (a, b) {
      return String(b.londonDay).localeCompare(String(a.londonDay));
    });
    var running = state.timer && t.id && state.timer.taskId === t.id;
    var total = t.id ? taskSeconds(t.id) : 0;
    var rows = logs.slice(0, 8).map(function (l) {
      var how = l.source === 'manual' ? 'Entered' : (l.source === 'completion' ? 'Actual' : 'Timer');
      return '<div class="stack-row"><span class="k">' + esc(TodoLogic.fmtDue(l.londonDay, today())) + ' · ' + how + '</span><b>' +
        esc(fmtSecs(l.seconds)) + '</b><button type="button" class="x" data-act="del-log" data-id="' + esc(l.id) + '" aria-label="Remove time entry">×</button></div>';
    }).join('');
    return '<p class="block-h">Time logged</p><div class="inset"><div class="stack-row"><span class="k">' + esc(fmtSecs(total)) +
      (running ? ' · <b data-timer>' + esc(TodoLogic.fmtClock((Date.now() - state.timer.startedAt) / 1000)) + '</b>' : '') +
      '</span><button type="button" class="text-btn" data-act="sheet-timer">' + (running ? 'Stop' : 'Start timer') + '</button></div>' +
      '<div class="chips"><button type="button" data-act="add-time" data-min="15">+15m</button>' +
      '<button type="button" data-act="add-time" data-min="30">+30m</button><button type="button" data-act="add-time" data-min="60">+1h</button></div>' +
      '<div class="stack-row"><label for="add-min">Add</label><input id="add-min" type="number" min="1" max="10000" inputmode="numeric" placeholder="min">' +
      '<input id="add-day" type="date" value="' + today() + '" aria-label="Day to log"><button type="button" class="text-btn" data-act="add-time-custom">Log</button></div>' +
      rows + '</div>';
  }
  function refreshTimeBlock() {
    var host = document.getElementById('time-block');
    var t = openTaskSheet.current;
    if (host && t) host.innerHTML = timeBlock(t);
  }
  function refreshCalBlock() {
    var host = document.getElementById('cal-block');
    var due = document.getElementById('due');
    if (!host || !due) return;
    if (!due.value) { host.innerHTML = ''; return; }
    var on = openTaskSheet.current && openTaskSheet.current.calendar;
    var flag = document.getElementById('flag');
    host.innerHTML = '<p class="block-h">Calendar</p><div class="inset"><div class="stack-row"><span class="k">Add to calendar</span>' +
      '<button type="button" id="cal-toggle" class="switch' + (on ? ' on' : '') + '" data-act="toggle-cal" role="switch" aria-checked="' + (on ? 'true' : 'false') + '"><i></i></button></div>' +
      (on ? '<button type="button" class="cell" data-act="save-ics"><span>Apple Calendar (.ics)</span></button><button type="button" class="cell" data-act="open-google"><span>Add to Google Calendar</span></button>' : '') +
      '</div>' + (on ? '<p class="hint">The .ics opens in Calendar on iPhone. A timed task is one hour. No time means all day. The Google link opens in the browser.</p>' : '');
    if (flag && flag.id) { /* keep lint quiet */ }
  }
  function taskFromForm() {
    var titleEl = document.getElementById('task-title');
    if (!titleEl) return null;
    var kindBtn = document.querySelector('[data-kind].on');
    var tabBtn = document.querySelector('[data-tabpick].on');
    var priBtn = document.querySelector('[data-pri].on');
    var est = document.getElementById('estimate');
    var estimateMin = est && est.value ? Math.max(0, Math.round(Number(est.value))) : null;
    if (estimateMin === 0) estimateMin = null;
    var subs = [].map.call(document.querySelectorAll('#subs .sub'), function (row) {
      return {
        id: row.dataset.id || uid(),
        title: row.querySelector('input').value.trim(),
        done: row.querySelector('.check').classList.contains('on')
      };
    }).filter(function (s) { return s.title; });
    var current = openTaskSheet.current || blankTask();
    return {
      title: titleEl.value.trim(),
      notes: document.getElementById('task-notes').value.trim(),
      kind: kindBtn && kindBtn.dataset.kind === 'longer' ? 'longer' : 'daily',
      tabId: tabBtn ? tabBtn.dataset.tabpick : current.tabId,
      due: document.getElementById('due').value || null,
      dueTime: document.getElementById('due-time').value || null,
      priority: priBtn && priBtn.dataset.pri !== 'none' ? priBtn.dataset.pri : null,
      url: document.getElementById('url').value.trim(),
      flagged: document.getElementById('flag').classList.contains('on'),
      estimateMin: estimateMin,
      calendar: !!(document.getElementById('cal-toggle') && document.getElementById('cal-toggle').classList.contains('on')),
      subtasks: subs
    };
  }
  function shakeTitle() {
    var f = document.getElementById('task-title') || document.getElementById('goal-title') || document.getElementById('idea-title');
    if (!f) return;
    f.classList.remove('shake');
    void f.offsetWidth;
    f.classList.add('shake');
    f.focus();
  }
  function upsertFromForm() {
    var snap = taskFromForm();
    if (!snap) return null;
    if (!snap.title) { shakeTitle(); return null; }
    var t = openTaskSheet.current && openTaskSheet.current.id ? taskById(openTaskSheet.current.id) : null;
    if (!t) {
      t = blankTask();
      t.id = uid();
      t.createdAt = new Date().toISOString();
      t.order = nextOrder(state.tasks.filter(function (x) { return x.tabId === snap.tabId && x.kind === snap.kind; }));
      t.listDay = today();
      state.tasks.push(t);
    }
    var prevKind = t.kind;
    t.tabId = snap.tabId;
    t.kind = snap.kind;
    t.title = snap.title;
    t.notes = snap.notes;
    t.due = snap.due;
    t.dueTime = snap.dueTime;
    t.priority = snap.priority;
    t.url = snap.url;
    t.flagged = snap.flagged;
    t.estimateMin = snap.estimateMin;
    t.calendar = snap.calendar;
    t.subtasks = snap.subtasks;
    if (t.kind === 'daily' && (!t.listDay || (t.listDay < today() && !t.rolledOver) || prevKind !== 'daily')) t.listDay = today();
    if (state.timer && state.timer.taskId === t.id) {
      state.timer.tabId = t.tabId;
      state.timer.taskTitle = t.title;
    }
    openTaskSheet.current = t;
    persist();
    return t;
  }

  function openGoalSheet(goal) {
    sheetType = 'goal';
    var g = goal ? JSON.parse(JSON.stringify(goal)) : {
      id: null, title: '', notes: '', targetDate: null, progress: 0, progressMode: 'manual',
      color: TodoLogic.PALETTE[state.goals.length % TodoLogic.PALETTE.length],
      milestones: [], order: nextOrder(state.goals), createdAt: null
    };
    openGoalSheet.current = g;
    openOverlay(
      '<div class="backdrop" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Goal"><div class="grabber"></div>' +
      '<header class="sheet-bar"><button type="button" class="text-btn" data-act="close-sheet">Cancel</button><h2>' + (g.id ? 'Goal' : 'New goal') + '</h2>' +
      '<button type="button" class="text-btn" data-act="save-goal">Done</button></header><div class="sheet-body">' +
      '<div class="inset"><div style="padding:12px 16px 8px"><input class="title-field" id="goal-title" placeholder="Goal" value="' + esc(g.title) + '" aria-label="Goal title" maxlength="300">' +
      '<textarea class="notes-field" id="goal-notes" placeholder="Notes" aria-label="Notes">' + esc(g.notes || '') + '</textarea></div></div>' +
      '<div class="inset" style="margin-top:12px"><div class="stack-row"><label for="g-date">Target date</label><input id="g-date" type="date" value="' + esc(g.targetDate || '') + '"></div>' +
      '<div class="stack-row"><span class="k">Progress</span><div class="choice"><button type="button" data-act="g-mode" data-mode="manual" class="' + (g.progressMode !== 'milestones' ? 'on' : '') + '">Manual</button>' +
      '<button type="button" data-act="g-mode" data-mode="milestones" class="' + (g.progressMode === 'milestones' ? 'on' : '') + '">Milestones</button></div></div>' +
      '<div class="stack-row" id="g-slider"' + (g.progressMode === 'milestones' ? ' hidden' : '') + '><label for="g-progress">Percent</label>' +
      '<input id="g-progress" data-live="g-progress" type="range" min="0" max="100" value="' + (g.progress || 0) + '"><b id="g-progress-label">' + (g.progress || 0) + '%</b></div></div>' +
      '<p class="block-h">Milestones</p><div class="inset" style="padding:6px 0"><div id="miles">' + (g.milestones || []).map(mileRow).join('') + '</div>' +
      '<button type="button" class="row-link" data-act="add-mile">Add milestone</button></div>' +
      (g.id ? '<button type="button" class="row-link danger" data-act="delete-goal">Delete goal</button>' : '') +
      '<p class="hint">Dated goals and milestones are plotted on the timeline, from today out to the furthest date.</p></div></div>'
    );
    if (!g.id) setTimeout(function () { var f = document.getElementById('goal-title'); if (f) f.focus(); }, 350);
  }
  function mileRow(m) {
    return '<div class="sub" data-id="' + esc(m.id) + '">' + checkBtn(!!m.done, '#AF52DE', 'sub-toggle') +
      '<input value="' + esc(m.title) + '" aria-label="Milestone" placeholder="Milestone">' +
      '<input type="date" value="' + esc(m.date || '') + '" aria-label="Milestone date">' +
      '<button type="button" class="x" data-act="sub-del" aria-label="Remove milestone">×</button></div>';
  }
  function goalFromForm() {
    var title = document.getElementById('goal-title');
    if (!title) return null;
    var modeBtn = document.querySelector('[data-mode].on');
    var miles = [].map.call(document.querySelectorAll('#miles .sub'), function (row) {
      var inputs = row.querySelectorAll('input');
      return {
        id: row.dataset.id || uid(),
        title: inputs[0].value.trim(),
        date: inputs[1] && inputs[1].value ? inputs[1].value : null,
        done: row.querySelector('.check').classList.contains('on')
      };
    }).filter(function (m) { return m.title; });
    return {
      title: title.value.trim(),
      notes: document.getElementById('goal-notes').value.trim(),
      targetDate: document.getElementById('g-date').value || null,
      progressMode: modeBtn && modeBtn.dataset.mode === 'milestones' ? 'milestones' : 'manual',
      progress: Math.round(Number(document.getElementById('g-progress').value) || 0),
      milestones: miles
    };
  }

  function openIdeaSheet(idea, sectionId) {
    sheetType = 'idea';
    var item = idea ? Object.assign({}, idea) : {
      id: null, sectionId: sectionId || (state.sections[0] && state.sections[0].id), title: '', notes: '', sent: []
    };
    openIdeaSheet.current = item;
    var options = state.sections.slice().sort(byOrder).map(function (s) {
      return '<option value="' + esc(s.id) + '"' + (s.id === item.sectionId ? ' selected' : '') + '>' + esc(s.name) + '</option>';
    }).join('');
    openOverlay(
      '<div class="backdrop" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Idea"><div class="grabber"></div>' +
      '<header class="sheet-bar"><button type="button" class="text-btn" data-act="close-sheet">Cancel</button><h2>' + (item.id ? 'Idea' : 'New idea') + '</h2>' +
      '<button type="button" class="text-btn" data-act="save-idea">Done</button></header><div class="sheet-body">' +
      '<div class="inset"><div style="padding:12px 16px"><input class="title-field" id="idea-title" placeholder="Idea" value="' + esc(item.title) + '" aria-label="Idea" maxlength="300">' +
      '<textarea class="notes-field" id="idea-notes" placeholder="Notes" aria-label="Notes">' + esc(item.notes || '') + '</textarea></div></div>' +
      '<div class="inset" style="margin-top:12px"><div class="stack-row"><label for="idea-section">Section</label><select id="idea-section">' + options + '</select></div></div>' +
      (item.id ? '<button type="button" class="row-link danger" data-act="delete-idea">Delete idea</button>' : '') +
      '</div></div>'
    );
    if (!item.id) setTimeout(function () { var f = document.getElementById('idea-title'); if (f) f.focus(); }, 350);
  }

  function calendarTask() {
    var snap = taskFromForm();
    if (!snap) return null;
    var current = openTaskSheet.current || {};
    return {
      id: current.id || ('new-' + today()),
      title: snap.title || 'Task',
      notes: snap.notes,
      url: safeUrl(snap.url),
      due: snap.due,
      dueTime: snap.dueTime
    };
  }
  function downloadICS(task) {
    var ics = TodoLogic.buildICS(task);
    if (!ics) { toast('Add a date first'); return; }
    var name = (task.title || 'task').replace(/[^\w\s-]+/g, '').trim().slice(0, 40) || 'task';
    var file = new File([ics], name + '.ics', { type: 'text/calendar' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: task.title }).catch(function () {});
      return;
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function stopTimer() {
    if (!state.timer) return;
    var timer = state.timer;
    var task = taskById(timer.taskId);
    TodoLogic.splitInterval(timer.startedAt, Date.now()).forEach(function (part) {
      if (part.seconds < 0.5) return;
      state.logs.push({
        id: uid(), taskId: timer.taskId, tabId: timer.tabId || (task && task.tabId) || null,
        taskTitle: (task && task.title) || timer.taskTitle || 'Task',
        londonDay: part.londonDay, startedAt: part.startedAt, endedAt: part.endedAt,
        seconds: part.seconds, source: 'timer'
      });
    });
    state.timer = null;
  }
  function startTimer(task) {
    if (state.timer) stopTimer();
    state.timer = { taskId: task.id, tabId: task.tabId, taskTitle: task.title, startedAt: Date.now() };
  }
  function addLog(task, minutes, day) {
    var seconds = Math.round(Number(minutes) * 60);
    if (!task || !task.id || !(seconds > 0)) return;
    state.logs.push({
      id: uid(), taskId: task.id, tabId: task.tabId, taskTitle: task.title,
      londonDay: day || today(), startedAt: null, endedAt: null, seconds: seconds, source: 'manual'
    });
  }
  function timerSeconds(taskId) {
    var s = 0;
    state.logs.forEach(function (l) {
      if (l.taskId === taskId && l.source === 'timer') s += l.seconds || 0;
    });
    return s;
  }
  function clearCompletionTime(t) {
    if (!t) return;
    state.logs = state.logs.filter(function (l) {
      if (l.taskId !== t.id) return true;
      if (l.source === 'completion') return false;
      if (t.completionLogId && l.id === t.completionLogId) return false;
      return true;
    });
    t.completionLogId = null;
  }
  function saveCompletionActual(task, minutes) {
    var hadTimer = state.logs.some(function (l) { return l.taskId === task.id && l.source === 'timer'; });
    state.logs = state.logs.filter(function (l) {
      if (l.taskId !== task.id) return true;
      if (l.source === 'completion') return false;
      if (hadTimer && l.source === 'timer') return false;
      return true;
    });
    var id = uid();
    state.logs.push({
      id: id,
      taskId: task.id,
      tabId: task.tabId,
      taskTitle: task.title,
      londonDay: today(),
      startedAt: null,
      endedAt: null,
      seconds: Math.round(minutes * 60),
      source: 'completion'
    });
    task.completionLogId = id;
  }
  function askDuration(t) {
    var pre = TodoLogic.completionPrefill(timerSeconds(t.id), t.estimateMin);
    askDuration.taskId = t.id;
    var chips = [15, 30, 60, 120];
    var note = pre.source === 'timer'
      ? 'From the timer. This is saved as the time spent.'
      : (pre.source === 'estimate' ? 'From your estimate. This is saved as the time spent.' : 'Optional. Skip if you don’t want it counted.');
    sheetType = 'duration';
    openOverlay(
      '<div class="backdrop" data-act="skip-duration"></div>' +
      '<div class="sheet compact-sheet" role="dialog" aria-modal="true" aria-labelledby="dur-q">' +
      '<div class="grabber"></div><header class="sheet-bar">' +
      '<button type="button" class="text-btn" data-act="skip-duration">Skip</button>' +
      '<h2 id="dur-q">How long did it take?</h2>' +
      '<button type="button" class="text-btn" data-act="save-duration">Save</button></header>' +
      '<div class="sheet-body"><p class="dur-title">' + esc(t.title) + '</p>' +
      '<p class="dur-prefill">' + esc(note) + ' It updates this list, the pie and Stats straight away. Untick the task to remove it.</p>' +
      '<div class="chips">' + chips.map(function (n) {
        return '<button type="button" data-act="dur-chip" data-dur="' + n + '" class="' + (pre.minutes === n ? 'on' : '') + '">' + esc(TodoLogic.fmtMin(n)) + '</button>';
      }).join('') + '</div>' +
      '<div class="inset"><div class="stack-row"><label for="dur-num">Custom</label>' +
      '<input id="dur-num" data-live="dur-num" type="number" min="1" max="10000" inputmode="numeric" placeholder="Minutes" value="' + (pre.minutes || '') + '" aria-label="Minutes">' +
      '<span>min</span></div></div></div></div>'
    );
  }
  function completeTask(t) {
    if (!t || t.completed || t.dropped) return;
    if (state.timer && state.timer.taskId === t.id) stopTimer();
    t.completed = true;
    t.completedAt = new Date().toISOString();
    t.dropped = false;
    persist();
    render();
    askDuration(t);
  }
  function restoreTask(t) {
    t.completed = false;
    t.completedAt = null;
    t.dropped = false;
    t.droppedAt = null;
    clearCompletionTime(t);
    if (t.kind === 'daily') {
      if (!t.listDay || t.listDay < today()) t.rolledOver = true;
      t.listDay = today();
    }
  }
  function removeTask(id) {
    var t = taskById(id);
    if (!t) return null;
    var idx = state.tasks.indexOf(t);
    state.tasks.splice(idx, 1);
    if (state.timer && state.timer.taskId === id) state.timer = null;
    return { task: t, index: idx };
  }

  var actions = {
    goto: function (el) {
      backStack = [];
      if (el.dataset.view === 'work') {
        route = { view: 'work', tabId: el.dataset.tab };
        state.settings.lastTab = el.dataset.tab;
        persist();
      } else route = { view: el.dataset.view };
      render();
    },
    back: function () {
      route = backStack.pop() || { view: 'work', tabId: state.settings.tabs[0].id };
      render();
    },
    settings: function () {
      backStack.push({ view: route.view, tabId: route.tabId });
      route = { view: 'settings' };
      render();
    },
    add: function () {
      if (route.view === 'goals') openGoalSheet(null);
      else if (route.view === 'ideas') actions['add-idea']();
      else openTaskSheet(null, { tabId: route.tabId, kind: 'daily' });
    },
    'add-longer': function () { openTaskSheet(null, { tabId: route.tabId, kind: 'longer' }); },
    quick: function (form) {
      var input = form.querySelector('input');
      var title = input.value.trim();
      if (!title) return;
      var tabId = route.tabId;
      state.tasks.push(Object.assign(blankTask({ tabId: tabId, kind: 'daily' }), {
        id: uid(), title: title, createdAt: new Date().toISOString(),
        order: nextOrder(state.tasks.filter(function (t) { return t.tabId === tabId && t.kind === 'daily'; }))
      }));
      persist();
      render();
    },
    toggle: function (el) {
      var t = taskById(el.dataset.id);
      if (!t) return;
      if (t.completed || t.dropped) {
        restoreTask(t);
        persist();
        render();
      } else completeTask(t);
    },
    'edit-task': function (el) {
      var t = taskById(el.dataset.id);
      if (t) openTaskSheet(t);
    },
    'open-task': function (el) {
      var t = taskById(el.dataset.id);
      if (!t) return;
      openTaskSheet(t);
    },
    timer: function (el) {
      var t = taskById(el.dataset.id);
      if (!t) return;
      if (state.timer && state.timer.taskId === t.id) stopTimer();
      else startTimer(t);
      persist();
      render();
    },
    'open-done': function () {
      backStack.push({ view: route.view, tabId: route.tabId });
      route = { view: 'done', tabId: route.tabId };
      render();
    },
    'toggle-longer': function () {
      var tab = tabById(route.tabId);
      if (!tab) return;
      tab.longerOpen = !tab.longerOpen;
      persist();
      render();
    },
    period: function (el) {
      state.settings.period = el.dataset.p;
      persist();
      render();
    },
    'pie-mode': function (el) {
      state.settings.pieMode = el.dataset.mode === 'tasks' ? 'tasks' : 'tabs';
      persist();
      render();
    },
    'pie-tab': function (el) {
      state.settings.pieTab = el.dataset.tab;
      persist();
      render();
    },
    zoom: function (el) {
      var factor = el.dataset.z === 'in' ? 1.25 : 0.8;
      state.settings.timelinePx = TodoLogic.clamp((state.settings.timelinePx || 28) * factor, 8, 96);
      persist();
      render();
    },
    'cal-move': function (el) {
      var y = +cal.ym.slice(0, 4);
      var m = +cal.ym.slice(5) + Number(el.dataset.dir);
      if (m < 1) { m = 12; y--; }
      if (m > 12) { m = 1; y++; }
      cal.ym = y + '-' + TodoLogic.pad(m);
      render();
    },
    'cal-day': function (el) { cal.day = el.dataset.day; render(); },
    'edit-goal': function (el) {
      var g = goalById(el.dataset.id);
      if (g) openGoalSheet(g);
    },
    'edit-idea': function (el) {
      var idea = ideaById(el.dataset.id);
      if (idea) openIdeaSheet(idea);
    },
    'idea-kind': function (el) {
      state.settings.ideaKind = el.dataset.kind === 'longer' ? 'longer' : 'daily';
      persist();
      render();
    },
    'idea-to-task': function (el) {
      var idea = ideaById(el.dataset.id);
      var tab = tabById(el.dataset.tab);
      if (!idea || !tab) return;
      var kind = state.settings.ideaKind === 'longer' ? 'longer' : 'daily';
      var task = Object.assign(blankTask({ tabId: tab.id, kind: kind }), {
        id: uid(), title: idea.title, notes: idea.notes || '', createdAt: new Date().toISOString(),
        fromIdea: idea.id,
        order: nextOrder(state.tasks.filter(function (t) { return t.tabId === tab.id && t.kind === kind; }))
      });
      state.tasks.push(task);
      idea.sent = idea.sent || [];
      idea.sent.push({ tabId: tab.id, taskId: task.id, kind: kind });
      persist();
      render();
      toast('Added to ' + tabLabel(tab), 'View', function () {
        backStack = [];
        route = { view: 'work', tabId: tab.id };
        state.settings.lastTab = tab.id;
        persist();
        render();
      });
    },
    collapse: function (el) {
      var s = sectionById(el.dataset.id);
      if (!s) return;
      s.collapsed = !s.collapsed;
      persist();
      render();
    },
    'add-section': function () {
      var s = { id: uid(), name: 'New section', collapsed: false, order: nextOrder(state.sections, 'end') };
      state.sections.push(s);
      persist();
      render();
      var input = document.querySelector('.section-name[data-id="' + s.id + '"]');
      if (input) { input.focus(); input.select(); }
    },
    'add-idea': function (el) {
      var sectionId = el && el.dataset ? el.dataset.section : '';
      if (sectionId) { openIdeaSheet(null, sectionId); return; }
      var sections = state.sections.slice().sort(byOrder);
      if (!sections.length) { actions['add-section'](); return; }
      if (sections.length === 1) { openIdeaSheet(null, sections[0].id); return; }
      openAction('Add an idea to', sections.map(function (s) {
        return { label: s.name, fn: function () { openIdeaSheet(null, s.id); } };
      }));
    },
    'delete-section': function (el) {
      var s = sectionById(el.dataset.id);
      if (!s) return;
      confirmSheet('Delete “' + s.name + '” and the ideas in it?', 'Delete', function () {
        state.sections = state.sections.filter(function (x) { return x.id !== s.id; });
        state.ideas = state.ideas.filter(function (i) { return i.sectionId !== s.id; });
        if (!state.sections.length) state.sections.push({ id: uid(), name: 'Ideas', collapsed: false, order: 0 });
        persist();
        closeOverlay();
        render();
      });
    },
    'tab-name': function (el) {
      var tab = tabById(el.dataset.id);
      if (!tab) return;
      tab.name = el.value;
      paintTabs();
      persist();
    },
    'section-name': function (el) {
      var s = sectionById(el.dataset.id);
      if (!s) return;
      s.name = el.value;
      persist();
    },
    'tab-color': function (el) {
      var tab = tabById(el.dataset.id);
      if (!tab) return;
      tab.color = el.dataset.color;
      persist();
      render();
    },
    theme: function (el) {
      state.settings.theme = el.dataset.theme;
      applyTheme(state.settings.theme);
      persist();
      render();
    },
    rollover: function (el) {
      state.settings.rollover = !state.settings.rollover;
      el.classList.toggle('on', state.settings.rollover);
      el.setAttribute('aria-checked', state.settings.rollover ? 'true' : 'false');
      persist();
    },
    'save-sync': function () {
      var input = document.getElementById('sync-link');
      var parsed = TodoLogic.parseSyncLink(input ? input.value : '');
      if (!parsed) { toast('That link needs the web app URL and the key'); return; }
      saveSyncConfig(parsed);
      if (input) input.value = '';
      syncError = '';
      render();
      toast('Sync link saved on this phone');
      syncNow(true);
    },
    'sync-now': function () { syncNow(true); },
    'sync-off': function () {
      clearSyncConfig();
      syncError = '';
      render();
      toast('Sync is off');
    },
    export: function () {
      var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'the-todo-backup-' + today() + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast('Backup downloaded');
    },
    import: function () {
      var input = document.getElementById('import-file');
      if (input) input.click();
    },
    'import-file': function (el) {
      var file = el.files && el.files[0];
      el.value = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var data;
        try { data = JSON.parse(String(reader.result)); }
        catch (e) { toast('That file isn’t valid JSON'); return; }
        if (!data || typeof data !== 'object' || !Array.isArray(data.tasks)) { toast('That file isn’t a To Do backup'); return; }
        confirmSheet('Replace everything on this device with this backup?', 'Replace', function () {
          state = migrate(data);
          state.timer = null;
          state = TodoLogic.applyRollover(state, today());
          if (!tabById(state.settings.lastTab)) state.settings.lastTab = state.settings.tabs[0].id;
          persist();
          closeOverlay();
          backStack = [];
          route = { view: 'work', tabId: state.settings.tabs[0].id };
          applyTheme(state.settings.theme);
          render();
          toast('Backup restored');
        });
      };
      reader.readAsText(file);
    },
    reset: function () {
      confirmSheet(loadSyncConfig()
        ? 'Erase everything on this phone, and replace the synced backup with that empty copy?'
        : 'Erase all tasks, goals, ideas and logged time on this device?', 'Erase', function () {
        var theme = state.settings.theme;
        state = TodoLogic.defaultState();
        state.settings.theme = theme;
        state.lastRollDay = today();
        persist();
        closeOverlay();
        backStack = [];
        route = { view: 'work', tabId: 'work-1' };
        render();
        toast('Starting fresh');
      });
    },
    'close-sheet': function () { closeOverlay(); },
    'close-confirm': function () {
      var layer = document.querySelector('.confirm-layer');
      if (layer) layer.remove();
      var overlay = document.getElementById('overlay');
      if (!overlay.querySelector('.sheet, .actionsheet')) {
        overlay.innerHTML = '';
        overlay.classList.remove('on', 'out');
        sheetType = null;
      }
    },
    'confirm-ok': function () {
      var fn = confirmSheet.fn;
      actions['close-confirm']();
      if (fn) fn();
    },
    'action-pick': function (el) {
      var item = openAction.items && openAction.items[+el.dataset.i];
      closeOverlay();
      if (item && item.fn) item.fn();
    },
    'pick-kind': function (el) {
      document.querySelectorAll('[data-kind]').forEach(function (b) { b.classList.toggle('on', b === el); });
    },
    'pick-tab': function (el) {
      document.querySelectorAll('[data-tabpick]').forEach(function (b) { b.classList.toggle('on', b === el); });
    },
    'pick-pri': function (el) {
      document.querySelectorAll('[data-pri]').forEach(function (b) { b.classList.toggle('on', b === el); });
    },
    'pick-est': function (el) {
      document.querySelectorAll('[data-est]').forEach(function (b) { b.classList.toggle('on', b === el); });
      var custom = document.getElementById('est-custom');
      var hidden = document.getElementById('estimate');
      if (el.dataset.est === 'custom') {
        custom.hidden = false;
        var num = document.getElementById('est-num');
        if (hidden.value && !num.value) num.value = hidden.value;
        num.focus();
        actions['est-num']();
      } else {
        custom.hidden = true;
        hidden.value = el.dataset.est;
      }
    },
    'est-num': function () {
      var num = document.getElementById('est-num');
      var unit = document.getElementById('est-unit');
      var hidden = document.getElementById('estimate');
      if (!num || !hidden) return;
      var n = Number(num.value);
      if (!n) { hidden.value = ''; return; }
      hidden.value = String(unit && unit.value === 'h' ? Math.round(n * 60) : Math.round(n));
    },
    'g-progress': function (el) {
      var label = document.getElementById('g-progress-label');
      if (label) label.textContent = el.value + '%';
    },
    'toggle-flag': function (el) {
      el.classList.toggle('on');
      el.setAttribute('aria-checked', el.classList.contains('on') ? 'true' : 'false');
    },
    'toggle-cal': function (el) {
      el.classList.toggle('on');
      if (openTaskSheet.current) openTaskSheet.current.calendar = el.classList.contains('on');
      refreshCalBlock();
    },
    'clear-due': function () {
      var due = document.getElementById('due');
      var time = document.getElementById('due-time');
      if (due) due.value = '';
      if (time) time.value = '';
      if (openTaskSheet.current) openTaskSheet.current.calendar = false;
      refreshCalBlock();
    },
    'sub-toggle': function (el) {
      el.classList.toggle('on');
      el.setAttribute('aria-pressed', el.classList.contains('on') ? 'true' : 'false');
    },
    'sub-del': function (el) {
      var row = el.closest('.sub');
      if (row) row.remove();
    },
    'add-sub': function () {
      var host = document.getElementById('subs');
      if (!host) return;
      host.insertAdjacentHTML('beforeend', subRow({ id: uid(), title: '', done: false }));
      var inputs = host.querySelectorAll('input');
      inputs[inputs.length - 1].focus();
    },
    'add-mile': function () {
      var host = document.getElementById('miles');
      if (!host) return;
      host.insertAdjacentHTML('beforeend', mileRow({ id: uid(), title: '', date: '', done: false }));
      var inputs = host.querySelectorAll('input[type="text"], input:not([type])');
      var last = host.querySelectorAll('.sub input');
      if (last.length) last[last.length - 2 < 0 ? 0 : last.length - 2].focus();
    },
    'g-mode': function (el) {
      document.querySelectorAll('[data-mode]').forEach(function (b) { b.classList.toggle('on', b === el); });
      var slider = document.getElementById('g-slider');
      if (slider) slider.hidden = el.dataset.mode === 'milestones';
    },
    'save-task': function () {
      if (!upsertFromForm()) return;
      closeOverlay();
      render();
    },
    'sheet-timer': function () {
      var t = upsertFromForm();
      if (!t) return;
      if (state.timer && state.timer.taskId === t.id) stopTimer();
      else startTimer(t);
      persist();
      refreshTimeBlock();
      render();
    },
    'add-time': function (el) {
      var t = upsertFromForm();
      if (!t) return;
      addLog(t, Number(el.dataset.min), today());
      persist();
      refreshTimeBlock();
      render();
    },
    'add-time-custom': function () {
      var t = upsertFromForm();
      if (!t) return;
      var mins = Number(document.getElementById('add-min').value);
      var day = document.getElementById('add-day').value || today();
      if (!(mins > 0)) { toast('Enter minutes to log'); return; }
      addLog(t, mins, day);
      persist();
      refreshTimeBlock();
      render();
    },
    'del-log': function (el) {
      var id = el.dataset.id;
      state.logs = state.logs.filter(function (l) { return l.id !== id; });
      state.tasks.forEach(function (t) { if (t.completionLogId === id) t.completionLogId = null; });
      persist();
      refreshTimeBlock();
      render();
    },
    'dur-chip': function (el) {
      document.querySelectorAll('[data-dur]').forEach(function (b) { b.classList.toggle('on', b === el); });
      var input = document.getElementById('dur-num');
      if (input) input.value = el.dataset.dur;
    },
    'dur-num': function () {
      var input = document.getElementById('dur-num');
      if (!input) return;
      var n = Math.round(Number(input.value));
      document.querySelectorAll('[data-dur]').forEach(function (b) { b.classList.toggle('on', Number(b.dataset.dur) === n); });
    },
    'save-duration': function () {
      var id = askDuration.taskId;
      if (!id) return;
      var input = document.getElementById('dur-num');
      var mins = input ? Math.round(Number(input.value)) : 0;
      if (!(mins > 0)) { toast('Enter a time, or skip'); return; }
      var t = taskById(id);
      if (!t) return;
      askDuration.taskId = null;
      saveCompletionActual(t, mins);
      persist();
      closeOverlay();
      render();
    },
    'skip-duration': function () {
      askDuration.taskId = null;
      closeOverlay();
    },
    'save-ics': function () {
      var task = calendarTask();
      if (!task || !task.due) { toast('Add a date first'); return; }
      downloadICS(task);
    },
    'open-google': function () {
      var task = calendarTask();
      var url = task && TodoLogic.googleCalUrl(task);
      if (!url) { toast('Add a date first'); return; }
      window.open(url, '_blank', 'noopener');
    },
    'delete-task': function () {
      var current = openTaskSheet.current;
      if (!current || !current.id) { closeOverlay(); return; }
      confirmSheet('Delete this task? Time already logged stays in Stats.', 'Delete', function () {
        var removed = removeTask(current.id);
        persist();
        closeOverlay();
        render();
        if (removed) toast('Task deleted', 'Undo', function () {
          state.tasks.splice(Math.min(removed.index, state.tasks.length), 0, removed.task);
          persist();
          render();
        });
      });
    },
    'restore-task': function () {
      var t = upsertFromForm();
      if (!t) return;
      restoreTask(t);
      persist();
      closeOverlay();
      render();
    },
    'save-goal': function () {
      var snap = goalFromForm();
      if (!snap || !snap.title) { shakeTitle(); return; }
      var g = openGoalSheet.current && openGoalSheet.current.id ? goalById(openGoalSheet.current.id) : null;
      if (!g) {
        g = {
          id: uid(), color: openGoalSheet.current.color, order: nextOrder(state.goals),
          createdAt: new Date().toISOString()
        };
        state.goals.push(g);
      }
      g.title = snap.title;
      g.notes = snap.notes;
      g.targetDate = snap.targetDate;
      g.progressMode = snap.progressMode;
      g.progress = snap.progress;
      g.milestones = snap.milestones;
      persist();
      closeOverlay();
      render();
    },
    'delete-goal': function () {
      var current = openGoalSheet.current;
      if (!current || !current.id) { closeOverlay(); return; }
      confirmSheet('Delete this goal?', 'Delete', function () {
        state.goals = state.goals.filter(function (g) { return g.id !== current.id; });
        persist();
        closeOverlay();
        render();
      });
    },
    'save-idea': function () {
      var title = document.getElementById('idea-title');
      if (!title || !title.value.trim()) { shakeTitle(); return; }
      var item = openIdeaSheet.current && openIdeaSheet.current.id ? ideaById(openIdeaSheet.current.id) : null;
      var sectionId = document.getElementById('idea-section').value;
      if (!item) {
        item = {
          id: uid(), sent: [], createdAt: new Date().toISOString(),
          order: nextOrder(state.ideas.filter(function (i) { return i.sectionId === sectionId; }))
        };
        state.ideas.push(item);
      }
      item.title = title.value.trim();
      item.notes = document.getElementById('idea-notes').value.trim();
      item.sectionId = sectionId;
      persist();
      closeOverlay();
      render();
    },
    'delete-idea': function () {
      var current = openIdeaSheet.current;
      if (!current || !current.id) { closeOverlay(); return; }
      state.ideas = state.ideas.filter(function (i) { return i.id !== current.id; });
      persist();
      closeOverlay();
      render();
      toast('Idea deleted');
    }
  };

  function applyReorder(kind, ids) {
    var list = kind === 'tasks' ? state.tasks : kind === 'goals' ? state.goals : kind === 'sections' ? state.sections : state.ideas;
    ids.forEach(function (id, index) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) list[i].order = index;
    });
    persist();
    render();
  }
  function startReorder(e) {
    var handle = e.target.closest('.handle');
    if (!handle) return false;
    var item = handle.closest('.reorder');
    var container = item && item.parentElement;
    if (!item || !container || !container.classList.contains('reorder-list')) return false;
    e.preventDefault();
    e.stopPropagation();
    swipe = null;
    item.classList.add('dragging');
    try { handle.setPointerCapture(e.pointerId); } catch (err) {}
    var pointerId = e.pointerId;
    function move(ev) {
      if (ev.pointerId !== pointerId) return;
      ev.preventDefault();
      var y = ev.clientY;
      item.style.transform = '';
      var siblings = [].filter.call(container.children, function (n) { return n !== item && n.classList.contains('reorder'); });
      var before = null;
      for (var i = 0; i < siblings.length; i++) {
        var r = siblings[i].getBoundingClientRect();
        if (y < r.top + r.height / 2) { before = siblings[i]; break; }
      }
      if (before) { if (item.nextElementSibling !== before) container.insertBefore(item, before); }
      else if (container.lastElementChild !== item) container.appendChild(item);
      var rect = item.getBoundingClientRect();
      item.style.transform = 'translateY(' + (y - (rect.top + rect.height / 2)) + 'px)';
    }
    function up(ev) {
      if (ev.pointerId !== pointerId) return;
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      item.style.transform = '';
      item.classList.remove('dragging');
      var ids = [].map.call(container.querySelectorAll(':scope > .reorder'), function (n) { return n.dataset.id; });
      applyReorder(container.dataset.reorder, ids);
    }
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
    return true;
  }
  function onPointerDown(e) {
    if (e.button && e.button !== 0) return;
    if (startReorder(e)) return;
    var task = e.target.closest('.task');
    if (!task || e.target.closest('.handle, .check, .play, a')) return;
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, row: task, lock: null };
  }
  function onPointerMove(e) {
    if (!swipe || e.pointerId !== swipe.id) return;
    var dx = e.clientX - swipe.x;
    var dy = e.clientY - swipe.y;
    if (!swipe.lock) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dy) > Math.abs(dx)) { swipe = null; return; }
      swipe.lock = 'x';
    }
    swipe.dx = Math.max(-128, Math.min(128, dx));
    var inner = swipe.row.querySelector('.task-inner');
    if (inner) {
      inner.style.transition = 'none';
      inner.style.transform = 'translateX(' + swipe.dx + 'px)';
    }
  }
  function onPointerUp(e) {
    if (!swipe || e.pointerId !== swipe.id) return;
    var dx = swipe.dx;
    var id = swipe.row.dataset.id;
    var inner = swipe.row.querySelector('.task-inner');
    var locked = swipe.lock === 'x';
    swipe = null;
    if (locked && Math.abs(dx) > 12) {
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 0);
    }
    if (dx > 86) {
      var t = taskById(id);
      if (!t) return;
      if (t.completed || t.dropped) {
        restoreTask(t);
        persist();
        render();
      } else completeTask(t);
      return;
    }
    if (dx < -86) {
      var removed = removeTask(id);
      if (removed) {
        persist();
        render();
        toast('Deleted “' + removed.task.title + '”', 'Undo', function () {
          state.tasks.splice(Math.min(removed.index, state.tasks.length), 0, removed.task);
          persist();
          render();
        });
      }
      return;
    }
    if (inner) { inner.style.transition = ''; inner.style.transform = ''; }
  }

  function tick() {
    var tday = today();
    if (state.lastRollDay !== tday) {
      state = TodoLogic.applyRollover(state, tday);
      persist();
      render();
      return;
    }
    if (!state.timer) return;
    var clock = TodoLogic.fmtClock((Date.now() - state.timer.startedAt) / 1000);
    document.querySelectorAll('[data-timer]').forEach(function (el) { el.textContent = clock; });
    var total = document.getElementById('logged-total');
    if (total && route.view === 'work') {
      var info = TodoLogic.stats(state, state.settings.period || 'week', tday, Date.now());
      var row = null;
      info.byTab.forEach(function (x) { if (x.tabId === route.tabId) row = x; });
      if (row) total.textContent = fmtSecs(row.seconds);
    }
  }

  var SYNC_LS = 'the-todo-sync';
  var SYNC_AT = 'the-todo-sync-at';
  var syncError = '';
  var syncing = false;
  var pushTimer = 0;

  function loadSyncConfig() {
    try {
      var raw = localStorage.getItem(SYNC_LS);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.url || !parsed.key) return null;
      if (!TodoLogic.parseSyncLink(parsed.url + '#' + parsed.key)) return null;
      return { url: parsed.url, key: parsed.key };
    } catch (e) { return null; }
  }
  function saveSyncConfig(cfg) {
    try { localStorage.setItem(SYNC_LS, JSON.stringify({ url: cfg.url, key: cfg.key })); }
    catch (e) {}
  }
  function clearSyncConfig() {
    try { localStorage.removeItem(SYNC_LS); } catch (e) {}
    clearTimeout(pushTimer);
  }
  function syncStamp() {
    try { return localStorage.getItem(SYNC_AT) || ''; } catch (e) { return ''; }
  }
  function saveSyncStamp() {
    try { localStorage.setItem(SYNC_AT, new Date().toISOString()); } catch (e) {}
  }
  function syncStatusText() {
    var cfg = loadSyncConfig();
    if (!cfg) return 'Off. The app stays on this phone only.';
    if (syncError) return 'On, but the last sync failed: ' + syncError;
    var at = syncStamp();
    if (!at) return 'On. Waiting for the first sync.';
    var when = '';
    try {
      when = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
      }).format(new Date(at));
    } catch (e) { when = at; }
    return 'On. Last synced ' + when + ' (London).';
  }
  function paintSyncStatus(override) {
    var el = document.getElementById('sync-status');
    if (el) el.textContent = override || syncStatusText();
  }
  function consumeSyncHash() {
    var hash = location.hash ? location.hash.slice(1) : '';
    if (!hash) return;
    var parsed = TodoLogic.parseSyncLink(hash);
    if (!parsed) return;
    saveSyncConfig(parsed);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }
  function safeSyncError(message) {
    var text = String(message || 'Sync failed');
    var cfg = loadSyncConfig();
    if (!text || (cfg && cfg.key && text.indexOf(cfg.key) >= 0) || /https?:\/\//i.test(text)) return 'Sync failed';
    return text.slice(0, 180);
  }
  function parseSyncResponse(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { data = null; }
    if (!data || data.ok !== true) {
      throw new Error(safeSyncError(data && data.error ? data.error : 'Sync was rejected'));
    }
    return data;
  }
  function gasGet(cfg, params) {
    var url = new URL(cfg.url);
    url.searchParams.set('key', cfg.key);
    Object.keys(params || {}).forEach(function (name) { url.searchParams.set(name, params[name]); });
    return fetch(url.toString(), { method: 'GET', redirect: 'follow', cache: 'no-store' }).then(function (res) {
      return res.text().then(function (body) {
        var parsed = parseSyncResponse(body);
        parsed._finalUrl = res.url || '';
        return parsed;
      });
    });
  }
  function gasPost(cfg, payload) {
    var text = JSON.stringify(Object.assign({ key: cfg.key }, payload));
    return fetch(cfg.url, {
      method: 'POST',
      redirect: 'follow',
      cache: 'no-store',
      body: text,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    }).then(function (res) {
      return res.text().then(function (body) {
        var parsed = null;
        try { parsed = JSON.parse(body); } catch (e) { parsed = null; }
        if (parsed && parsed.ok === true) return parsed;
        var empty = !parsed || parsed.error === 'empty body';
        var next = res.url && res.url.indexOf('script.googleusercontent.com') >= 0 ? res.url : '';
        if (!empty || !next) return parseSyncResponse(body);
        return fetch(next, {
          method: 'POST',
          cache: 'no-store',
          body: text,
          headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        }).then(function (res2) { return res2.text(); }).then(parseSyncResponse);
      });
    });
  }
  function schedulePush() {
    if (!loadSyncConfig()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      if (syncing) { schedulePush(); return; }
      pushState().then(function () {
        syncError = '';
        saveSyncStamp();
        paintSyncStatus();
      }).catch(function (err) {
        syncError = safeSyncError(err && err.message);
        paintSyncStatus();
      });
    }, 4000);
  }
  function flushPush() {
    if (!loadSyncConfig() || syncing) return;
    clearTimeout(pushTimer);
    pushState().catch(function (err) {
      syncError = safeSyncError(err && err.message);
      paintSyncStatus();
    });
  }
  function pushState(cfg) {
    cfg = cfg || loadSyncConfig();
    if (!cfg) return Promise.resolve();
    clearTimeout(pushTimer);
    return gasPost(cfg, { action: 'push', state: state });
  }
  function syncNow(manual) {
    var cfg = loadSyncConfig();
    if (!cfg) {
      if (manual) toast('Add a sync link first');
      return Promise.resolve();
    }
    if (syncing) return Promise.resolve();
    syncing = true;
    paintSyncStatus('Syncing…');
    return gasGet(cfg, { action: 'pull' }).then(function (remote) {
      var changed = false;
      var restored = false;
      if (TodoLogic.isPristine(state) && remote.snapshot && typeof remote.snapshot === 'object') {
        state = migrate(remote.snapshot);
        state = TodoLogic.applyRollover(state, today());
        if (state.timer && !taskById(state.timer.taskId)) state.timer = null;
        changed = true;
        restored = true;
      }
      var merged = TodoLogic.mergeRemoteAdds(state, remote.adds || [], today());
      state = merged.state;
      if (merged.added) changed = true;
      if (changed) {
        TodoStore.save(state);
        render();
        if (merged.added) toast(merged.added === 1 ? '1 task added' : merged.added + ' tasks added');
        else if (restored && manual) toast('Restored from the synced backup');
      }
      return pushState(cfg);
    }).then(function () {
      syncError = '';
      saveSyncStamp();
      paintSyncStatus();
    }).catch(function (err) {
      syncError = safeSyncError(err && err.message);
      paintSyncStatus();
      if (manual) toast(syncError);
    }).then(function () { syncing = false; });
  }

  function bind() {
    var screen = document.getElementById('screen');
    screen.addEventListener('scroll', function () { screen.classList.toggle('compact', screen.scrollTop > 36); }, { passive: true });
    screen.addEventListener('pointerdown', onPointerDown);
    screen.addEventListener('pointermove', onPointerMove);
    screen.addEventListener('pointerup', onPointerUp);
    screen.addEventListener('pointercancel', onPointerUp);
    screen.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2 && e.target.closest('.tl-scroll')) {
        pinch = {
          dist: Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY),
          base: state.settings.timelinePx || 28
        };
      }
    }, { passive: true });
    screen.addEventListener('touchmove', function (e) {
      if (!pinch || e.touches.length !== 2 || !e.target.closest('.tl-scroll')) return;
      e.preventDefault();
      var dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      var canvas = document.querySelector('.tl-canvas');
      if (canvas && pinch.dist) canvas.style.transformOrigin = 'left center';
      if (canvas && pinch.dist) canvas.style.transform = 'scaleX(' + (dist / pinch.dist) + ')';
      pinch.last = dist;
    }, { passive: false });
    screen.addEventListener('touchend', function () {
      if (!pinch || !pinch.last) { pinch = null; return; }
      state.settings.timelinePx = TodoLogic.clamp(pinch.base * (pinch.last / pinch.dist), 8, 96);
      pinch = null;
      persist();
      render();
    });
    screen.addEventListener('wheel', function (e) {
      if (!e.target.closest('.tl-scroll')) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      var factor = e.deltaY < 0 ? 1.08 : 0.92;
      state.settings.timelinePx = TodoLogic.clamp((state.settings.timelinePx || 28) * factor, 8, 96);
      persist();
      render();
    }, { passive: false });
    document.body.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el || !actions[el.dataset.act]) return;
      actions[el.dataset.act](el, e);
    });
    document.addEventListener('click', function (e) {
      if (!suppressClick) return;
      suppressClick = false;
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
    document.body.addEventListener('input', function (e) {
      var key = e.target.dataset && e.target.dataset.live;
      if (key && actions[key]) actions[key](e.target, e);
    });
    document.body.addEventListener('change', function (e) {
      if (e.target.id === 'due' || e.target.id === 'due-time') refreshCalBlock();
      var key = e.target.dataset && e.target.dataset.live;
      if (key && actions[key]) actions[key](e.target, e);
      if (e.target.id === 'import-file') actions['import-file'](e.target);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeOverlay();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) flushPush();
      else { tick(); syncNow(false); }
    });
  }

  function boot() {
    bind();
    TodoStore.load().then(function (raw) {
      state = migrate(raw);
      state = TodoLogic.applyRollover(state, today());
      if (state.timer && !taskById(state.timer.taskId)) state.timer = null;
      if (!tabById(state.settings.lastTab)) state.settings.lastTab = state.settings.tabs[0].id;
      route = { view: 'work', tabId: state.settings.lastTab };
      applyTheme(state.settings.theme);
      consumeSyncHash();
      persist();
      render();
      setInterval(tick, 1000);
      setInterval(function () { if (!document.hidden) syncNow(false); }, 45000);
      syncNow(false);
    }).catch(function (err) {
      state = TodoLogic.applyRollover(TodoLogic.defaultState(), today());
      render();
      toast('Could not open saved data');
      console.error(err);
    });
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
    window.__THE_TODO__ = {
      getState: function () { return state; },
      logic: TodoLogic,
      replaceState: function (next) {
        state = migrate(next);
        state = TodoLogic.applyRollover(state, today());
        applyTheme(state.settings.theme);
        persist();
        render();
      },
      today: today
    };
  }

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onScheme = function () { if (state.settings.theme === 'system') applyTheme('system'); };
    if (mq.addEventListener) mq.addEventListener('change', onScheme);
    else if (mq.addListener) mq.addListener(onScheme);
  }

  boot();
})();
