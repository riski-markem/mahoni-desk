'use strict';

function triggerDownload(filename, content, mimeType) {
  var blob = new Blob(Array.isArray(content) ? content : [content], { type: mimeType });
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
  return dateStamp(d) + '-' + pad(d.getHours(), 2) + pad(d.getMinutes(), 2);
}

var XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
