/* офлайн: ядро игры кэшируется сразу, модели и библиотеки — при первой загрузке */
var V = 'kzd-v5', CORE = ['./', 'index.html', 'manifest.webmanifest', 'js/physics.js', 'js/cars.js', 'js/city.js', 'js/audio.js', 'js/main.js', 'fonts/plate-font.woff2', 'img/logo.svg', 'img/icon-192.png', 'js/sgu.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var u = new URL(e.request.url), core = u.origin === location.origin && !/\/(models|hazard)\//.test(u.pathname);
  // своё ядро: сначала сеть (чтобы обновления приходили сразу), без сети — кэш. модели и библиотеки: сначала кэш
  if (core) e.respondWith(fetch(e.request).then(function (r) { var c = r.clone(); caches.open(V).then(function (ca) { ca.put(e.request, c); }); return r; }).catch(function () { return caches.match(e.request); }));
  else e.respondWith(caches.match(e.request).then(function (m) { return m || fetch(e.request).then(function (r) { if (r.ok || r.type === 'opaque') { var c = r.clone(); caches.open(V).then(function (ca) { ca.put(e.request, c); }); } return r; }); }));
});
