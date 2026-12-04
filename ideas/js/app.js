/* Oak Ideas. The shared list lives on this phone and, once a sync link is
   saved, on the Oak Ideas sheet. The link stays on the phone. */
(function () {
  'use strict';

  var SVG = {
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.4 13.5a7.7 7.7 0 0 0 .1-1.5 7.7 7.7 0 0 0-.1-1.5l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-2.6-1.5L14 2h-4l-.4 2.5a7.4 7.4 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.6a7.7 7.7 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 2.6 1.5L10 22h4l.4-2.5a7.4 7.4 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.6zM12 15.2A3.2 3.2 0 1 1 12 8.8a3.2 3.2 0 0 1 0 6.4z"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.25" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5L8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="flame-outline" d="M12 3c.4 2.6 2.2 4.2 3.2 5.4 1.2 1.4 2.3 2.8 2.3 5.1a5.5 5.5 0 0 1-11 0c0-2 .8-3.4 1.8-4.6.4 1.3 1.2 2.1 2.2 2.1.2-1.6.8-3 1.5-4.2C12.6 5.6 12.4 4.4 12 3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path class="flame-fill" d="M12 3c.4 2.6 2.2 4.2 3.2 5.4 1.2 1.4 2.3 2.8 2.3 5.1a5.5 5.5 0 0 1-11 0c0-2 .8-3.4 1.8-4.6.4 1.3 1.2 2.1 2.2 2.1.2-1.6.8-3 1.5-4.2C12.6 5.6 12.4 4.4 12 3z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14.5 3.5l6 6-2.2 1.1-2.8 5.2-1.6-1.6-4.4 4.4-1.4-1.4 4.4-4.4-1.6-1.6 5.2-2.8 1.4-1.3z"/></svg>'
  };

  var state = IdeasLogic.blankState();
  var route = { name: 'home', category: 'growth', q: '', doneQ: '' };
  var toastTimer = 0;
  var swipe = null;
  var pressTimer = 0;
  var suppressClick = false;
  var renderHold = false;
  var composer = null;
  var openRow = '';
  var syncing = false;
  var syncAgain = false;
  var syncError = '';
  var syncTimer = 0;
  var renderKey = '';

  var SYNC_LS = 'oak-ideas-sync';
  var SYNC_AT = 'oak-ideas-sync-at';
  var SYNC_SINCE = 'oak-ideas-since';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function nowIso() { return new Date().toISOString(); }

  function persist() { return IdeasStore.save(state); }

  function applyTheme(theme) {
    var systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var dark = theme === 'dark' || ((theme === 'system' || !theme) && systemDark);
    if (theme === 'light') dark = false;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? '#000000' : '#F2F2F7');
  }

  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2400);
  }

  function header(opts) {
    var left = opts.back
      ? '<button type="button" class="icon-btn back" data-act="back" aria-label="Back">' + SVG.back + '</button>'
      : '<button type="button" class="icon-btn" data-act="settings" aria-label="Settings">' + SVG.gear + '</button>';
    var right = opts.search
      ? '<button type="button" class="icon-btn" data-act="search" aria-label="Search">' + SVG.search + '</button>'
      : '<span class="top-side"></span>';
    var large = opts.large === false ? '' : '<h1 class="large-title"><span>' + esc(opts.title) + '</span></h1>';
    var sub = opts.sub ? '<p class="subtitle">' + esc(opts.sub) + '</p>' : '';
    return '<header class="topbar">' + left +
      '<div class="inline-title"><span>' + esc(opts.title) + '</span></div>' + right +
      '</header>' + large + sub;
  }

  function rowHTML(idea, mode) {
    var who = state.settings.who;
    var mine = IdeasLogic.voteOn(state.votes, idea.id, who);
    var other = who === 'theo' ? 'luca' : 'theo';
    var theirs = IdeasLogic.voteOn(state.votes, idea.id, other);
    var both = IdeasLogic.bothFired(state.votes, idea.id);
    var flameClass = 'flame' + (mine ? ' on' : '') + (!mine && theirs ? ' them' : '');
    var bits = [];
    if (mode === 'done') {
      bits.push('<span class="tag" style="--c:' + esc(IdeasLogic.categoryColor(idea.category)) + '">' + esc(IdeasLogic.categoryName(idea.category)) + '</span>');
      bits.push('<span>' + esc(IdeasLogic.personName(idea.by)) + '</span>');
      bits.push('<span>' + esc(IdeasLogic.formatWhen(idea.doneAt || idea.updatedAt)) + '</span>');
    } else {
      if (mode === 'search' || mode === 'top') bits.push('<span>' + esc(IdeasLogic.categoryName(idea.category)) + '</span>');
      bits.push('<span>' + esc(IdeasLogic.personName(idea.by)) + '</span>');
      bits.push('<span>' + esc(IdeasLogic.formatWhen(idea.createdAt)) + '</span>');
      if (mode === 'search') bits.push('<span>' + esc(idea.status) + '</span>');
    }
    var note = idea.note && mode !== 'top' ? '<p class="notes">' + esc(idea.note) + '</p>' : '';
    var pinLabel = idea.pinned ? 'Unpin' : 'Pin';
    return '<article class="idea" data-id="' + esc(idea.id) + '">' +
      '<div class="swipe-bg" aria-hidden="true"><span class="swipe-go">Pin</span><span class="swipe-actions">' +
      '<button type="button" data-act="row-status" data-id="' + esc(idea.id) + '">Status</button>' +
      '<button type="button" data-act="row-pin" data-id="' + esc(idea.id) + '">' + pinLabel + '</button>' +
      '<button type="button" data-act="row-delete" data-id="' + esc(idea.id) + '">Delete</button>' +
      '</span></div><div class="idea-inner">' +
      '<button type="button" class="' + flameClass + '" data-act="vote" data-id="' + esc(idea.id) + '" aria-label="Fire" aria-pressed="' + (mine ? 'true' : 'false') + '">' + SVG.flame + '</button>' +
      '<button type="button" class="idea-main" data-act="open" data-id="' + esc(idea.id) + '">' +
      '<span class="idea-title"><span class="name">' + esc(idea.title) + '</span>' +
      (both ? '<i class="badge">Both</i>' : '') +
      (idea.pinned && mode !== 'top' ? '<i class="pinmark" aria-label="Pinned">' + SVG.pin + '</i>' : '') +
      '</span><span class="meta">' + bits.join('') + '</span>' + note +
      '</button></div></article>';
  }

  function homeSub() {
    if (state.outbox && state.outbox.length && loadSyncConfig()) return 'Waiting to sync';
    return 'Oak Garments';
  }

  function viewHome() {
    var top = IdeasLogic.topPins(state.ideas);
    var topHTML = top.length
      ? '<h2 class="section-label">Top 3</h2><div class="inset">' + top.map(function (idea) { return rowHTML(idea, 'top'); }).join('') + '</div>'
      : '';
    var cards = IdeasLogic.CATEGORIES.map(function (cat) {
      var n = IdeasLogic.activeCount(state.ideas, cat.id);
      return '<button type="button" class="cat" data-act="open-cat" data-cat="' + cat.id + '" aria-label="' + esc(cat.name) + ', ' + n + ' open">' +
        '<i style="background:' + cat.color + '"></i><span class="cat-name">' + esc(cat.name) + '</span><strong>' + n + '</strong></button>';
    }).join('');
    var doneN = IdeasLogic.doneList(state.ideas).length;
    return header({ title: 'Oak Ideas', sub: homeSub(), search: true }) +
      '<div class="page">' + topHTML + '<div class="cats">' + cards + '</div>' +
      '<button type="button" class="done-link" data-act="goto-done"><span>Done</span><b>' + doneN + '</b></button></div>';
  }

  function viewCategory() {
    var cat = null;
    IdeasLogic.CATEGORIES.forEach(function (item) { if (item.id === route.category) cat = item; });
    if (!cat) return viewHome();
    var groups = IdeasLogic.groupCategory(state.ideas, cat.id);
    var n = IdeasLogic.activeCount(state.ideas, cat.id);
    var body = groups.length
      ? groups.map(function (group) {
        return '<h2 class="section-label">' + esc(group.status) + '</h2><div class="inset">' +
          group.items.map(function (idea) { return rowHTML(idea, 'list'); }).join('') + '</div>';
      }).join('')
      : '<div class="empty"><strong>Nothing in this list yet</strong>Tap + when an idea shows up.</div>';
    return header({ title: cat.name, sub: n === 1 ? '1 open' : n + ' open', back: true }) +
      '<div class="page">' + body + '</div>';
  }

