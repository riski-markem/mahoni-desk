'use strict';

const CACHE_NAME = 'kasir-mahoni-space-v4';
const NETWORK_TIMEOUT = 4000;
const SHELL = [
  './',
  'index.html',
  'css/style.css',
  'js/firebase-config.js',
  'js/storage.js',
  'js/cloud.js',
  'js/qrcode.js',
  'js/app.js',
  'manifest.webmanifest',
  'icons/icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(SHELL.map(function (path) {
        return new Request(path, { cache: 'reload' });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key !== CACHE_NAME;
      }).map(function (key) {
        return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function fromCache(request) {
  return caches.match(request, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return request.mode === 'navigate' ? caches.match('index.html') : undefined;
  });
}

function networkFirst(request) {
  return new Promise(function (resolve) {
    var settled = false;

    function finish(response) {
      if (settled) return;
      settled = true;
      resolve(response);
    }

    var timer = setTimeout(function () {
      fromCache(request).then(function (hit) {
        if (hit) finish(hit);
      });
    }, NETWORK_TIMEOUT);

    fetch(request).then(function (response) {
      clearTimeout(timer);
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          return cache.put(request, copy);
        });
      }
      finish(response);
    }).catch(function () {
      clearTimeout(timer);
      fromCache(request).then(function (hit) {
        finish(hit || Response.error());
      });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(networkFirst(request));
});

self.addEventListener('message', function (event) {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
