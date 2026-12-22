'use strict';

var PRINT_PAGE_WIDTH_MM = 186;
var PRINT_PAGE_HEIGHT_MM = 273;
var PRINT_MIN_SCALE = 0.4;

function fitPrintDocument(root) {
  var doc = root.firstElementChild;
  if (!doc || !window.CSS || !CSS.supports || !CSS.supports('zoom', '1')) return;
  var pixelsPerMm = 96 / 25.4;
  var available = PRINT_PAGE_HEIGHT_MM * pixelsPerMm - 6;
  root.style.cssText = 'display: block; position: absolute; left: -10000px; top: 0; visibility: hidden; width: ' + Math.floor(PRINT_PAGE_WIDTH_MM * pixelsPerMm) + 'px';
  var scale = 1;
  var height = doc.getBoundingClientRect().height;
  for (var pass = 0; pass < 4 && height > available && scale > PRINT_MIN_SCALE; pass++) {
    scale = Math.max(PRINT_MIN_SCALE, scale * available / height * 0.98);
    doc.style.zoom = scale.toFixed(3);
    height = doc.getBoundingClientRect().height;
  }
  root.style.cssText = '';
}

function printDocument(html, fitOnePage) {
  var root = byId('printRoot');
  root.innerHTML = html;
  if (fitOnePage) fitPrintDocument(root);
  var cleanup = function () {
    root.innerHTML = '';
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  setTimeout(function () { window.print(); }, 80);
}
