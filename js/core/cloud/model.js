'use strict';

function createCloudModel(collections) {
  function emptySynced() {
    const state = Object.create(null);
    collections.concat('photos').forEach(function (key) { state[key] = Object.create(null); });
    return state;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function clean(entity) {
    let fields = entity;
    if (entity.photo !== undefined) {
      fields = Object.assign(Object.create(null), entity);
      delete fields.photo;
    }
    const copy = clone(fields);
    delete copy.id;
    Object.keys(copy).forEach(function (key) {
      if (copy[key] === null) delete copy[key];
    });
    return copy;
  }

  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(function (key) {
      return Object.prototype.hasOwnProperty.call(b, key) && same(a[key], b[key]);
    });
  }

  function findById(list, id) {
    for (let i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return null;
  }

  function sortList(list) {
    list.sort(function (a, b) {
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
  }

  function project(data) {
    const snapshot = emptySynced();
    collections.forEach(function (key) {
      data[key].forEach(function (row) {
        if (!row.id || snapshot[key][row.id]) throw new Error('ID data tidak valid atau ganda.');
        snapshot[key][row.id] = clean(row);
        if (row.photo) snapshot.photos[row.id] = row.photo;
      });
    });
    return snapshot;
  }

  return { emptySynced, clone, clean, same, findById, sortList, project };
}
