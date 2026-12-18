'use strict';

var STORAGE_KEY = 'mahoniDesk.data.v1';
var STORAGE_VERSION = 1;

var memoryFallback = null;
var cachedData = null;

function createEmptyData() {
  return {
    version: STORAGE_VERSION,
    shifts: [],
    cooperativeProducts: [],
    consignmentItems: [],
    transactions: []
  };
}

function normalizeData(raw) {
  var base = createEmptyData();
  if (!raw || typeof raw !== 'object') return base;
  ['shifts', 'cooperativeProducts', 'consignmentItems', 'transactions'].forEach(function (key) {
    base[key] = Array.isArray(raw[key]) ? raw[key] : [];
  });
  return base;
}

function readRaw() {
  try {
    var text = window.localStorage.getItem(STORAGE_KEY);
    return text ? JSON.parse(text) : null;
  } catch (err) {
    return memoryFallback ? JSON.parse(memoryFallback) : null;
  }
}

function writeRaw(data) {
  var text = JSON.stringify(data);
  try {
    window.localStorage.setItem(STORAGE_KEY, text);
    memoryFallback = null;
    return true;
  } catch (err) {
    memoryFallback = text;
    return false;
  }
}

function loadData() {
  cachedData = normalizeData(readRaw());
  return cachedData;
}

function getData() {
  return cachedData || loadData();
}

function saveData(data) {
  cachedData = normalizeData(data || cachedData);
  return writeRaw(cachedData);
}

function updateData(mutator) {
  var data = getData();
  var result = mutator(data);
  var persisted = saveData(data);
  return { result: result, persisted: persisted };
}

function pad(value, size) {
  var text = String(value);
  while (text.length < size) text = '0' + text;
  return text;
}

function generateId(prefix, list) {
  var highest = 0;
  var matcher = new RegExp('^' + prefix + '-(\\d+)$');
  (list || []).forEach(function (item) {
    var found = matcher.exec(item && item.id);
    if (found) highest = Math.max(highest, parseInt(found[1], 10));
  });
  return prefix + '-' + pad(highest + 1, 3);
}

function toLocalISO(date) {
  var d = date || new Date();
  var offset = -d.getTimezoneOffset();
  var sign = offset >= 0 ? '+' : '-';
  var abs = Math.abs(offset);
  return (
    d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2) +
    'T' + pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2) + ':' + pad(d.getSeconds(), 2) +
    sign + pad(Math.floor(abs / 60), 2) + ':' + pad(abs % 60, 2)
  );
}

function generateShiftId(shiftNumber, date) {
  var d = date || new Date();
  var stamp = d.getFullYear() + pad(d.getMonth() + 1, 2) + pad(d.getDate(), 2);
  return 'SHF-' + stamp + '-' + shiftNumber;
}

function formatRupiah(value) {
  var number = Math.round(Number(value) || 0);
  var negative = number < 0;
  var digits = String(Math.abs(number)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (negative ? '-Rp ' : 'Rp ') + digits;
}

function triggerDownload(filename, content, mimeType) {
  var blob = new Blob([content], { type: mimeType });
  var url = URL.createObjectURL(blob);
  var link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

function timestampForFilename() {
  var d = new Date();
  return d.getFullYear() + pad(d.getMonth() + 1, 2) + pad(d.getDate(), 2) + '-' + pad(d.getHours(), 2) + pad(d.getMinutes(), 2);
}

function exportBackupJSON() {
  var payload = JSON.stringify(getData(), null, 2);
  triggerDownload('kasir-mahoni-space-backup-' + timestampForFilename() + '.json', payload, 'application/json');
}

function importBackupFile(file) {
  return new Promise(function (resolve, reject) {
    if (!file) {
      reject(new Error('File belum dipilih.'));
      return;
    }
    var reader = new FileReader();
    reader.onerror = function () { reject(new Error('File tidak bisa dibaca.')); };
    reader.onload = function () {
      var parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch (err) {
        reject(new Error('Format file bukan JSON yang valid.'));
        return;
      }
      var hasKnownKey = ['shifts', 'cooperativeProducts', 'consignmentItems', 'transactions'].some(function (key) {
        return Array.isArray(parsed && parsed[key]);
      });
      if (!hasKnownKey) {
        reject(new Error('File bukan backup Kasir Mahoni Space.'));
        return;
      }
      saveData(normalizeData(parsed));
      resolve(getData());
    };
    reader.readAsText(file);
  });
}

function csvEscape(value) {
  var text = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function exportCSV(filename, headers, rows) {
  var lines = [headers.map(csvEscape).join(',')];
  rows.forEach(function (row) {
    lines.push(row.map(csvEscape).join(','));
  });
  triggerDownload(filename, '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
}

function resetAllData() {
  cachedData = createEmptyData();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    memoryFallback = null;
  }
  return cachedData;
}

loadData();
