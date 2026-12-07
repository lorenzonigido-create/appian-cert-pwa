/* AppianPath service worker — generato da tools/build_content.py, non modificare sw.js a mano.
   Ogni rilascio cambia VERSION: il browser vede un sw.js diverso, installa la nuova versione
   e l'app mostra l'avviso "Nuova versione disponibile". */
const VERSION = '2026.12.07-4b1a5157';
const CACHE = 'appianpath-' + VERSION;
const FONT_CACHE = 'appianpath-fonts';
const ASSETS = ["./", "./index.html", "./content.js", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener('install', function (e) {
  // cache: 'reload' evita di precaricare copie vecchie dalla cache HTTP del browser
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('appianpath-') === 0 && k !== CACHE && k !== FONT_CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Font Google: stale-while-revalidate, così l'app resta leggibile anche offline
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT_CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        const net = fetch(req).then(function (r) { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
    return;
  }
  // Tutto ciò che non è dell'app (Microsoft Graph, login, API) passa direttamente in rete
  if (url.origin !== self.location.origin) return;
  // File dell'app: dalla cache della versione installata, altrimenti rete
  e.respondWith(caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(function (hit) {
    if (hit) return hit;
    return fetch(req).catch(function () {
      if (req.mode === 'navigate') return caches.match('./index.html');
      return Response.error();
    });
  }));
});
