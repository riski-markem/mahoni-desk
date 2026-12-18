'use strict';

var cloud = (function () {
  var ROOT_PATH = 'mahoniSpace';
  var COLLECTIONS = ['shifts', 'cooperativeProducts', 'consignmentItems', 'transactions', 'members', 'settings'];
  var COUNTER_FIELDS = ['stock', 'soldQty'];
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
  var synced = emptySynced();
  var active = false;
  var ready = false;
  var changeTimer = null;

  function emptySynced() {
    return { shifts: {}, cooperativeProducts: {}, consignmentItems: {}, transactions: {}, members: {}, settings: {}, photos: {} };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function clean(entity) {
    var copy = clone(entity);
    delete copy.id;
    delete copy.photo;
    Object.keys(copy).forEach(function (key) {
      if (copy[key] === null) delete copy[key];
    });
    return copy;
  }

  function same(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  function findById(list, id) {
    for (var i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return null;
  }

  function sortList(list) {
    list.sort(function (a, b) {
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
  }

  function scheduleChange() {
    if (changeTimer) return;
    changeTimer = setTimeout(function () {
      changeTimer = null;
      handlers.onChange();
    }, CHANGE_DELAY);
  }

  function listen(ref, event, callback) {
    ref.on(event, callback, function (err) {
      handlers.onError(err);
    });
    attached.push({ ref: ref, event: event, callback: callback });
  }

  function applyEntity(collection, snap) {
    var value = snap.val();
    if (!value || typeof value !== 'object') return;
    var id = snap.key;
    var fresh = clone(value);
    fresh.id = id;
    if (synced.photos[id]) fresh.photo = synced.photos[id];
    synced[collection][id] = clone(value);

    var list = getData()[collection];
    var existing = findById(list, id);
    if (existing) {
      Object.keys(existing).forEach(function (key) { delete existing[key]; });
      Object.assign(existing, fresh);
    } else {
      list.push(fresh);
      if (ready) sortList(list);
    }
    scheduleChange();
  }

  function removeEntity(collection, id) {
    var list = getData()[collection];
    for (var i = list.length - 1; i >= 0; i -= 1) {
      if (list[i] && list[i].id === id) list.splice(i, 1);
    }
    delete synced[collection][id];
    delete synced.photos[id];
    scheduleChange();
  }

  function applyPhoto(id, value) {
    if (value) synced.photos[id] = value;
    else delete synced.photos[id];
    ['cooperativeProducts', 'consignmentItems', 'members'].forEach(function (collection) {
      var entity = findById(getData()[collection], id);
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
    active = true;
    ready = false;
    synced = emptySynced();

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
      handlers.onStatus(snap.val() ? 'online' : 'offline');
    });

    var refs = COLLECTIONS.map(function (collection) { return root.child(collection); }).concat([photoRef]);
    Promise.all(refs.map(function (ref) { return ref.once('value'); })).then(function () {
      if (!active) return;
      COLLECTIONS.forEach(function (collection) { sortList(getData()[collection]); });
      ready = true;
      handlers.onReady(isCloudEmpty());
    }).catch(function (err) {
      handlers.onError(err);
    });
  }

  function detach() {
    attached.forEach(function (entry) {
      entry.ref.off(entry.event, entry.callback);
    });
    attached = [];
    active = false;
    ready = false;
    synced = emptySynced();
    clearLocalCache();
  }

  function push(data) {
    if (!active || !ready) return false;
    var updates = {};
    var increment = firebase.database.ServerValue.increment;

    COLLECTIONS.forEach(function (collection) {
      var seen = {};
      (data[collection] || []).forEach(function (entity) {
        if (!entity || !entity.id) return;
        var id = entity.id;
        var base = collection + '/' + id;
        var now = clean(entity);
        var before = synced[collection][id];
        seen[id] = true;

        if (!before) {
          updates[base] = now;
        } else {
          Object.keys(now).forEach(function (key) {
            if (same(now[key], before[key])) return;
            if (COUNTER_FIELDS.indexOf(key) !== -1 && typeof now[key] === 'number' && typeof before[key] === 'number') {
              updates[base + '/' + key] = increment(now[key] - before[key]);
            } else {
              updates[base + '/' + key] = now[key];
            }
          });
          Object.keys(before).forEach(function (key) {
            if (!(key in now)) updates[base + '/' + key] = null;
          });
        }
        synced[collection][id] = now;

        var photo = typeof entity.photo === 'string' ? entity.photo : '';
        if (photo !== (synced.photos[id] || '')) {
          updates['photos/' + id] = photo || null;
          if (photo) synced.photos[id] = photo;
          else delete synced.photos[id];
        }
      });

      Object.keys(synced[collection]).forEach(function (id) {
        if (seen[id]) return;
        updates[collection + '/' + id] = null;
        updates['photos/' + id] = null;
        delete synced[collection][id];
        delete synced.photos[id];
      });
    });

    if (Object.keys(updates).length) {
      root.update(updates).catch(function (err) {
        handlers.onError(err);
      });
    }
    return true;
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
      if (user) {
        attach();
        handlers.onSignedIn(user);
      } else {
        detach();
        handlers.onSignedOut();
      }
    });
    return true;
  }

  return {
    start: start,
    push: push,
    isReady: function () { return active && ready; },
    signIn: function (email, password) { return auth.signInWithEmailAndPassword(email, password); },
    signOut: function () { return auth.signOut(); }
  };
}());
