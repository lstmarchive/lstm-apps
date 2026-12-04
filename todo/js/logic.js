/* Pure date, stats, calendar-file and chart helpers for The To Do.
   No DOM and no storage. Days are civil dates in Europe/London. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TodoLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TZ = 'Europe/London';
  var WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var PALETTE = ['#007AFF', '#FF9500', '#AF52DE', '#34C759', '#FF2D55', '#5AC8FA', '#FFCC00', '#FF3B30', '#5856D6', '#64D2FF'];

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

  function weekdayName(index) { return WEEKDAYS[index] || ''; }

  function addDays(ymd, n) {
    var p = ymd.split('-');
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
  }

  function daysBetween(a, b) {
    var pa = a.split('-'), pb = b.split('-');
    var ta = Date.UTC(+pa[0], +pa[1] - 1, +pa[2]);
    var tb = Date.UTC(+pb[0], +pb[1] - 1, +pb[2]);
    return Math.round((tb - ta) / 86400000);
  }

  function weekStart(ymd) { return addDays(ymd, -londonWeekday(ymd)); }

  function monthStart(ymd) { return ymd.slice(0, 8) + '01'; }

  function monthEnd(ymd) {
    var p = ymd.split('-');
    var dt = new Date(Date.UTC(+p[0], +p[1], 0));
    return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
  }

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  function inPeriod(ymd, period, today) {
    if (!ymd) return false;
    if (period === 'all') return ymd <= today;
    if (period === 'today') return ymd === today;
    if (period === 'week') {
      var s = weekStart(today);
      return ymd >= s && ymd <= addDays(s, 6) && ymd <= today;
    }
    if (period === 'month') return ymd.slice(0, 7) === today.slice(0, 7) && ymd <= today;
    return false;
  }

  function periodRange(period, today, earliest) {
    if (period === 'today') return { start: today, end: today };
    if (period === 'week') {
      var s = weekStart(today);
      return { start: s, end: addDays(s, 6) };
    }
    if (period === 'month') return { start: monthStart(today), end: monthEnd(today) };
    return { start: earliest || today, end: today };
  }

  function zonedWallToUtc(ymd, hm, timeZone) {
    timeZone = timeZone || TZ;
    var p = ymd.split('-');
    var t = (hm || '00:00').split(':');
    var y = +p[0], mo = +p[1], d = +p[2], h = +t[0], mi = +t[1] || 0;
    var utcGuess = Date.UTC(y, mo - 1, d, h, mi, 0);
    var fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone,
      hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
    function asUTC(ms) {
      var map = {};
      fmt.formatToParts(new Date(ms)).forEach(function (part) { map[part.type] = part.value; });
      var hour = +map.hour;
      if (hour === 24) hour = 0;
      return Date.UTC(+map.year, +map.month - 1, +map.day, hour, +map.minute, +map.second);
    }
    var offset = asUTC(utcGuess) - utcGuess;
    var result = utcGuess - offset;
    var offset2 = asUTC(result) - result;
    if (offset2 !== offset) result = utcGuess - offset2;
    return new Date(result);
  }

  function uid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function defaultState() {
    return {
      version: 1,
      settings: {
        theme: 'system',
        rollover: true,
        period: 'week',
        pieMode: 'tabs',
        pieTab: 'work-1',
        ideaKind: 'daily',
        timelinePx: 28,
        lastTab: 'work-1',
        tabs: [
          { id: 'work-1', name: 'Oak Garms', color: '#FF9500', longerOpen: true },
          { id: 'work-2', name: 'AI Skills', color: '#007AFF', longerOpen: true },
          { id: 'work-3', name: 'Personal Brand', color: '#AF52DE', longerOpen: true }
        ]
      },
      tasks: [],
      logs: [],
      timer: null,
      goals: [],
      sections: [{ id: 'sec-ideas', name: 'Ideas', collapsed: false, order: 0 }],
      ideas: [],
      lastRollDay: null
    };
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function applyRollover(state, today) {
    var next = clone(state);
    var rollover = next.settings.rollover !== false;
    (next.tasks || []).forEach(function (t) {
      if (t.kind !== 'daily' || t.completed || t.dropped) return;
      if (!t.listDay || t.listDay >= today) return;
      if (rollover) {
        t.listDay = today;
        t.rolledOver = true;
      } else {
        t.dropped = true;
        t.droppedAt = today;
      }
    });
    next.lastRollDay = today;
    return next;
  }

  function fmtMin(mins) {
    if (!mins || mins < 0.5) return '0m';
    mins = Math.round(mins);
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    if (h && m) return h + 'h ' + m + 'm';
    if (h) return h + 'h';
    return m + 'm';
  }

  function fmtClock(seconds) {
    seconds = Math.max(0, Math.floor(seconds));
    var h = Math.floor(seconds / 3600);
    var m = Math.floor((seconds % 3600) / 60);
    var s = seconds % 60;
    if (h) return h + ':' + pad(m) + ':' + pad(s);
    return m + ':' + pad(s);
  }

  function fmtTimeHM(hm) {
    if (!hm) return '';
    var p = hm.split(':');
    var h = +p[0], m = +p[1] || 0;
    var ap = h >= 12 ? 'pm' : 'am';
    var hr = h % 12 || 12;
    return hr + ':' + pad(m) + ' ' + ap;
  }

  function fmtDue(ymd, today) {
    if (!ymd) return '';
    if (today && ymd === today) return 'Today';
    if (today && ymd === addDays(today, 1)) return 'Tomorrow';
    if (today && ymd === addDays(today, -1)) return 'Yesterday';
    var p = ymd.split('-');
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    var sameYear = today && today.slice(0, 4) === ymd.slice(0, 4);
    var s = dt.toLocaleDateString('en-GB', {
      weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
      year: sameYear ? undefined : 'numeric'
    });
    return s;
  }

  function icsEscape(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/\r\n|\n|\r/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  }

  function fold(line) {
    var out = [];
    var s = line;
    while (s.length > 60) {
      out.push(s.slice(0, 60));
      s = ' ' + s.slice(60);
    }
    out.push(s);
    return out.join('\r\n');
  }

  function formatUTC(date) {
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }

  function buildICS(task, now) {
    if (!task || !task.due) return '';
    var stamp = formatUTC(now ? new Date(now) : new Date());
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//The To Do//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:' + (task.id || 'task') + '@the-todo',
      'DTSTAMP:' + stamp
    ];
    if (task.dueTime) {
      var start = zonedWallToUtc(task.due, task.dueTime, TZ);
      var end = new Date(start.getTime() + 60 * 60 * 1000);
      lines.push('DTSTART:' + formatUTC(start));
      lines.push('DTEND:' + formatUTC(end));
    } else {
      lines.push('DTSTART;VALUE=DATE:' + task.due.replace(/-/g, ''));
      lines.push('DTEND;VALUE=DATE:' + addDays(task.due, 1).replace(/-/g, ''));
    }
    lines.push('SUMMARY:' + icsEscape(task.title || 'Task'));
    var desc = [task.notes, task.url].filter(Boolean).join('\n');
    if (desc) lines.push('DESCRIPTION:' + icsEscape(desc));
    if (task.url && /^https?:\/\//i.test(task.url)) lines.push('URL:' + task.url);
    lines.push('END:VEVENT', 'END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  function googleCalUrl(task) {
    if (!task || !task.due) return '';
    var text = encodeURIComponent(task.title || 'Task');
    var details = encodeURIComponent(String(task.notes || '').slice(0, 1500));
    var dates;
    if (task.dueTime) {
      var start = zonedWallToUtc(task.due, task.dueTime, TZ);
      var end = new Date(start.getTime() + 60 * 60 * 1000);
      dates = formatUTC(start) + '/' + formatUTC(end);
    } else {
      dates = task.due.replace(/-/g, '') + '/' + addDays(task.due, 1).replace(/-/g, '');
    }
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + text + '&dates=' + dates + '&details=' + details;
  }

  function splitInterval(startMs, endMs) {
    var out = [];
    var cursor = startMs;
    var guard = 0;
    if (!(endMs > startMs)) return out;
    while (cursor < endMs && guard++ < 10000) {
      var day = londonYMD(new Date(cursor));
      var boundary = zonedWallToUtc(addDays(day, 1), '00:00', TZ).getTime();
      if (!(boundary > cursor)) boundary = cursor + 3600000;
      var sliceEnd = Math.min(endMs, boundary);
      var seconds = (sliceEnd - cursor) / 1000;
      if (seconds > 0) {
        out.push({
          londonDay: day,
          startedAt: new Date(cursor).toISOString(),
          endedAt: new Date(sliceEnd).toISOString(),
          seconds: seconds
        });
      }
      if (sliceEnd <= cursor) break;
      cursor = sliceEnd;
    }
    return out;
  }

  function tabName(state, id) {
    var tabs = (state.settings && state.settings.tabs) || [];
    for (var i = 0; i < tabs.length; i++) if (tabs[i].id === id) return tabs[i].name || 'List';
    return 'List';
  }

  function tabColor(state, id) {
    var tabs = (state.settings && state.settings.tabs) || [];
    for (var i = 0; i < tabs.length; i++) if (tabs[i].id === id) return tabs[i].color || '#007AFF';
    return '#007AFF';
  }

  function effectiveLogs(state, nowMs) {
    var logs = (state.logs || []).map(function (l) { return l; });
    var timer = state.timer;
    if (timer && timer.startedAt && nowMs && nowMs > timer.startedAt) {
      var task = null;
      (state.tasks || []).some(function (t) { if (t.id === timer.taskId) { task = t; return true; } });
      splitInterval(timer.startedAt, nowMs).forEach(function (part) {
        logs.push({
          id: 'live',
          taskId: timer.taskId,
          tabId: timer.tabId || (task && task.tabId),
          taskTitle: (task && task.title) || timer.taskTitle || 'Timer',
          londonDay: part.londonDay,
          seconds: part.seconds,
          source: 'timer'
        });
      });
    }
    return logs;
  }

  function goalProgress(goal) {
    if (!goal) return 0;
    if (goal.progressMode === 'milestones' && goal.milestones && goal.milestones.length) {
      var done = goal.milestones.filter(function (m) { return m.done; }).length;
      return Math.round(100 * done / goal.milestones.length);
    }
    var n = Number(goal.progress);
    if (!isFinite(n)) n = 0;
    return clamp(Math.round(n), 0, 100);
  }

  function stats(state, period, today, nowMs) {
    var logs = effectiveLogs(state, nowMs == null ? Date.now() : nowMs).filter(function (l) {
      return l.seconds > 0 && inPeriod(l.londonDay, period, today);
    });
    var total = 0;
    logs.forEach(function (l) { total += l.seconds; });

    var daysWithLogs = {};
    (state.logs || []).forEach(function (l) {
      if (l.seconds > 0 && l.londonDay) daysWithLogs[l.londonDay] = true;
    });
    var earliest = null;
    Object.keys(daysWithLogs).sort().forEach(function (d) { if (!earliest || d < earliest) earliest = d; });
    (state.tasks || []).forEach(function (t) {
      if (t.completed && t.completedAt) {
        var d = londonYMD(t.completedAt);
        if (!earliest || d < earliest) earliest = d;
      }
    });

    var range = periodRange(period, today, earliest);
    var start = range.start;
    var end = range.end;
    if (start > today) start = today;
    var chartEnd = end > today && period !== 'week' && period !== 'month' ? today : end;
    if (period === 'week' || period === 'month') chartEnd = end;

    var byDay = {};
    logs.forEach(function (l) { byDay[l.londonDay] = (byDay[l.londonDay] || 0) + l.seconds; });

    var completionsByDay = {};
    var completions = 0;
    (state.tasks || []).forEach(function (t) {
      if (!t.completed || !t.completedAt) return;
      var d = londonYMD(t.completedAt);
      if (!inPeriod(d, period, today)) return;
      completions++;
      completionsByDay[d] = (completionsByDay[d] || 0) + 1;
    });

    var span = daysBetween(start, today) + 1;
    if (span < 1) span = 1;
    var elapsedEnd = today < end ? today : end;
    var elapsed = daysBetween(start, elapsedEnd) + 1;
    if (elapsed < 1) elapsed = 1;

    var dayBuckets = [];
    var dayMode = 'day';
    var chartSpan = daysBetween(start, chartEnd);
    if (period === 'all' && chartSpan > 42) {
      dayMode = 'week';
      var cursor = weekStart(start);
      var guard = 0;
      while (cursor <= chartEnd && guard++ < 520) {
        var wEnd = addDays(cursor, 6);
        var sec = 0;
        var comp = 0;
        for (var d = cursor; d <= wEnd && d <= today; d = addDays(d, 1)) {
          sec += byDay[d] || 0;
          comp += completionsByDay[d] || 0;
        }
        dayBuckets.push({
          day: cursor,
          label: cursor.slice(8) + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+cursor.slice(5, 7) - 1],
          seconds: sec,
          completions: comp
        });
        cursor = addDays(cursor, 7);
      }
    } else {
      var guard2 = 0;
      for (var day = start; day <= chartEnd && guard2++ < 400; day = addDays(day, 1)) {
        var label = period === 'week' ? WEEKDAYS[londonWeekday(day)] : String(+day.slice(8));
        dayBuckets.push({
          day: day,
          label: label,
          seconds: byDay[day] || 0,
          completions: completionsByDay[day] || 0,
          future: day > today
        });
      }
    }

    var wdSum = [0, 0, 0, 0, 0, 0, 0];
    var wdCount = [0, 0, 0, 0, 0, 0, 0];
    var guard3 = 0;
    for (var wd = start; wd <= elapsedEnd && guard3++ < 4000; wd = addDays(wd, 1)) {
      var i = londonWeekday(wd);
      wdCount[i]++;
      wdSum[i] += byDay[wd] || 0;
    }
    var weekday = WEEKDAYS.map(function (label, idx) {
      return { label: label, seconds: wdCount[idx] ? wdSum[idx] / wdCount[idx] : 0 };
    });

    var byTabMap = {};
    logs.forEach(function (l) {
      if (!l.tabId) return;
      byTabMap[l.tabId] = (byTabMap[l.tabId] || 0) + l.seconds;
    });
    var byTab = ((state.settings && state.settings.tabs) || []).map(function (t) {
      return { tabId: t.id, name: t.name, color: t.color, seconds: byTabMap[t.id] || 0 };
    });
    var busiest = null;
    byTab.forEach(function (t) {
      if (t.seconds > 0 && (!busiest || t.seconds > busiest.seconds)) busiest = t;
    });

    var estSeconds = 0;
    var actSeconds = 0;
    var estCount = 0;
    (state.tasks || []).forEach(function (task) {
      if (!task.estimateMin) return;
      var sec = 0;
      logs.forEach(function (l) { if (l.taskId === task.id) sec += l.seconds; });
      if (sec <= 0) return;
      estCount++;
      estSeconds += task.estimateMin * 60;
      actSeconds += sec;
    });

    var worked = {};
    logs.forEach(function (l) { if (l.seconds > 0) worked[l.londonDay] = true; });
    (state.tasks || []).forEach(function (t) {
      if (t.completed && t.completedAt) worked[londonYMD(t.completedAt)] = true;
    });
    var streak = 0;
    var cursorDay = worked[today] ? today : addDays(today, -1);
    while (worked[cursorDay] && streak < 5000) {
      streak++;
      cursorDay = addDays(cursorDay, -1);
    }

    var weeks = daysBetween(weekStart(start), weekStart(elapsedEnd)) / 7 + 1;
    if (weeks < 1) weeks = 1;

    return {
      totalSeconds: total,
      avgPerDaySeconds: total / elapsed,
      avgPerWeekSeconds: total / weeks,
      elapsedDays: elapsed,
      streak: streak,
      busiest: busiest,
      dayBuckets: dayBuckets,
      dayMode: dayMode,
      weekday: weekday,
      completions: completions,
      byTab: byTab,
      estimate: estCount ? { estSeconds: estSeconds, actSeconds: actSeconds, count: estCount, ratio: actSeconds / estSeconds } : null,
      periodLabel: period === 'today' ? 'Today' : period === 'week' ? 'This week' : period === 'month' ? 'This month' : 'All time'
    };
  }

  function pieSlices(state, period, today, mode, tabId, nowMs) {
    var info = stats(state, period, today, nowMs);
    if (mode === 'tasks') {
      var logs = effectiveLogs(state, nowMs == null ? Date.now() : nowMs).filter(function (l) {
        return l.seconds > 0 && inPeriod(l.londonDay, period, today) && (!tabId || l.tabId === tabId);
      });
      var map = {};
      logs.forEach(function (l) {
        var key = l.taskId || l.taskTitle || 'task';
        if (!map[key]) {
          var title = l.taskTitle || 'Task';
          (state.tasks || []).some(function (t) {
            if (t.id === l.taskId) { title = t.title; return true; }
          });
          map[key] = { id: key, label: title, value: 0 };
        }
        map[key].value += l.seconds;
      });
      return Object.keys(map).map(function (k, i) {
        var row = map[k];
        row.color = PALETTE[i % PALETTE.length];
        return row;
      }).filter(function (s) { return s.value > 0; }).sort(function (a, b) { return b.value - a.value; });
    }
    return info.byTab.filter(function (t) { return t.seconds > 0; }).map(function (t) {
      return { id: t.tabId, label: t.name, value: t.seconds, color: t.color };
    });
  }

  function completionPrefill(timerSeconds, estimateMin) {
    if (timerSeconds >= 1) {
      return { minutes: Math.max(1, Math.round(timerSeconds / 60)), source: 'timer' };
    }
    if (estimateMin && Number(estimateMin) > 0) {
      return { minutes: Math.max(1, Math.round(Number(estimateMin))), source: 'estimate' };
    }
    return { minutes: null, source: 'none' };
  }

  function parseSyncLink(input) {
    if (input == null) return null;
    var raw = String(input).trim();
    if (!raw) return null;
    raw = unwrapSyncText(raw);
    if (!raw) return null;
    var url = raw;
    var key = '';
    var hashAt = raw.indexOf('#');
    if (hashAt >= 0) {
      url = raw.slice(0, hashAt);
      var frag = raw.slice(hashAt + 1);
      if (frag.indexOf('key=') === 0) key = safeDecode(frag.slice(4));
      else key = frag;
    }
    var qAt = url.indexOf('?');
    if (qAt >= 0) {
      var qs = url.slice(qAt + 1);
      url = url.slice(0, qAt);
      qs.split('&').forEach(function (part) {
        var eq = part.indexOf('=');
        if (eq < 0) return;
        var name = safeDecode(part.slice(0, eq));
        if (name === 'key' && !key) key = safeDecode(part.slice(eq + 1));
      });
    }
    url = url.replace(/\/+$/, '');
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) return null;
    key = String(key || '').trim();
    if (!/^[A-Za-z0-9_-]{8,200}$/.test(key)) return null;
    return { url: url, key: key };
  }

  function unwrapSyncText(raw) {
    var text = String(raw || '').trim();
    if (text.indexOf('sync=') === 0) text = text.slice(5).trim();
    var decoded = safeDecode(text);
    if (decoded && decoded !== text && /^https:\/\//i.test(decoded)) text = decoded.trim();
    var pipe = text.split('|');
    if (pipe.length === 2 && /^https:\/\//i.test(pipe[0].trim())) return pipe[0].trim() + '#' + pipe[1].trim();
    var lines = text.split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    if (lines.length >= 2 && /^https:\/\//i.test(lines[0]) && lines[1].indexOf('http') !== 0) {
      var keyLine = lines[1].indexOf('=') >= 0 ? lines[1].split('=').slice(1).join('=').trim() : lines[1];
      return lines[0] + '#' + keyLine;
    }
    return text;
  }

  function safeDecode(s) {
    try { return decodeURIComponent(String(s || '').replace(/\+/g, ' ')); }
    catch (e) { return String(s || ''); }
  }

  function listKind(value) {
    var s = String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (s === 'longer' || s === 'long' || s === 'longer task' || s === 'longer tasks') return 'longer';
    if (s === 'today' || s === 'daily' || s === 'day' || s === 'today list') return 'daily';
    return null;
  }

  function resolveTab(state, nameOrId) {
    var tabs = (state && state.settings && state.settings.tabs) || [];
    var raw = String(nameOrId || '').trim();
    if (!raw) return null;
    var q = raw.toLowerCase();
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].id === raw) return tabs[i];
      if (String(tabs[i].name || '').trim().toLowerCase() === q) return tabs[i];
    }
    return null;
  }

  function isPristine(state) {
    if (!state || !state.settings) return false;
    if ((state.tasks || []).length || (state.goals || []).length || (state.ideas || []).length || (state.logs || []).length) return false;
    var fresh = defaultState();
    var sections = state.sections || [];
    if (sections.length !== 1) return false;
    if (sections[0].id !== fresh.sections[0].id || sections[0].name !== fresh.sections[0].name) return false;
    var tabs = state.settings.tabs || [];
    if (tabs.length !== 3) return false;
    for (var i = 0; i < 3; i++) {
      if (!tabs[i] || tabs[i].id !== fresh.settings.tabs[i].id || tabs[i].name !== fresh.settings.tabs[i].name) return false;
    }
    return true;
  }

  function mergeRemoteAdds(state, adds, todayYmd) {
    var next = clone(state || defaultState());
    next.tasks = Array.isArray(next.tasks) ? next.tasks.slice() : [];
    var seen = {};
    var min = 0;
    next.tasks.forEach(function (t) {
      if (t && t.id) seen[t.id] = true;
      if (t && typeof t.order === 'number' && t.order < min) min = t.order;
    });
    var added = 0;
    var skipped = 0;
    var list = (adds || []).filter(function (a) { return a && a.id && String(a.title || '').trim(); });
    list.sort(function (a, b) { return String(a.createdAt || '').localeCompare(String(b.createdAt || '')); });
    list.forEach(function (a) {
      var id = String(a.id);
      if (seen[id]) return;
      var tab = resolveTab(next, a.tab || a.tabName || a.tabId);
      var kind = listKind(a.list || a.kind);
      if (!tab || !kind) { skipped++; return; }
      min -= 1;
      seen[id] = true;
      added++;
      next.tasks.push({
        id: id,
        tabId: tab.id,
        kind: kind,
        title: String(a.title).trim().slice(0, 300),
        notes: String(a.notes || '').slice(0, 5000),
        listDay: kind === 'daily' ? todayYmd : null,
        due: null,
        dueTime: null,
        priority: null,
        url: '',
        subtasks: [],
        flagged: false,
        estimateMin: null,
        calendar: false,
        rolledOver: false,
        completed: false,
        completedAt: null,
        dropped: false,
        droppedAt: null,
        order: min,
        createdAt: a.createdAt || new Date().toISOString(),
        fromIdea: null,
        completionLogId: null
      });
    });
    return { state: next, added: added, skipped: skipped };
  }

  function openEstimateMinutes(state, tabId, today) {
    var n = 0;
    (state.tasks || []).forEach(function (t) {
      if (t.tabId !== tabId || t.completed || t.dropped || !t.estimateMin) return;
      if (t.kind === 'longer' || t.listDay === today) n += Number(t.estimateMin) || 0;
    });
    return n;
  }

  function pieSVG(slices, size) {
    size = size || 168;
    var total = 0;
    slices.forEach(function (s) { total += s.value; });
    if (total <= 0) return '';
    var cx = size / 2, cy = size / 2, r = size / 2 - 1;
    if (slices.length === 1 || slices[0].value >= total - 0.001) {
      return '<svg class="pie" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" role="img"><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + slices[0].color + '"/></svg>';
    }
    var angle = -Math.PI / 2;
    var paths = slices.map(function (sl) {
      var a = (sl.value / total) * Math.PI * 2;
      var x1 = cx + r * Math.cos(angle);
      var y1 = cy + r * Math.sin(angle);
      angle += a;
      var x2 = cx + r * Math.cos(angle);
      var y2 = cy + r * Math.sin(angle);
      var large = a > Math.PI ? 1 : 0;
      return '<path d="M ' + cx + ' ' + cy + ' L ' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x2.toFixed(2) + ' ' + y2.toFixed(2) + ' Z" fill="' + sl.color + '"/>';
    });
    return '<svg class="pie" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" role="img">' + paths.join('') + '</svg>';
  }

  function barsSVG(rows, opts) {
    opts = opts || {};
    var w = opts.width || 320;
    var h = opts.height || 132;
    var color = opts.color || '#007AFF';
    var future = opts.futureColor || 'rgba(120,120,128,0.35)';
    var padB = 22;
    var max = 0;
    rows.forEach(function (r) { if (r.value > max) max = r.value; });
    if (max <= 0) max = 1;
    var n = Math.max(rows.length, 1);
    var gap = n > 20 ? 2 : 4;
    var bw = Math.max(2, (w - gap * (n + 1)) / n);
    var innerH = h - padB - 8;
    var rects = [];
    var labels = [];
    var step = n > 16 ? Math.ceil(n / 8) : 1;
    rows.forEach(function (r, i) {
      var bh = Math.max(r.value > 0 ? 2 : 0, (r.value / max) * innerH);
      var x = gap + i * (bw + gap);
      var y = 8 + innerH - bh;
      var fill = r.future ? future : (r.emphasis ? '#34C759' : color);
      rects.push('<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="2" fill="' + fill + '"/>');
      if (i % step === 0 || i === n - 1) {
        labels.push('<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (h - 6) + '" text-anchor="middle" class="bar-label">' + escapeXML(r.label || '') + '</text>');
      }
    });
    return '<svg class="bars" viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" role="img">' + rects.join('') + labels.join('') + '</svg>';
  }

  function escapeXML(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function monthMatrix(year, month) {
    var first = year + '-' + pad(month) + '-01';
    var lead = londonWeekday(first);
    var days = +monthEnd(first).slice(8);
    var cells = [];
    for (var i = 0; i < lead; i++) cells.push(null);
    for (var d = 1; d <= days; d++) cells.push(year + '-' + pad(month) + '-' + pad(d));
    while (cells.length % 7) cells.push(null);
    return cells;
  }

  return {
    TZ: TZ,
    PALETTE: PALETTE,
    WEEKDAYS: WEEKDAYS,
    pad: pad,
    londonYMD: londonYMD,
    londonLong: londonLong,
    londonWeekday: londonWeekday,
    weekdayName: weekdayName,
    addDays: addDays,
    daysBetween: daysBetween,
    weekStart: weekStart,
    monthStart: monthStart,
    monthEnd: monthEnd,
    clamp: clamp,
    inPeriod: inPeriod,
    periodRange: periodRange,
    zonedWallToUtc: zonedWallToUtc,
    uid: uid,
    defaultState: defaultState,
    clone: clone,
    applyRollover: applyRollover,
    fmtMin: fmtMin,
    fmtClock: fmtClock,
    fmtTimeHM: fmtTimeHM,
    fmtDue: fmtDue,
    buildICS: buildICS,
    googleCalUrl: googleCalUrl,
    splitInterval: splitInterval,
    tabName: tabName,
    tabColor: tabColor,
    effectiveLogs: effectiveLogs,
    goalProgress: goalProgress,
    stats: stats,
    pieSlices: pieSlices,
    completionPrefill: completionPrefill,
    parseSyncLink: parseSyncLink,
    listKind: listKind,
    resolveTab: resolveTab,
    isPristine: isPristine,
    mergeRemoteAdds: mergeRemoteAdds,
    openEstimateMinutes: openEstimateMinutes,
    pieSVG: pieSVG,
    barsSVG: barsSVG,
    monthMatrix: monthMatrix,
    escapeXML: escapeXML
  };
});
