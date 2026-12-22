'use strict';

function createCloudWrites(collections, model, getState) {
  const { emptySynced, clean, same, project } = model;
  const keys = collections.concat('photos');

  async function push(data, replace) {
    const { session: sessionId, root, synced } = getState();
    const before = emptySynced();
    for (const key of keys) Object.assign(before[key], synced[key]);
    const next = project(data);

    if (!replace) {
      Object.keys(before.photos).forEach(function (id) {
        const hasOwner = collections.some(key => before[key][id]);
        if (!hasOwner) next.photos[id] = before.photos[id];
      });
    }

    for (const key of keys) next[key] = Object.fromEntries(Object.entries(next[key]));

    function matchesSnapshot(current) {
      return keys.every(key => same(current[key] || {}, before[key]));
    }
    return transact(root, sessionId, function (current) {
      current = current || {};
      if (!matchesSnapshot(current)) return;
      keys.forEach(function (key) {
        if (Object.keys(next[key]).length) current[key] = next[key];
        else delete current[key];
      });
      return Object.keys(current).length ? current : null;
    });
  }

  function pushRecord(collection, row) {
    const { session, root, synced } = getState();
    const before = synced[collection][row.id];
    if (!before || !/^[A-Za-z0-9_-]+$/.test(row.id)) return false;
    const after = clean(row);
    return transact(root.child(collection).child(row.id), session, function (current) {
      if (same(current, before)) return after;
    });
  }

  async function transact(ref, sessionId, transform) {
    function validSession() {
      const { ready, active, session } = getState();
      return ready && active && sessionId === session;
    }

    const keepSynced = () => {};
    ref.on('value', keepSynced, function () {});
    try {
      await ref.once('value');
      if (!getState().connected || !validSession()) return false;
      const result = await ref.transaction(function (current) {
        if (validSession()) return transform(current);
      }, undefined, false);
      return validSession() && result.committed;
    } finally {
      ref.off('value', keepSynced);
    }
  }

  function pushSale(trx) {
    const { root, synced, session } = getState();
    const applySale = prepareSale(trx, synced, model);
    return applySale ? transact(root, session, applySale) : false;
  }

  return { push, pushRecord, pushSale };
}
