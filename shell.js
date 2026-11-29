/* LSTM phone app shell. Holds no data and no key: the deployment id and key come from the link's #hash
   (kept only in the phone link .txt file) and are saved on the phone for later launches. */
(function () {
  'use strict';
  var APP = document.documentElement.getAttribute('data-app');           // hub | desk | wholesale
  var NAME = document.title;
  var CACHE = 'lstm-app-v1', CKEY = './__cached_' + APP + '.json', CFG = 'lstmShell.cfg';
  var CHECK_EVERY_MS = 10 * 60 * 1000;
  var frame = document.getElementById('app'), splash = document.getElementById('splash'),
      msg = document.getElementById('msg'), toast = document.getElementById('toast');
  var current = null, lastCheck = 0, blobUrl = null;

  function cfg() {
    var h = new URLSearchParams((location.hash || '').replace(/^#/, ''));
    var c = {s: h.get('s'), k: h.get('k'), a: h.get('a') || null};   // a = test-only API base
    try {
      if (c.s && c.k) localStorage.setItem(CFG, JSON.stringify(c));
      else c = JSON.parse(localStorage.getItem(CFG) || 'null') || c;
    } catch (e) {}
    return (c && c.s && c.k) ? c : null;
  }
  function base(c) { return c.a || ('https://script.google.com/macros/s/' + encodeURIComponent(c.s) + '/exec'); }
  function api(c, meta) {
    return base(c) + '?action=app&app=' + APP + '&key=' + encodeURIComponent(c.k) + (meta ? '&meta=1' : '') + '&t=' + Date.now();
  }
  /* Seller Hub only: pull live sheet numbers on open, exactly what its own Settings > "Refresh live" button does
     (same ?action=data call, saved under the same lstmHub.live key), so the phone never shows an old snapshot. */
  function hubLive(c) {
    if (APP !== 'hub') return Promise.resolve(false);
    return getJSON(base(c) + '?action=data&key=' + encodeURIComponent(c.k) + '&t=' + Date.now()).then(function (r) {
      try { localStorage.setItem('lstmHub.live', JSON.stringify(r)); return true; } catch (e) { return false; }
    }).catch(function () { return false; });
  }
  function within(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(function () { r('late'); }, ms); })]); }
  function say(t) { msg.textContent = t; }
  function showToast(t, onTap, ms) {
    toast.textContent = t; toast.className = 'on'; toast.onclick = function () { toast.className = ''; if (onTap) onTap(); };
    clearTimeout(showToast.t); if (ms) showToast.t = setTimeout(function () { toast.className = ''; }, ms);
  }
  function getJSON(url) {
    return fetch(url, {redirect: 'follow', cache: 'no-store'}).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
    }).then(function (j) { if (!j || !j.ok) throw new Error((j && j.error) || 'bad reply'); return j; });
  }
  function readCache() {
    if (!window.caches) return Promise.resolve(null);
    return caches.open(CACHE).then(function (c) { return c.match(CKEY); })
      .then(function (r) { return r ? r.json() : null; }).catch(function () { return null; });
  }
  function writeCache(j) {
    if (!window.caches) return Promise.resolve();
    var body = JSON.stringify({updated: j.updated, html: j.html, saved: Date.now()});
    return caches.open(CACHE).then(function (c) {
      return c.put(CKEY, new Response(body, {headers: {'Content-Type': 'application/json'}}));
    }).catch(function () {});
  }

  /* Phone polish injected into the app page (same origin): no zoom-on-tap of inputs, no grey tap flash,
     no double-tap zoom delay, no rubber-band of the whole page, and outside links open in Safari. */
  var POLISH = 'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}' +
    '*{-webkit-tap-highlight-color:transparent}' +
    'html,body{overscroll-behavior:none}' +
    'a,button,label,select,summary,[role=button],[onclick]{touch-action:manipulation;-webkit-user-select:none;user-select:none}' +
    'input,select,textarea{font-size:max(16px,1em)!important}' +
    'button:active,[role=button]:active,.btn:active,.tab:active,a:active{opacity:.6;transition:opacity 0s}' +
    'button,[role=button],.btn,.tab,a{transition:opacity .15s}';
  function polish(doc) {
    try {
      if (!doc || !doc.head || doc.getElementById('lstm-shell-polish')) return;
      var s = doc.createElement('style'); s.id = 'lstm-shell-polish'; s.textContent = POLISH; doc.head.appendChild(s);
      doc.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
        if (!a) return;
        var href = a.getAttribute('href') || '';
        if (/^(https?:|mailto:|tel:)/i.test(href) && !a.target) a.target = '_blank';
      }, true);
    } catch (e) {}
  }
  function render(j) {
    current = j;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = URL.createObjectURL(new Blob([j.html], {type: 'text/html'}));
    frame.onload = function () {
      var d = frame.contentDocument; polish(d);
      // the wrapped apps document.write themselves; polish again once that settles
      setTimeout(function () { polish(frame.contentDocument); }, 300);
      setTimeout(function () { polish(frame.contentDocument); }, 1500);
      splash.className = 'gone';
    };
    frame.src = blobUrl;
  }
  function fetchFull(c) {
    return getJSON(api(c, false)).then(function (j) { writeCache(j); return j; });
  }
  function checkForUpdate(c, quiet) {
    lastCheck = Date.now();
    return getJSON(api(c, true)).then(function (m) {
      if (current && m.updated <= current.updated) return;
      return fetchFull(c).then(function (j) {
        showToast('New figures ready, tap to update', function () { render(j); });
      });
    }).catch(function () { if (!quiet) showToast('Offline, showing the last saved copy', null, 3500); });
  }

  var c = cfg();
  if (!c) { say('Open ' + NAME + ' once from the link in your phone links file, then use Share > Add to Home Screen.'); return; }
  var live = hubLive(c);
  readCache().then(function (cached) {
    if (cached && cached.html) {
      // wait up to 3s for the hub's live numbers so the first screen is current; otherwise show it and offer them
      within(live, 3000).then(function (v) {
        render(cached); checkForUpdate(c, false);
        if (v === 'late') live.then(function (ok) { if (ok) showToast('Live numbers ready, tap to show', function () { render(current); }); });
      });
      return;
    }
    say('Loading ' + NAME + '…');
    Promise.all([fetchFull(c), live]).then(function (a) { render(a[0]); }).catch(function (e) {
      say('Couldn\u2019t load ' + NAME + ' (' + e.message + '). Check your signal and reopen.');
    });
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && Date.now() - lastCheck > CHECK_EVERY_MS) {
      checkForUpdate(c, true);
      hubLive(c).then(function (ok) { if (ok) showToast('Live numbers ready, tap to show', function () { render(current); }); });
    }
  });
})();
