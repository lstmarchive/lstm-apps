/* On-device storage. IndexedDB is the source of truth, with a localStorage
   mirror so a private-mode hiccup does not drop an in-progress edit.
   The sync key is not stored here. */
(function (root) {
  'use strict';
  var DB_NAME = 'oak-ideas';
  var STORE = 'kv';
  var KEY = 'state';
  var LS = 'oak-ideas-state';
  var queue = Promise.resolve();

  function open() {
    return new Promise(function (resolve, reject) {
      if (!root.indexedDB) { reject(new Error('no idb')); return; }
      var req = root.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function idbGet() {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readonly');
        var g = tx.objectStore(STORE).get(KEY);
        g.onsuccess = function () { resolve(g.result || null); };
        g.onerror = function () { reject(g.error); };
      });
    });
  }

  function idbPut(state) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(state, KEY);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function load() {
    return idbGet().then(function (fromDb) {
      if (fromDb) return fromDb;
      try {
        var raw = localStorage.getItem(LS);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    }).catch(function () {
      try {
        var raw = localStorage.getItem(LS);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    });
  }

  function save(state) {
    var snap;
    try { snap = JSON.parse(JSON.stringify(state)); } catch (e) { snap = state; }
    try { localStorage.setItem(LS, JSON.stringify(snap)); } catch (e) {}
    try {
      if (snap.settings && snap.settings.theme) localStorage.setItem('oak-ideas-theme', snap.settings.theme);
    } catch (e) {}
    queue = queue.then(function () { return idbPut(snap); }).catch(function () {});
    return queue;
  }

  root.IdeasStore = { load: load, save: save };
})(typeof globalThis !== 'undefined' ? globalThis : this);
