'use strict';

const PREFIX = 'kasir-mahoni-space:' + self.registration.scope + ':';
const CACHE_NAME = PREFIX + 'v31';
const SHELL = [
  './',
  'index.html', 'css/desk.css', 'js/components/desk.js', 'icons/menu.png',
  'css/base.css',
  'css/layout.css',
  'css/components.css',
  'css/catalog/layout.css',
  'css/catalog/items.css',
  'css/media-badges.css',
  'css/cart-payment/cart.css',
  'css/cart-payment/payment.css',
  'css/auth-sheet.css',
  'css/inventory.css',
  'css/reports.css',
  'css/navigation-modal.css',
  'css/responsive/base-tablet.css',
  'css/responsive/desktop.css',
  'css/responsive/compact-motion.css',
  'css/print-layout.css',
  'css/subviews.css',
  'css/members/controls.css',
  'css/members/card.css',
  'css/print-documents/document.css',
  'css/print-documents/signatures-summary.css',
  'js/views/mount.js',
  'js/views/dashboard.js',
  'js/views/kasir.js',
  'js/views/titipan.js',
  'js/views/stok.js',
  'js/views/member.js',
  'js/views/laporan.js',
  'js/views/pembayaran.js',
  'js/core/firebase-config.js',
  'js/core/config.js',
  'js/core/state.js',
  'js/core/storage.js',
  'js/core/cloud/model.js',
  'js/core/cloud/sale.js',
  'js/core/cloud/writes.js',
  'js/core/cloud/session.js',
  'js/vendor/qrcode.js',
  'js/vendor/qrcode.LICENSE.txt',
  'js/utils/helpers.js',
  'js/utils/money.js',
  'js/utils/photo.js',
  'js/utils/export/download.js',
  'js/utils/export/zip.js',
  'js/utils/export/worksheet.js',
  'js/utils/export/workbook.js',
  'js/components/ui.js',
  'js/components/templates.js',
  'js/components/navigation.js',
  'js/features/auth.js',
  'js/features/backup.js',
  'js/features/cart.js',
  'js/features/catalog.js',
  'js/features/consignment/core.js',
  'js/features/consignment/form.js',
  'js/features/consignment/render.js',
  'js/features/consignment/settlement.js',
  'js/features/debt/core.js',
  'js/features/debt/render.js',
  'js/features/debt/payment.js',
  'js/features/debt/history.js',
  'js/features/debt/salary.js',
  'js/features/debt/limit.js',
  'js/features/inventory.js',
  'js/features/product-import.js',
  'js/features/member-import.js',
  'js/features/members/form.js',
  'js/features/members/list.js',
  'js/features/payment/pending.js',
  'js/features/payment/sheet.js',
  'js/features/payment/checkout.js',
  'js/features/payment/member.js',
  'js/features/pin.js',
  'js/features/print/document.js',
  'js/features/print/statement.js',
  'js/features/print/member-card.js',
  'js/features/pwa.js',
  'js/features/reports/render.js',
  'js/features/reports/sales.js',
  'js/features/reports/debt.js',
  'js/features/reports/consignment.js',
  'js/features/reports/monthly-data.js',
  'js/features/reports/monthly-output.js',
  'js/features/shift/totals.js',
  'js/features/shift/open.js',
  'js/features/shift/handover.js',
  'js/features/shift/close.js',
  'js/features/shift/report-range.js',
  'js/app.js',
  'manifest.webmanifest',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/logo-koperasi.jpg'
];

const assets = new Set(SHELL.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    cache.addAll(Array.from(assets, url => new Request(url, { cache: 'reload' })))
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE_NAME) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (!assets.has(url.href)) return;
  event.respondWith((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      const hit = await cache.match(url.href);
      if (hit) return hit;
    } catch (err) {
    }
    return fetch(request);
  })());
});
