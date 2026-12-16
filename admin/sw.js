/* Service worker della vecchia app separata "KP Academy Admin" (cartella admin/), ora sostituita dalla sezione
   Admin dentro l'app. Chi l'aveva installata riceve questo file al prossimo controllo degli aggiornamenti:
   cancella le cache appianpath-admin-*, si disinstalla e porta le finestre aperte all'app. Non va rigenerato. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('appianpath-admin-') === 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.registration.unregister(); })
    .then(function () { return self.clients.matchAll({ type: 'window' }); })
    .then(function (cs) { cs.forEach(function (c) { c.navigate(new URL('../index.html#admin', self.registration.scope).href).catch(function () {}); }); }));
});
