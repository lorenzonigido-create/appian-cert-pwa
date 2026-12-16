/* KP Academy service worker — generato da tools/build_content.py, non modificare sw.js a mano.
   Ogni rilascio cambia VERSION: il browser vede un sw.js diverso, installa la nuova versione
   e l'app mostra l'avviso "Nuova versione disponibile". */
const VERSION = '2026.12.16-6287d907';
const SEC = 2;   // livello di sicurezza (tools/livello-sicurezza.txt): se sale, l'app si aggiorna da sola
const PREFIX = 'appianpath-';
const CACHE = PREFIX + VERSION;
const FONT_CACHE = 'appianpath-fonts';
const ASSETS = ["./", "./index.html", "./content.js", "./config.js", "./cloud.js", "./demo.js", "./theme.css", "./brand/kp-logo.svg", "./fonts/plus-jakarta-sans-latin.woff2", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener('install', function (e) {
  // cache: 'reload' evita di precaricare copie vecchie dalla cache HTTP del browser
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    // Cancella le cache delle versioni precedenti (anche quelle della vecchia app Admin separata, appianpath-admin-*)
    return Promise.all(keys.filter(function (k) {
      return k !== CACHE && k !== FONT_CACHE && k.indexOf(PREFIX) === 0;
    })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// Tocco sul promemoria: riporta in primo piano l'app se è aperta, altrimenti la apre
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (const c of cs) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('./');
  }));
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data && e.data.type === 'INFO' && e.ports && e.ports[0]) e.ports[0].postMessage({ version: VERSION, sec: SEC });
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
  // File dell'app: dalla cache della versione installata, altrimenti rete.
  // admin.js (area Admin) non è precaricato, così chi non è amministratore non lo scarica: la prima volta che
  // un amministratore lo apre viene salvato nella cache di questa versione e funziona poi anche offline.
  const lazy = /\/admin\.js$/.test(url.pathname);
  e.respondWith(caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (r) {
      if (lazy && r.ok) { const copy = r.clone(); caches.open(CACHE).then(function (c) { return c.put(req, copy); }); }
      return r;
    }).catch(function () {
      if (req.mode === 'navigate') return caches.match('./index.html');  // relativo alla cartella del service worker
      return Response.error();
    });
  }));
});
