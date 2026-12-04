/* Офлайн-режим: приложение открывается и без интернета.
   С версии 2.0 сайт закрыт паролем: index.html на сервере зашифрован, всё приложение внутри него,
   отдельных js с данными больше нет. Кэшируется только то, что лежит на сервере (зашифрованная страница,
   иконки, шрифты), поэтому в кэше телефона нет открытой копии.
   При смене VERSION старые кэши (в том числе открытые версии до 2.0 с js-файлами) удаляются целиком.
   При каждом обновлении сайта меняйте VERSION, чтобы телефоны подхватили новые файлы. */
var VERSION = 'svf-test-2.3.0';
var SHELL = [
    './',
    'manifest.webmanifest',
    'icons/apple-touch-icon.png',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon.svg',
    'fonts/cormorant-garamond-cyrillic-400-italic.woff2',
    'fonts/cormorant-garamond-cyrillic-400-normal.woff2',
    'fonts/cormorant-garamond-cyrillic-500-normal.woff2',
    'fonts/cormorant-garamond-latin-400-italic.woff2',
    'fonts/cormorant-garamond-latin-400-normal.woff2',
    'fonts/cormorant-garamond-latin-500-normal.woff2',
    'fonts/jost-cyrillic-300-normal.woff2',
    'fonts/jost-cyrillic-400-normal.woff2',
    'fonts/jost-cyrillic-500-normal.woff2',
    'fonts/jost-latin-300-normal.woff2',
    'fonts/jost-latin-400-normal.woff2',
    'fonts/jost-latin-500-normal.woff2'
];

self.addEventListener('install', function (e) {
  // cache: 'reload' — мимо HTTP-кэша браузера, чтобы не положить в новый кэш старую открытую страницу.
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  var hadOpen = false;
  e.waitUntil(caches.keys().then(function (keys) {
    // Кэши версий 1.x — от открытой версии сайта, до пароля.
    hadOpen = keys.some(function (k) { return /^svf-(test-)?1\./.test(k); });
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }).then(function () {
    if (!hadOpen) return;
    // Окна, открытые ещё старой открытой версией, перезагружаем: они покажут вход по паролю.
    return self.clients.matchAll({ type: 'window' }).then(function (list) {
      list.forEach(function (c) { if (c.navigate) c.navigate(c.url).catch(function () {}); });
    });
  }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  // Общая семейная база и всё чужое идут мимо кэша.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Страница: сначала сеть (свежая версия), без сети — из кэша.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(function (r) {
      if (r && r.ok) { var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put('./', copy); }); }
      return r;
    }).catch(function () { return caches.match('./'); }));
    return;
  }
  // Иконки и шрифты: из кэша, в фоне обновляем.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    var net = fetch(req).then(function (r) {
      if (r && r.ok) { var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return r;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