function resultsHTML() {
  if (route.name === 'done') {
    var done = IdeasLogic.searchDone(state.ideas, route.doneQ);
    if (!done.length) return '<div class="empty"><strong>' + (route.doneQ ? 'Nothing matches' : 'Nothing finished yet') + '</strong></div>';
    return '<div class="inset">' + done.map(function (idea) { return rowHTML(idea, 'done'); }).join('') + '</div>';
  }
  if (route.name === 'search') {
    if (!route.q) return '<p class="hint">Search titles and notes across every list, including Done.</p>';
    var found = IdeasLogic.searchIdeas(state.ideas, route.q);
    if (!found.length) return '<div class="empty"><strong>Nothing matches</strong></div>';
    return '<div class="inset">' + found.map(function (idea) { return rowHTML(idea, 'search'); }).join('') + '</div>';
  }
  return '';
}

function paintResults() {
  var box = document.getElementById('results');
  if (!box) { render(); return; }
  box.innerHTML = resultsHTML();
}

function viewDone() {
  return header({ title: 'Done', back: true }) +
    '<div class="page"><div class="search-wrap"><input id="done-q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Search done" aria-label="Search done" value="' + esc(route.doneQ) + '"></div>' +
    '<div id="results">' + resultsHTML() + '</div></div>';
}

