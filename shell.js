/* LSTM phone app shell. Holds no data and no key: the deployment id and key come from the link's #hash
   (kept only in the phone link .txt file) and are saved on the phone for later launches. */
(function () {
  'use strict';
  var APP = document.documentElement.getAttribute('data-app');           // hub | desk | wholesale
  var NAME = document.title;
  var CACHE = 'lstm-app-v1', CKEY = './__cached_' + APP + '.json', CFG = 'lstmShell.cfg';
  var CHECK_EVERY_MS = 10 * 60 * 1000;
  /* Version busting (30 Nov): GitHub Pages and iOS home-screen apps cache this page and shell.js for a while.
     On every open/return, ../version.json (never cached) is checked; if a newer shell is published the page reloads
     itself once under a new ?v= URL, so new code reaches the phone without Luca deleting the app. Bump SHELL_V and
     version.json together on every shell change. */
  var SHELL_V = '2026-11-30a';
  function checkShellVersion() {
    if (!window.fetch) return;
    fetch('../version.json?t=' + Date.now(), {cache: 'no-store'}).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
      if (!v || !v.shell || v.shell === SHELL_V) return;
      var tried = ''; try { tried = sessionStorage.getItem('lstmShell.vtry') || ''; } catch (e) {}
      if (tried === v.shell) return;                       // already reloaded for this version once: don't loop
      try { sessionStorage.setItem('lstmShell.vtry', v.shell); } catch (e) {}
      location.replace(location.pathname + '?v=' + encodeURIComponent(v.shell) + location.hash);
    }).catch(function () {});
  }
  var frame = document.getElementById('app'), splash = document.getElementById('splash'),
      msg = document.getElementById('msg'), toast = document.getElementById('toast');
  var current = null, lastCheck = 0, blobUrl = null, openedAt = Date.now();
  /* 30 Nov: newer copies found in the first 20s after opening/returning are shown straight away (no tap needed);
     later ones still use the toast so the screen never swaps while Luca is reading it. */
  function fresh() { return Date.now() - openedAt < 20000; }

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
    return getJSON(base(c) + '?action=data&key=' + encodeURIComponent(c.k) + '&t=' + Date.now(), 15000).then(function (r) {
      try { localStorage.setItem('lstmHub.live', JSON.stringify(r)); return true; } catch (e) { return false; }
    }).catch(function () { return false; });
  }
  function within(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(function () { r('late'); }, ms); })]); }
  function say(t) { msg.textContent = t; }
  function showToast(t, onTap, ms) {
    toast.textContent = t; toast.className = 'on'; toast.onclick = function () { toast.className = ''; if (onTap) onTap(); };
    clearTimeout(showToast.t); if (ms) showToast.t = setTimeout(function () { toast.className = ''; }, ms);
  }
  /* Every network call has a deadline, so a stalled phone connection or a slow Google start-up can never leave
     the app sitting on its splash with nothing on screen. */
  function getJSON(url, ms) {
    ms = ms || 20000;
    var ctl = window.AbortController ? new AbortController() : null, timer;
    var dead = new Promise(function (_, no) {
      timer = setTimeout(function () { if (ctl) ctl.abort(); no(new Error('timed out after ' + Math.round(ms / 1000) + 's')); }, ms);
    });
    var go = fetch(url, ctl ? {redirect: 'follow', cache: 'no-store', signal: ctl.signal} : {redirect: 'follow', cache: 'no-store'}).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
    }).then(function (j) { if (!j || !j.ok) throw new Error((j && j.error) || 'bad reply'); return j; });
    return Promise.race([go, dead]).then(function (j) { clearTimeout(timer); return j; }, function (e) { clearTimeout(timer); throw e; });
  }
  /* The same app straight from Google (the older link). Built on the phone from the saved link, never stored here. */
  function directUrl(c) { return base(c) + '?action=' + APP + '&key=' + encodeURIComponent(c.k); }
  function btn(label, fn) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = fn;
    b.style.cssText = 'font:700 12px "Archivo",-apple-system,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;' +
      'padding:14px 18px;min-width:220px;border:1px solid #0b0b0b;background:#0b0b0b;color:#eeede9;border-radius:0;margin:6px 0 0';
    return b;
  }
  var actions = null;
  function offerWayOut(c, text) {
    say(text); splash.className = '';
    if (!actions) { actions = document.createElement('div'); actions.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px'; splash.appendChild(actions); }
    actions.innerHTML = '';
    actions.appendChild(btn('Try again', function () { location.reload(); }));
    var d = btn('Open direct version', function () { location.href = directUrl(c); });
    d.style.background = 'transparent'; d.style.color = '#0b0b0b'; actions.appendChild(d);
  }
  /* Catch errors from inside the app page and pass them up, so a problem shows as a message instead of a blank screen. */
  var CATCH = '<script>(function(){function s(m){try{parent.postMessage({lstmShellErr:String(m).slice(0,160)},"*")}catch(e){}}' +
    'addEventListener("error",function(e){s(e.message||"script error")});' +
    'addEventListener("unhandledrejection",function(e){s((e.reason&&e.reason.message)||e.reason||"error")})})()<\/script>';
  function withCatcher(html) {
    var m = /<head[^>]*>/i.exec(html);
    return m ? html.slice(0, m.index + m[0].length) + CATCH + html.slice(m.index + m[0].length) : CATCH + html;
  }
  var lastErr = '';
  window.addEventListener('message', function (ev) {
    if (ev.data && ev.data.lstmShellErr) { lastErr = ev.data.lstmShellErr; try { localStorage.setItem('lstmShell.lastErr', APP + ': ' + lastErr + ' @ ' + new Date().toISOString()); } catch (e) {} }
  });
  function readCache() {
    if (!window.caches) return Promise.resolve(null);
    return caches.open(CACHE).then(function (c) { return c.match(CKEY); })
      .then(function (r) { return r ? r.json() : null; }).catch(function () { return null; });
  }
  function dropCache() {
    if (!window.caches) return Promise.resolve();
    return caches.open(CACHE).then(function (c) { return c.delete(CKEY); }).catch(function () {});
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
  function bodyText() {
    try { var d = frame.contentDocument; return d && d.body ? (d.body.innerText || '').replace(/\s+/g, '').length : 0; } catch (e) { return -1; }
  }
  function render(j, fromCache) {
    current = j;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = URL.createObjectURL(new Blob([withCatcher(j.html)], {type: 'text/html'}));
    clearTimeout(render.dog);
    render.dog = setTimeout(function () {          // blank-screen watchdog: the page must show something within 8s
      if (bodyText() >= 20 || bodyText() === -1) return;
      if (fromCache) { dropCache(); say('Refreshing ' + NAME + '\u2026'); splash.className = ''; fetchFull(c).then(function (f) { render(f); }, function (e) { offerWayOut(c, 'Couldn\u2019t load ' + NAME + ' (' + e.message + ').'); }); }
      else offerWayOut(c, NAME + ' didn\u2019t start' + (lastErr ? ' (' + lastErr + ')' : '') + '.');
    }, 8000);
    frame.onload = function () {
      var d = frame.contentDocument; polish(d);
      // the wrapped apps document.write themselves; polish again once that settles
      setTimeout(function () { polish(frame.contentDocument); }, 300);
      setTimeout(function () { polish(frame.contentDocument); }, 1500);
      splash.className = 'gone'; if (actions) actions.innerHTML = '';
    };
    frame.src = blobUrl;
  }
  function fetchFull(c) {
    return getJSON(api(c, false), 30000).catch(function () { return getJSON(api(c, false), 45000); })   // one automatic retry
      .then(function (j) { writeCache(j); return j; });
  }
  function checkForUpdate(c, quiet) {
    lastCheck = Date.now();
    return getJSON(api(c, true), 15000).then(function (m) {
      if (current && m.updated <= current.updated) return;
      return fetchFull(c).then(function (j) {
        if (fresh()) { render(j); showToast('Updated to the latest figures', null, 2500); return; }
        showToast('New figures ready, tap to update', function () { render(j); });
      });
    }).catch(function () { if (!quiet) showToast('Offline, showing the last saved copy', null, 3500); });
  }

  checkShellVersion();
  var c = cfg();
  if (!c) { say('Open ' + NAME + ' once from the link in your phone links file, then use Share > Add to Home Screen.'); return; }
  var live = hubLive(c);
  readCache().then(function (cached) {
    if (cached && cached.html) {
      // wait up to 3s for the hub's live numbers so the first screen is current; otherwise show it and offer them
      within(live, 3000).then(function (v) {
        render(cached, true); checkForUpdate(c, false);
        if (v === 'late') live.then(function (ok) { if (!ok) return; if (fresh()) { render(current); return; } showToast('Live numbers ready, tap to show', function () { render(current); }); });
      });
      return;
    }
    say('Loading ' + NAME + '\u2026');
    var slow = setTimeout(function () { say('Still loading ' + NAME + '\u2026 Google can take a few seconds on the first open.'); }, 7000);
    var stuck = setTimeout(function () { offerWayOut(c, 'Still loading ' + NAME + '\u2026 You can wait, try again, or open the direct version.'); }, 20000);
    Promise.all([fetchFull(c), live]).then(function (a) { clearTimeout(slow); clearTimeout(stuck); render(a[0]); }).catch(function (e) {
      clearTimeout(slow); clearTimeout(stuck);
      offerWayOut(c, 'Couldn\u2019t load ' + NAME + ' (' + e.message + '). Check your signal, then try again.');
    });
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') checkShellVersion();
    if (document.visibilityState === 'visible' && Date.now() - lastCheck > CHECK_EVERY_MS) {
      openedAt = Date.now();
      checkForUpdate(c, true);
      hubLive(c).then(function (ok) { if (!ok) return; if (fresh()) { render(current); return; } showToast('Live numbers ready, tap to show', function () { render(current); }); });
    }
  });
})();
