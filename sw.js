/* Zonder internet: laatste versie van de pagina. Het weer zelf bewaart app.js. */
var KOPIE = 'ochtend-1';
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(KOPIE).then(function (c) {
    return c.addAll(['./', 'index.html', 'logica.js', 'app.js', 'manifest.json', 'icoon.png']);
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || e.request.url.indexOf(self.registration.scope) !== 0) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(function (r) {
    if (r.ok) { var k = r.clone(); caches.open(KOPIE).then(function (c) { c.put(e.request, k); }); }
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
