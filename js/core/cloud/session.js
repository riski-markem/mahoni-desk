'use strict';

var cloud = (function () {
  var ROOT_PATH = 'mahoniSpace';
  var COLLECTIONS = ['shifts', 'cooperativeProducts', 'consignmentItems', 'transactions', 'members'];
  var connected = false;
  var session = 0;
  var userId = null;
  var listenerFailed = false;
  var revision = 0;
  var CHANGE_DELAY = 80;

  var handlers = {
    onSignedIn: function () {},
    onSignedOut: function () {},
    onReady: function () {},
    onChange: function () {},
    onStatus: function () {},
    onError: function () {}
  };
  var auth = null;
  var db = null;
  var root = null;
  var attached = [];
  const model = createCloudModel(COLLECTIONS);
  const { emptySynced, clone, findById, sortList } = model;
  var synced = emptySynced();

  var loadingIndex = null;
  var active = false;
  var ready = false;
  var changeTimer = null;

  const { push, pushRecord, pushSale } = createCloudWrites(COLLECTIONS, model, readSession);

  function readSession() {
    return { root, synced, session, ready, active, connected };
  }

  function scheduleChange() {
    revision += 1;
    if (!ready || changeTimer) return;
    changeTimer = setTimeout(function () {
      changeTimer = null;
      handlers.onChange();
    }, CHANGE_DELAY);
  }

  function failSync(ticket, err) {
    if (ticket !== session || !active || listenerFailed) return;
    listenerFailed = true;
    ready = false;
    stopListening();
    handlers.onError(err);
  }

  function listen(ref, event, callback) {
    var ticket = session;
    function receive(snapshot) {
      if (ticket === session && active && !listenerFailed) callback(snapshot);
    }
    if (listenerFailed) return;
    attached.push({ ref, event, callback: receive });
    ref.on(event, receive, err => failSync(ticket, err));
  }

  function applyEntity(collection, snap) {
    var value = snap.val();
    if (!value || typeof value !== 'object') return;
    var id = snap.key;
    var fresh = clone(value);
    fresh.id = id;
    if (synced.photos[id]) fresh.photo = synced.photos[id];
    synced[collection][id] = value;

    var list = getData()[collection];
    var existing = loadingIndex ? loadingIndex[collection].get(id) : findById(list, id);
    if (existing) {
      Object.keys(existing).forEach(function (key) { delete existing[key]; });
      Object.assign(existing, fresh);
    } else {
      list.push(fresh);
      if (loadingIndex) loadingIndex[collection].set(id, fresh);
      if (ready) sortList(list);
    }
    scheduleChange();
  }

  function removeEntity(collection, id) {
    var list = getData()[collection];
    for (var i = list.length - 1; i >= 0; i -= 1) {
      if (list[i] && list[i].id === id) list.splice(i, 1);
    }
    if (loadingIndex) loadingIndex[collection].delete(id);
    delete synced[collection][id];
    delete synced.photos[id];
    scheduleChange();
  }

  function applyPhoto(id, value) {
    if (value) synced.photos[id] = value;
    else delete synced.photos[id];
    ['cooperativeProducts', 'consignmentItems', 'members'].forEach(function (collection) {
      var entity = loadingIndex ? loadingIndex[collection].get(id) : findById(getData()[collection], id);
      if (!entity) return;
      if (value) entity.photo = value;
      else delete entity.photo;
    });
    scheduleChange();
  }

  function isCloudEmpty() {
    return COLLECTIONS.every(function (collection) {
      return Object.keys(synced[collection]).length === 0;
    });
  }

  function attach() {
    if (active) return;
    var ticket = ++session;
    listenerFailed = false;
    active = true;
    ready = false;
    synced = emptySynced();

    loadingIndex = Object.create(null);
    COLLECTIONS.forEach(function (collection) {
      var index = new Map();
      getData()[collection].forEach(function (entity) { index.set(entity.id, entity); });
      loadingIndex[collection] = index;
    });
    COLLECTIONS.forEach(function (collection) {
      var ref = root.child(collection);
      listen(ref, 'child_added', function (snap) { applyEntity(collection, snap); });
      listen(ref, 'child_changed', function (snap) { applyEntity(collection, snap); });
      listen(ref, 'child_removed', function (snap) { removeEntity(collection, snap.key); });
    });

    var photoRef = root.child('photos');
    listen(photoRef, 'child_added', function (snap) { applyPhoto(snap.key, snap.val()); });
    listen(photoRef, 'child_changed', function (snap) { applyPhoto(snap.key, snap.val()); });
    listen(photoRef, 'child_removed', function (snap) { applyPhoto(snap.key, ''); });

    listen(db.ref('.info/connected'), 'value', function (snap) {
      connected = !!snap.val();
      handlers.onStatus(connected ? 'online' : 'offline');
    });

    var refs = COLLECTIONS.map(function (collection) { return root.child(collection); }).concat([photoRef]);
    Promise.all(refs.map(function (ref) { return ref.once('value'); })).then(function () {
      if (!active || ticket !== session || listenerFailed) return;
      COLLECTIONS.forEach(function (collection) { sortList(getData()[collection]); });
      loadingIndex = null;
      ready = true;
      handlers.onReady(isCloudEmpty());
    }).catch(err => failSync(ticket, err));
  }

  function stopListening() {
    for (const { ref, event, callback } of attached) ref.off(event, callback);
    attached = [];
    clearTimeout(changeTimer);
    changeTimer = null;
    loadingIndex = null;
    connected = false;
  }

  function detach() {
    stopListening();
    session += 1;
    revision += 1;
    active = false;
    ready = false;
    synced = emptySynced();
    clearLocalCache();
  }

  function restoreView() {
    var data = createEmptyData();
    COLLECTIONS.forEach(function (key) {
      data[key] = Object.keys(synced[key]).sort().map(function (id) {
        var row = clone(synced[key][id]);
        row.id = id;
        if (synced.photos[id]) row.photo = synced.photos[id];
        return row;
      });
    });
    cachedData = data;
  }

  function start(config, callbacks) {
    Object.keys(callbacks || {}).forEach(function (key) {
      handlers[key] = callbacks[key];
    });
    if (typeof firebase === 'undefined') return false;
    firebase.initializeApp(config);
    auth = firebase.auth();
    db = firebase.database();
    root = db.ref(ROOT_PATH);
    auth.onAuthStateChanged(function (user) {
      var id = user && (user.uid || user.email);
      if (active && user && id === userId) return;
      if (active && user) {
        detach();
        handlers.onSignedOut();
      }
      userId = id;
      if (user) {
        handlers.onSignedIn(user);
        attach();
      } else {
        detach();
        handlers.onSignedOut();
      }
    });
    return true;
  }

  return {
    start,
    push,
    saleExists: async function (id) {
      var ticket = session;
      if (!active || !connected || !ready) throw new Error('offline');
      var snap = await root.child('transactions').child(id).get();
      if (!active || !connected || !ready || session !== ticket) throw new Error('session');
      return snap.exists();
    },
    pushRecord,
    pushSale,
    restoreView,
    session: function () { return session; },
    revision: function () { return revision; },
    canWrite: function () { return active && ready && connected; },
    isReady: function () { return active && ready; },
    signIn: function (email, password) { return auth.signInWithEmailAndPassword(email, password); },
    signOut: function () { return auth.signOut(); }
  };
}());