function viewSearch() {
  return header({ title: 'Search', back: true, large: false }) +
    '<div class="page"><div class="search-wrap"><input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Ideas" aria-label="Search ideas" value="' + esc(route.q) + '"></div>' +
    '<div id="results">' + resultsHTML() + '</div></div>';
}

  function viewWho() {
    return '<div class="who"><h1 class="large-title"><span>Who is using this phone?</span></h1>' +
      '<p class="hint">Ideas you add are marked with this name. You can change it in Settings.</p>' +
      '<div class="inset"><button type="button" class="cell who-choice" data-act="who" data-who="luca"><span>Luca</span></button>' +
      '<button type="button" class="cell who-choice" data-act="who" data-who="theo"><span>Theo</span></button></div></div>';
  }

  function viewSettings() {
    var theme = state.settings.theme || 'system';
    var who = state.settings.who;
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone;
    var install = standalone
      ? 'This copy is already on your Home Screen and runs full screen, including offline.'
      : 'On iPhone, open the Share sheet and tap Add to Home Screen. You get the icon, full screen, and offline use after the first open.';
    return header({ title: 'Settings', sub: 'On this phone', back: true }) + '<div class="page">' +
      '<p class="block-h">This phone</p><div class="seg">' +
      IdeasLogic.PEOPLE.map(function (person) {
        return '<button type="button" data-act="who" data-who="' + person.id + '" class="' + (who === person.id ? 'on' : '') + '">' + esc(person.name) + '</button>';
      }).join('') + '</div>' +
      '<p class="hint">New ideas are signed with this name. The other person hears about them in ntfy.</p>' +
      '<p class="block-h">Appearance</p><div class="seg">' + ['system', 'light', 'dark'].map(function (t) {
        return '<button type="button" data-act="theme" data-theme="' + t + '" class="' + (theme === t ? 'on' : '') + '">' + t.charAt(0).toUpperCase() + t.slice(1) + '</button>';
      }).join('') + '</div>' +
      syncSection() +
      '<p class="foot">' + esc(install) + ' With sync off, nothing leaves this phone. Alerts for the other person go through the ntfy app, not from this screen.</p></div>';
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
      '<p class="hint">Paste the web app URL with the key after #. It stays on this phone. The list updates when the app opens, when you come back to it, and about every 30 seconds while it is open.</p>';
  }

  function viewHTML() {
    if (!state.settings.who && route.name !== 'settings') return viewWho();
    if (route.name === 'category') return viewCategory();
    if (route.name === 'done') return viewDone();
    if (route.name === 'search') return viewSearch();
    if (route.name === 'settings') return viewSettings();
    if (route.name === 'who') return viewWho();
    return viewHome();
  }

  function render() {
    if (swipe || pressTimer) { renderHold = true; return; }
    var screen = document.getElementById('screen');
    var focusId = document.activeElement && document.activeElement.id;
    var sel = null;
    if (focusId === 'q' || focusId === 'done-q' || focusId === 'sync-link') {
      var node = document.activeElement;
      sel = [node.selectionStart, node.selectionEnd, node.value];
    }
    var top = screen.scrollTop;
    var key = route.name + ':' + (route.category || '');
    screen.innerHTML = viewHTML();
    screen.scrollTop = top;
    screen.classList.toggle('compact', top > 36);
    var showFab = !!state.settings.who && (route.name === 'home' || route.name === 'category');
    document.body.classList.toggle('with-fab', showFab);
    var fab = document.getElementById('fab');
    if (fab) fab.hidden = !showFab;
    if (focusId === 'q' || focusId === 'done-q') {
      var again = document.getElementById(focusId);
      if (again) {
        again.focus();
        if (sel) {
          var delta = again.value.length - sel[2].length;
          var start = Math.max(0, (sel[0] || 0) + delta);
          var end = Math.max(0, (sel[1] || 0) + delta);
          try { again.setSelectionRange(start, end); } catch (e) {}
        }
      }
    }
    if (key !== renderKey) {
      var page = screen.querySelector('.page, .who');
      if (page) page.classList.add('view-in');
    }
    renderKey = key;
    openRow = '';
  }

  function openOverlay(html) {
    var overlay = document.getElementById('overlay');
    overlay.classList.add('on');
    overlay.innerHTML = html;
    document.body.classList.add('sheet-open');
  }

  function closeOverlay() {
    var overlay = document.getElementById('overlay');
    overlay.classList.remove('on');
    overlay.innerHTML = '';
    document.body.classList.remove('sheet-open');
    composer = null;
  }

  function grabComposerFields() {
    if (!composer) return;
    var title = document.getElementById('idea-title');
    var note = document.getElementById('idea-note');
    if (title) composer.title = title.value;
    if (note) composer.note = note.value;
  }

  function paintComposer() {
    if (!composer) return;
    var isNew = !composer.id;
    var cats = IdeasLogic.CATEGORIES.map(function (cat) {
      return '<button type="button" data-act="sheet-cat" data-cat="' + cat.id + '" class="' + (composer.category === cat.id ? 'on' : '') + '">' + esc(cat.name) + '</button>';
    }).join('');
    var statuses = '';
    if (!isNew) {
      statuses = '<div class="inset"><div class="stack-row"><span class="k">Status</span><div class="choice">' +
        IdeasLogic.STATUSES.map(function (item) {
          return '<button type="button" data-act="sheet-status" data-status="' + esc(item.id) + '" class="' + (composer.status === item.id ? 'on' : '') + '">' + esc(item.name) + '</button>';
        }).join('') + '</div></div></div>';
    }
    openOverlay(
      '<div class="backdrop" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + (isNew ? 'New idea' : 'Idea') + '">' +
      '<div class="grabber"></div><header class="sheet-bar"><button type="button" class="text-btn" data-act="close-sheet">Cancel</button><h2>' + (isNew ? 'New idea' : 'Idea') + '</h2>' +
      '<button type="button" class="text-btn" data-act="save-idea">' + (isNew ? 'Add' : 'Save') + '</button></header><div class="sheet-body">' +
      '<div class="inset"><textarea id="idea-title" class="title-field" rows="2" maxlength="300" placeholder="Idea" aria-label="Title">' + esc(composer.title) + '</textarea>' +
      '<textarea id="idea-note" class="notes-field" rows="3" maxlength="5000" placeholder="Note, optional" aria-label="Note">' + esc(composer.note) + '</textarea></div>' +
      '<p class="block-h">Category</p><div class="chips">' + cats + '</div>' + statuses +
      (isNew ? '' : '<div class="inset"><button type="button" class="cell danger" data-act="delete-open"><span>Delete idea</span></button></div>') +
      '</div></div>'
    );
    if (isNew) {
      setTimeout(function () {
        var field = document.getElementById('idea-title');
        if (field) field.focus();
      }, 60);
    }
  }

  function openAdd() {
    if (!state.settings.who) { route.name = 'who'; render(); return; }
    var category = route.name === 'category' ? route.category : (state.settings.lastCategory || 'growth');
    composer = { id: '', title: '', note: '', category: category, status: '?' };
    paintComposer();
  }

  function openEditor(id) {
    var idea = IdeasLogic.findId(state.ideas, id);
    if (!idea) return;
    composer = { id: idea.id, title: idea.title, note: idea.note, category: idea.category, status: idea.status };
    paintComposer();
  }

  function shakeTitle() {
    var field = document.getElementById('idea-title');
    if (!field) return;
    field.classList.remove('shake');
    void field.offsetWidth;
    field.classList.add('shake');
    field.focus();
  }

  function queueIdea(idea) {
    if (!idea) return;
    state.outbox = IdeasLogic.enqueue(state.outbox, {
      kind: 'upsert',
      idea: idea,
      actor: state.settings.who || idea.by
    });
  }

  function replaceIdea(idea) {
    var found = false;
    state.ideas = state.ideas.map(function (item) {
      if (item.id !== idea.id) return item;
      found = true;
      return idea;
    });
    if (!found) state.ideas.push(idea);
  }

  function afterChange() {
    persist();
    closeOverlay();
    render();
    scheduleSync();
  }

  function saveComposer() {
    if (!composer) return;
    grabComposerFields();
    var title = document.getElementById('idea-title');
    var note = document.getElementById('idea-note');
    var stamp = nowIso();
    if (composer.id) {
      var existing = IdeasLogic.findId(state.ideas, composer.id);
      var edited = IdeasLogic.editIdea(existing, {
        title: title ? title.value : composer.title,
        note: note ? note.value : composer.note,
        category: composer.category,
        status: composer.status
      }, stamp);
      if (edited.error === 'title') { shakeTitle(); return; }
      if (edited.error) { toast('Could not save that'); return; }
      replaceIdea(edited.idea);
      state.settings.lastCategory = edited.idea.category;
      queueIdea(edited.idea);
    } else {
      if (!state.settings.who) { route.name = 'who'; closeOverlay(); render(); return; }
      var created = IdeasLogic.createIdea({
        title: title ? title.value : '',
        note: note ? note.value : '',
        category: composer.category,
        by: state.settings.who
      }, stamp);
      if (created.error === 'title') { shakeTitle(); return; }
      if (created.error) { toast('Could not add that'); return; }
      state.ideas.push(created.idea);
      state.settings.lastCategory = created.idea.category;
      queueIdea(created.idea);
    }
    afterChange();
  }

  function setStatus(id, status) {
    var result = IdeasLogic.applyStatus(state.ideas, id, status, nowIso());
    if (result.error) return;
    if (result.changed === false) { closeOverlay(); return; }
    state.ideas = result.ideas;
    queueIdea(IdeasLogic.findId(state.ideas, id));
    afterChange();
  }

  function pinIdea(id) {
    var result = IdeasLogic.requestPin(state.ideas, id, nowIso());
    if (result.error) return;
    if (result.needUnpin) { askUnpin(id, result.needUnpin); return; }
    state.ideas = result.ideas;
    queueIdea(IdeasLogic.findId(state.ideas, id));
    afterChange();
  }

  function askUnpin(pinId, pins) {
    var buttons = pins.map(function (idea) {
      return '<button type="button" data-act="unpin-for" data-unpin="' + esc(idea.id) + '" data-pin="' + esc(pinId) + '">' + esc(idea.title) + '</button>';
    }).join('');
    openOverlay('<div class="backdrop" data-act="close-sheet"></div><div class="actionsheet" role="dialog"><div class="group"><p>Top 3 is full. Unpin one to pin this.</p>' +
      buttons + '</div><button type="button" class="cancel" data-act="close-sheet">Cancel</button></div>');
  }

  function unpinFor(unpinId, pinId) {
    state.ideas = IdeasLogic.unpinAndPin(state.ideas, unpinId, pinId, nowIso());
    queueIdea(IdeasLogic.findId(state.ideas, unpinId));
    queueIdea(IdeasLogic.findId(state.ideas, pinId));
    afterChange();
  }

  function confirmDelete(id) {
    grabComposerFields();
    var idea = IdeasLogic.findId(state.ideas, id);
    if (!idea) return;
    var back = composer && composer.id === id;
    openOverlay('<div class="backdrop" data-act="' + (back ? 'back-editor' : 'close-sheet') + '"></div><div class="actionsheet" role="dialog"><div class="group"><p>Delete this idea?</p>' +
      '<button type="button" class="destructive" data-act="confirm-delete" data-id="' + esc(id) + '">Delete</button></div>' +
      '<button type="button" class="cancel" data-act="' + (back ? 'back-editor' : 'close-sheet') + '">Cancel</button></div>');
  }

  function deleteIdea(id) {
    var stamp = nowIso();
    state.ideas = state.ideas.filter(function (idea) { return idea.id !== id; });
    if (state.votes[id]) delete state.votes[id];
    state.outbox = IdeasLogic.enqueue(state.outbox, { kind: 'delete', id: id, updatedAt: stamp });
    afterChange();
  }

  function castVote(id) {
    if (!state.settings.who) { route.name = 'who'; render(); return; }
    if (!IdeasLogic.findId(state.ideas, id)) return;
    var result = IdeasLogic.toggleVote(state.votes, id, state.settings.who, nowIso());
    if (result.error) return;
    state.votes = result.votes;
    state.outbox = IdeasLogic.enqueue(state.outbox, { kind: 'vote', vote: result.vote });
    persist();
    render();
    scheduleSync();
  }

  function openStatus(id) {
    var idea = IdeasLogic.findId(state.ideas, id);
    if (!idea) return;
    var buttons = IdeasLogic.STATUSES.map(function (item) {
      var mark = idea.status === item.id ? '<em>✓</em>' : '';
      return '<button type="button" data-act="set-status" data-id="' + esc(id) + '" data-status="' + esc(item.id) + '">' + esc(item.name) + mark + '</button>';
    }).join('');
    openOverlay('<div class="backdrop" data-act="close-sheet"></div><div class="actionsheet" role="dialog" aria-label="Idea"><div class="group"><p>' + esc(idea.title) + '</p>' +
      buttons +
      '<button type="button" data-act="row-pin" data-id="' + esc(id) + '">' + (idea.pinned ? 'Unpin' : 'Pin') + '</button>' +
      '<button type="button" class="destructive" data-act="row-delete" data-id="' + esc(id) + '">Delete</button></div>' +
      '<button type="button" class="cancel" data-act="close-sheet">Cancel</button></div>');
  }

  function setWho(id) {
    var who = IdeasLogic.canonicalPerson(id);
    if (!who) return;
    state.settings.who = who;
    applyTheme(state.settings.theme);
    persist();
    if (route.name === 'who') route.name = 'home';
    render();
  }

  var actions = {
    back: function () {
      route.name = 'home';
      render();
    },
    settings: function () { route.name = 'settings'; render(); },
    search: function () {
      route.name = 'search';
      render();
      setTimeout(function () {
        var field = document.getElementById('q');
        if (field) field.focus();
      }, 40);
    },
    'open-cat': function (el) { route.category = el.dataset.cat; route.name = 'category'; render(); },
    'goto-done': function () { route.name = 'done'; render(); },
    add: function () { openAdd(); },
    open: function (el) {
      if (openRow && openRow === el.dataset.id) { openRow = ''; render(); return; }
      openEditor(el.dataset.id);
    },
    vote: function (el) { castVote(el.dataset.id); },
    who: function (el) { setWho(el.dataset.who); },
    theme: function (el) {
      state.settings.theme = el.dataset.theme;
      applyTheme(state.settings.theme);
      persist();
      render();
    },
    'save-idea': function () { saveComposer(); },
    'close-sheet': function () { closeOverlay(); },
    'back-editor': function () { paintComposer(); },
    'sheet-cat': function (el) {
      if (!composer) return;
      composer.category = el.dataset.cat;
      document.querySelectorAll('[data-act="sheet-cat"]').forEach(function (btn) {
        btn.classList.toggle('on', btn.dataset.cat === composer.category);
      });
    },
    'sheet-status': function (el) {
      if (!composer) return;
      composer.status = el.dataset.status;
      document.querySelectorAll('[data-act="sheet-status"]').forEach(function (btn) {
        btn.classList.toggle('on', btn.dataset.status === composer.status);
      });
    },
    'delete-open': function () { if (composer && composer.id) confirmDelete(composer.id); },
    'row-status': function (el) { openStatus(el.dataset.id); },
    'row-pin': function (el) { pinIdea(el.dataset.id); },
    'row-delete': function (el) { confirmDelete(el.dataset.id); },
    'set-status': function (el) { setStatus(el.dataset.id, el.dataset.status); },
    'unpin-for': function (el) { unpinFor(el.dataset.unpin, el.dataset.pin); },
    'confirm-delete': function (el) { deleteIdea(el.dataset.id); },
    'save-sync': function () { saveSyncFromField(); },
    'sync-now': function () { syncNow(true); },
    'sync-off': function () { turnSyncOff(); }
  };

  function onPointerDown(e) {
    if (e.button && e.button !== 0) return;
    if (document.getElementById('overlay').classList.contains('on')) return;
    if (e.target.closest('.flame, .swipe-actions button')) return;
    var row = e.target.closest('.idea');
    if (!row) return;
    clearTimeout(pressTimer);
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, row: row, lock: null, ideaId: row.dataset.id };
    pressTimer = setTimeout(function () {
      pressTimer = 0;
      if (!swipe) return;
      var id = swipe.ideaId;
      swipe = null;
      suppressClick = true;
      openStatus(id);
    }, 480);
  }

  function onPointerMove(e) {
    if (!swipe || e.pointerId !== swipe.id) return;
    var dx = e.clientX - swipe.x;
    var dy = e.clientY - swipe.y;
    if (!swipe.lock) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      clearTimeout(pressTimer);
      pressTimer = 0;
      if (Math.abs(dy) > Math.abs(dx)) { swipe = null; return; }
      swipe.lock = 'x';
    }
    if (e.cancelable) e.preventDefault();
    swipe.dx = Math.max(-240, Math.min(120, dx));
    var inner = swipe.row.querySelector('.idea-inner');
    if (inner) {
      inner.style.transition = 'none';
      inner.style.transform = 'translateX(' + swipe.dx + 'px)';
    }
  }

  function onPointerUp(e) {
    if (pressTimer) { clearTimeout(pressTimer); pressTimer = 0; }
    if (!swipe || e.pointerId !== swipe.id) {
      if (renderHold) { renderHold = false; render(); }
      return;
    }
    var dx = swipe.dx;
    var id = swipe.ideaId;
    var inner = swipe.row.querySelector('.idea-inner');
    var locked = swipe.lock === 'x';
    swipe = null;
    if (locked && Math.abs(dx) > 12) {
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 400);
    }
    if (dx > 84) { pinIdea(id); return; }
    if (dx < -200) { confirmDelete(id); return; }
    if (dx < -60 && inner) {
      inner.style.transition = '';
      inner.style.transform = 'translateX(-228px)';
      openRow = id;
      if (renderHold) renderHold = false;
      return;
    }
    if (inner) { inner.style.transition = ''; inner.style.transform = ''; }
    openRow = '';
    if (renderHold) { renderHold = false; render(); }
  }

  function loadSyncConfig() {
    try {
      var raw = localStorage.getItem(SYNC_LS);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.url || !parsed.key) return null;
      if (!IdeasLogic.parseSyncLink(parsed.url + '#' + parsed.key)) return null;
      return { url: parsed.url, key: parsed.key };
    } catch (e) { return null; }
  }

  function saveSyncConfig(cfg) {
    try { localStorage.setItem(SYNC_LS, JSON.stringify({ url: cfg.url, key: cfg.key })); } catch (e) {}
    try { localStorage.removeItem(SYNC_SINCE); } catch (e2) {}
  }

  function clearSyncConfig() {
    try { localStorage.removeItem(SYNC_LS); } catch (e) {}
    try { localStorage.removeItem(SYNC_SINCE); } catch (e2) {}
    try { localStorage.removeItem(SYNC_AT); } catch (e3) {}
    clearTimeout(syncTimer);
  }

  function syncStatusText() {
    if (!loadSyncConfig()) return 'Off. The list stays on this phone until you add a link.';
    if (syncError) return 'On, but the last sync failed: ' + syncError;
    var at = '';
    try { at = localStorage.getItem(SYNC_AT) || ''; } catch (e) {}
    if (!at) return 'On. Waiting for the first sync.';
    var when = '';
    try {
      when = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
      }).format(new Date(at));
    } catch (e2) { when = at; }
    return 'On. Last synced ' + when + ' (London).';
  }

  function paintSyncStatus(override) {
    var el = document.getElementById('sync-status');
    if (el) el.textContent = override || syncStatusText();
  }

  function consumeSyncHash() {
    var candidates = [];
    if (location.hash) candidates.push(location.hash.replace(/^#/, ''));
    var href = String(location.href || '');
    var mark = href.indexOf('#');
    if (mark >= 0) candidates.push(href.slice(mark + 1));
    for (var i = 0; i < candidates.length; i++) {
      var parsed = IdeasLogic.parseSyncLink(candidates[i]);
      if (!parsed) continue;
      saveSyncConfig(parsed);
      seedOutbox();
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      return true;
    }
    return false;
  }

  function seedOutbox() {
    state.ideas.forEach(function (idea) { queueIdea(idea); });
    Object.keys(state.votes || {}).forEach(function (id) {
      ['luca', 'theo'].forEach(function (person) {
        var vote = state.votes[id] && state.votes[id][person];
        if (!vote || !vote.updatedAt) return;
        state.outbox = IdeasLogic.enqueue(state.outbox, {
          kind: 'vote',
          vote: { ideaId: id, person: person, on: !!vote.on, updatedAt: vote.updatedAt }
        });
      });
    });
  }

  function saveSyncFromField() {
    var input = document.getElementById('sync-link');
    var parsed = input ? IdeasLogic.parseSyncLink(input.value) : null;
    if (!parsed) { toast('That link needs the web app URL and the key'); return; }
    saveSyncConfig(parsed);
    if (input) input.value = '';
    seedOutbox();
    persist();
    syncError = '';
    render();
    syncNow(true);
  }

  function turnSyncOff() {
    clearSyncConfig();
    syncError = '';
    render();
    toast('Sync is off');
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
    if (!data || data.ok !== true) throw new Error(safeSyncError(data && data.error ? data.error : 'Sync was rejected'));
    return data;
  }

  function gasGet(cfg, params) {
    var url = new URL(cfg.url);
    url.searchParams.set('key', cfg.key);
    Object.keys(params || {}).forEach(function (name) {
      if (params[name] != null && params[name] !== '') url.searchParams.set(name, params[name]);
    });
    return fetch(url.toString(), { method: 'GET', redirect: 'follow', cache: 'no-store' }).then(function (res) {
      return res.text().then(parseSyncResponse);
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

  function pushAll(cfg, sent) {
    if (!sent.length) return Promise.resolve();
    var chain = Promise.resolve();
    for (var i = 0; i < sent.length; i += 60) {
      (function (chunk) {
        chain = chain.then(function () {
          var ideas = [];
          var deletes = [];
          var votes = [];
          chunk.forEach(function (op) {
            if (op.kind === 'upsert' && op.idea) {
              ideas.push(Object.assign({}, op.idea, { actor: op.actor || '' }));
            } else if (op.kind === 'delete') {
              deletes.push({ id: op.id, updatedAt: op.updatedAt });
            } else if (op.kind === 'vote' && op.vote) {
              votes.push(op.vote);
            }
          });
          return gasPost(cfg, { action: 'push', ideas: ideas, deletes: deletes, votes: votes });
        });
      })(sent.slice(i, i + 60));
    }
    return chain;
  }

  function pullMerge(cfg) {
    var since = '';
    try { since = localStorage.getItem(SYNC_SINCE) || ''; } catch (e) {}
    return gasGet(cfg, { action: 'pull', since: since }).then(function (remote) {
      var merged = IdeasLogic.mergeRemote(state.ideas, state.votes, state.outbox, remote.ideas || [], remote.votes || []);
      var capped = IdeasLogic.capPins(merged.ideas, nowIso());
      capped.changed.forEach(function (id) {
        var idea = null;
        capped.ideas.forEach(function (item) { if (item.id === id) idea = item; });
        if (idea) merged.outbox = IdeasLogic.enqueue(merged.outbox, { kind: 'upsert', idea: idea, actor: state.settings.who || idea.by });
      });
      var before = JSON.stringify(state.ideas) + JSON.stringify(state.votes);
      state.ideas = capped.ideas;
      state.votes = merged.votes;
      state.outbox = merged.outbox;
      if (remote.now) {
        try { localStorage.setItem(SYNC_SINCE, remote.now); } catch (e2) {}
      }
      var after = JSON.stringify(state.ideas) + JSON.stringify(state.votes);
      return persist().then(function () {
        if (before !== after) render();
        if (capped.changed.length) scheduleSync();
      });
    });
  }

  function scheduleSync() {
    if (!loadSyncConfig()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () { syncNow(false); }, 700);
  }

  function syncNow(manual) {
    var cfg = loadSyncConfig();
    if (!cfg) {
      if (manual) toast('Add a sync link first');
      return Promise.resolve();
    }
    if (syncing) { syncAgain = true; return Promise.resolve(); }
    syncing = true;
    if (manual) paintSyncStatus('Syncing…');
    var sent = state.outbox.slice();
    var pushed = false;
    return pushAll(cfg, sent).then(function () {
      pushed = true;
      state.outbox = state.outbox.filter(function (op) { return sent.indexOf(op) === -1; });
      return persist();
    }).catch(function (err) {
      syncError = safeSyncError(err && err.message);
    }).then(function () {
      return pullMerge(cfg);
    }).then(function () {
      if (pushed) {
        syncError = '';
        try { localStorage.setItem(SYNC_AT, new Date().toISOString()); } catch (e) {}
      }
      paintSyncStatus();
      if (manual && syncError) toast(syncError);
    }).catch(function (err) {
      syncError = safeSyncError(err && err.message);
      paintSyncStatus();
      if (manual) toast(syncError);
    }).then(function () {
      syncing = false;
      if (syncAgain) { syncAgain = false; return syncNow(false); }
    });
  }

  function hydrate(raw) {
    var base = IdeasLogic.blankState();
    if (!raw || typeof raw !== 'object') return base;
    var settings = raw.settings || {};
    if (settings.theme === 'light' || settings.theme === 'dark' || settings.theme === 'system') base.settings.theme = settings.theme;
    base.settings.who = IdeasLogic.canonicalPerson(settings.who) || '';
    base.settings.lastCategory = IdeasLogic.canonicalCategory(settings.lastCategory) || 'growth';
    (raw.ideas || []).forEach(function (item) {
      var idea = IdeasLogic.sanitizeIdea(item);
      if (idea && !idea.deleted) base.ideas.push(idea);
    });
    base.votes = raw.votes && typeof raw.votes === 'object' ? raw.votes : {};
    base.outbox = Array.isArray(raw.outbox) ? raw.outbox : [];
    var capped = IdeasLogic.capPins(base.ideas, nowIso());
    base.ideas = capped.ideas;
    capped.changed.forEach(function (id) {
      var idea = null;
      base.ideas.forEach(function (item) { if (item.id === id) idea = item; });
      if (idea) base.outbox = IdeasLogic.enqueue(base.outbox, { kind: 'upsert', idea: idea, actor: base.settings.who || idea.by });
    });
    return base;
  }

  function bind() {
    var screen = document.getElementById('screen');
    screen.addEventListener('scroll', function () {
      screen.classList.toggle('compact', screen.scrollTop > 36);
    }, { passive: true });
    screen.addEventListener('pointerdown', onPointerDown);
    screen.addEventListener('pointermove', onPointerMove);
    screen.addEventListener('pointerup', onPointerUp);
    screen.addEventListener('pointercancel', onPointerUp);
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
    document.body.addEventListener('input', function (e) {
      if (e.target.id === 'q') { route.q = e.target.value; paintResults(); }
      if (e.target.id === 'done-q') { route.doneQ = e.target.value; paintResults(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeOverlay();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') syncNow(false);
    });
    window.addEventListener('online', function () { syncNow(false); });
  }

  function boot() {
    bind();
    IdeasStore.load().then(function (raw) {
      state = hydrate(raw);
      applyTheme(state.settings.theme);
      var linked = consumeSyncHash();
      if (linked) persist();
      route.name = state.settings.who ? 'home' : 'who';
      render();
      syncNow(false);
    }).catch(function () {
      state = IdeasLogic.blankState();
      render();
      toast('Could not open saved ideas');
    });
    setInterval(function () {
      if (!document.hidden) syncNow(false);
    }, 30000);
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
    window.__OAK__ = {
      getState: function () { return state; },
      logic: IdeasLogic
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
