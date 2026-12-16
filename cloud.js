/* KP Academy — accesso Microsoft 365 e Microsoft Graph, senza librerie.
   Usato sia dall'app (index.html) sia da KP Academy Admin (admin/index.html).
   - Login: OAuth 2.0 authorization code + PKCE per Single-Page Application (Entra ID, piattaforma "SPA").
     Nessun client secret. Il refresh token SPA dura 24 ore: dopo, si rifà il login con prompt=none
     (di solito senza che l'utente veda nulla).
   Permessi delegati minimi: Files.ReadWrite.AppFolder (solo la cartella dell'app nel OneDrive dell'utente,
   "App/KP Academy") e Sites.Selected (solo il sito SharePoint a cui l'amministratore IT ha dato accesso all'app).
   Tutti i dati sono separati per percorso (course = id del percorso, es. 'acd'):
   - OneDrive personale, cartella dell'app: progressi/<course>.json (progressi completi dell'utente).
   - Sito SharePoint: elenco KPAcademy_Utenti (riepilogo per l'admin, un elemento per utente e percorso,
     colonne Title = indirizzo, Percorso, Nome, Dati), cartella KPAcademy/community/<course>/ (un file JSON
     per autore con le domande condivise; scrivibile da tutti) e cartella KPAcademy/admin/ (sola lettura per chi
     non è amministratore: assegnazioni.json con gruppi e percorsi assegnati, moderazione-<course>.json con le
     domande nascoste).
   Sicurezza: nessun dato letto da SharePoint è considerato affidabile solo perché sta nel file. Autore e
   proprietario si prendono dai metadati di Microsoft (createdBy / lastModifiedBy), che l'utente non può falsificare. */
(function () {
  'use strict';
  var CFG = window.APPIANPATH_CONFIG || {};
  var AUTH_KEY = 'apc_auth', PKCE_KEY = 'apc_pkce', SITE_KEY = 'apc_site', ITEM_KEY = 'apc_spitems', SILENT_KEY = 'apc_silent';
  // spScope: 'Sites.Selected' (consigliato: solo il sito di KP Academy) oppure 'Sites.ReadWrite.All' (tutti i siti
  // a cui l'utente ha accesso) se l'IT non vuole concedere l'accesso al singolo sito.
  var SP_SCOPE = /^Sites\.(Selected|ReadWrite\.All)$/.test(CFG.spScope || '') ? CFG.spScope : 'Sites.Selected';
  var SCOPES = 'openid profile offline_access User.Read Files.ReadWrite.AppFolder ' + SP_SCOPE;
  var APP_ROOT = '/me/drive/special/approot';   // cartella dell'app nel OneDrive dell'utente (App/<nome registrazione>)
  var GRAPH = 'https://graph.microsoft.com/v1.0';

  function configured() {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(CFG.clientId || '') && !!CFG.tenantId;
  }
  function spConfigured() { return configured() && !!CFG.spHost && !!CFG.spSitePath; }
  function authority() { return 'https://login.microsoftonline.com/' + encodeURIComponent(CFG.tenantId) + '/oauth2/v2.0/'; }
  // URI di reindirizzamento = cartella dell'app (da registrare in Entra ID come piattaforma SPA)
  function redirectUri() { return location.origin + location.pathname.replace(/index\.html$/, ''); }

  // ── utilità ──
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function b64url(bytes) {
    var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function rnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a); }
  function sha256(str) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (b) { return b64url(new Uint8Array(b)); }); }
  function jwtClaims(t) {
    try {
      var p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      while (p.length % 4) p += '=';
      var bin = atob(p), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) { return {}; }
  }
  // Impronta breve e stabile di un testo (FNV-1a 32 bit): identifica le domande negli errori.
  function hash(s) {
    var h = 0x811c9dc5; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
  }
  function err(code, msg, status) { var e = new Error(msg || code); e.code = code; e.status = status; return e; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // ── sessione ──
  function auth() { return lsGet(AUTH_KEY); }
  function account() { var a = auth(); return a && a.acct ? a.acct : null; }
  function signedIn() { var a = auth(); return !!(a && a.rt); }
  function expired() { var a = auth(); return !!(a && a.expired); }

  function login(opts) {
    opts = opts || {};
    if (!configured()) return Promise.reject(err('not_configured', 'Login non configurato'));
    var verifier = rnd(32), state = rnd(16);
    return sha256(verifier).then(function (challenge) {
      lsSet(PKCE_KEY, { v: verifier, s: state, t: Date.now(), silent: !!opts.silent });
      var p = new URLSearchParams({
        client_id: CFG.clientId, response_type: 'code', redirect_uri: redirectUri(), response_mode: 'query',
        scope: SCOPES, state: state, code_challenge: challenge, code_challenge_method: 'S256'
      });
      if (opts.silent) p.set('prompt', 'none');
      else p.set('prompt', 'select_account');
      var hint = opts.loginHint || (account() && account().upn);
      if (hint) p.set('login_hint', hint);
      location.assign(authority() + 'authorize?' + p.toString());
    });
  }

  // Login silenzioso quando il refresh token è scaduto (al massimo una volta ogni 10 minuti).
  function trySilentLogin() {
    if (!configured() || !expired() || !navigator.onLine) return false;
    var last = lsGet(SILENT_KEY) || 0;
    if (Date.now() - last < 600000) return false;
    lsSet(SILENT_KEY, Date.now());
    login({ silent: true });
    return true;
  }

  function saveTokens(j, prev) {
    var claims = j.id_token ? jwtClaims(j.id_token) : {};
    var acct = (prev && prev.acct) || {};
    // roles = ruoli dell'app assegnati in Entra ID (Applicazioni aziendali → Utenti e gruppi), es. ['Admin']
    if (claims.oid) acct = { oid: claims.oid, tid: claims.tid, name: claims.name || claims.preferred_username || '', upn: (claims.preferred_username || '').toLowerCase(), roles: Array.isArray(claims.roles) ? claims.roles.map(String) : [] };
    var a = { at: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000, rt: j.refresh_token || (prev && prev.rt), acct: acct };
    lsSet(AUTH_KEY, a);
    lsSet(SILENT_KEY, null);
    return a;
  }

  function tokenRequest(params) {
    params.client_id = CFG.clientId;
    params.scope = SCOPES;
    return fetch(authority() + 'token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString()
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j.access_token) throw err(j.error || 'token_error', j.error_description || ('HTTP ' + r.status), r.status);
        return j;
      });
    });
  }

  // Da chiamare all'avvio: completa il login se l'URL contiene ?code=… oppure ?error=…
  // Restituisce { done:true } se ha completato un login, { error } se Microsoft ha restituito un errore, null altrimenti.
  function handleRedirect() {
    var q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return Promise.resolve(null);
    var pk = lsGet(PKCE_KEY); lsSet(PKCE_KEY, null);
    history.replaceState(null, '', redirectUri() + location.hash);
    if (q.has('error')) {
      // Un errore conta solo se risponde a un login partito da qui (stesso state): un link preparato da altri con
      // ?error=…&error_description=… non deve far comparire nell'app un messaggio scritto da loro.
      if (!pk || pk.s !== q.get('state')) return Promise.resolve(null);
      return Promise.resolve({ error: q.get('error'), description: q.get('error_description') || '', silent: !!pk.silent });
    }
    if (!pk || pk.s !== q.get('state')) return Promise.resolve({ error: 'state_mismatch', description: 'Risposta di login non attesa: riprova.' });
    // Un login lasciato a metà vale al massimo 10 minuti
    if (!(Date.now() - (pk.t || 0) < 600000)) return Promise.resolve({ error: 'login_expired', description: 'Login scaduto: riprova.' });
    return tokenRequest({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri(), code_verifier: pk.v })
      .then(function (j) {
        var prev = auth();
        var a = saveTokens(j, null);
        // Account diverso da quello precedente: le cache legate all'utente non valgono più
        if (prev && prev.acct && a.acct && prev.acct.oid !== a.acct.oid) { lsSet(ITEM_KEY, null); }
        return { done: true, account: a.acct, switched: !!(prev && prev.acct && prev.acct.oid && prev.acct.oid !== a.acct.oid) };
      })
      .catch(function (e) { return { error: e.code || 'token_error', description: e.message }; });
  }

  var refreshing = null;
  function getToken(force) {
    var a = auth();
    if (!a || !a.rt) return Promise.reject(err('signed_out', 'Accesso non effettuato'));
    if (a.expired) return Promise.reject(err('expired', 'Sessione scaduta'));
    if (!force && a.at && a.exp - 120000 > Date.now()) return Promise.resolve(a.at);
    if (!refreshing) {
      refreshing = tokenRequest({ grant_type: 'refresh_token', refresh_token: a.rt })
        .then(function (j) { return saveTokens(j, a).at; })
        .catch(function (e) {
          // invalid_grant / interaction_required: refresh token scaduto (24 h per le SPA) o revocato
          if (e.status === 400 || e.status === 401) { a.expired = true; lsSet(AUTH_KEY, a); throw err('expired', 'Sessione scaduta'); }
          throw e.code ? e : err('offline', 'Rete non disponibile');
        })
        .then(function (t) { refreshing = null; return t; }, function (e) { refreshing = null; throw e; });
    }
    return refreshing;
  }

  function logout() { [AUTH_KEY, PKCE_KEY, ITEM_KEY, SILENT_KEY, SITE_KEY].forEach(function (k) { lsSet(k, null); }); }
  // Chiude anche la sessione Microsoft in questo browser (per i PC condivisi) e torna all'app.
  function endMicrosoftSession(hint) {
    hint = hint || (account() && account().upn);
    logout();
    if (!configured()) return;
    var p = new URLSearchParams({ post_logout_redirect_uri: redirectUri() });
    if (hint) p.set('logout_hint', hint);
    location.assign(authority() + 'logout?' + p.toString());
  }

  // ── Microsoft Graph ──
  // opts: { method, body (oggetto → JSON, stringa → testo), type, raw (restituisce Response), keepalive }
  function graph(path, opts, _try) {
    opts = opts || {}; _try = _try || 0;
    // Il token si manda solo a Microsoft Graph: un indirizzo completo diverso (es. un nextLink manomesso) viene rifiutato.
    if (/^https?:/i.test(path) && path.indexOf(GRAPH + '/') !== 0) return Promise.reject(err('bad_url', 'Indirizzo non di Microsoft Graph: ' + path.slice(0, 60)));
    return getToken(_try === 1).then(function (tok) {
      var h = { Authorization: 'Bearer ' + tok };
      Object.keys(opts.headers || {}).forEach(function (k) { h[k] = opts.headers[k]; });
      var body = opts.body;
      if (body !== undefined && typeof body !== 'string') { body = JSON.stringify(body); h['Content-Type'] = 'application/json'; }
      else if (body !== undefined) h['Content-Type'] = opts.type || 'application/json';
      return fetch(path.indexOf(GRAPH + '/') === 0 ? path : GRAPH + path, { method: opts.method || 'GET', headers: h, body: body, keepalive: !!opts.keepalive })
        .catch(function () { throw err('offline', 'Rete non disponibile'); });
    }).then(function (r) {
      if (r.status === 401 && _try === 0) return graph(path, opts, 1);
      if ((r.status === 429 || r.status === 503 || r.status === 504) && _try < 3) {
        var wait = Math.min(30, Number(r.headers.get('Retry-After')) || (2 << _try)) * 1000;
        return sleep(wait).then(function () { return graph(path, opts, _try + 2); });
      }
      if (opts.raw) return r;
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          var e = j.error || {}; throw err(e.code || 'http_' + r.status, (e.message || ('HTTP ' + r.status)) + ' [' + (opts.method || 'GET') + ' ' + path.split('?')[0] + ']', r.status);
        });
      }
      if (r.status === 204) return null;
      var ct = r.headers.get('Content-Type') || '';
      return ct.indexOf('json') >= 0 ? r.json() : r.text();
    });
  }
  function encPath(p) { return p.split('/').map(encodeURIComponent).join('/'); }

  // root = cartella di partenza: APP_ROOT (OneDrive, cartella dell'app) o '/sites/{id}/drive/root' (SharePoint).
  function itemUrl(root, path, tail) { return root + ':/' + encPath(path) + ':' + (tail || ''); }
  // Legge un file JSON; null se non esiste.
  function readJson(root, path) {
    return graph(itemUrl(root, path, '/content'), { raw: true }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw err('http_' + r.status, 'Lettura di ' + path + ' non riuscita (HTTP ' + r.status + ')', r.status);
      return r.text().then(function (t) { try { return JSON.parse(t); } catch (e) { throw err('bad_json', path + ' non è un JSON valido'); } });
    });
  }
  // Crea le cartelle mancanti di un percorso (ignora quelle già esistenti).
  function ensureFolders(root, folderPath) {
    var parts = folderPath.split('/').filter(Boolean), chain = Promise.resolve(), cur = '';
    parts.forEach(function (name) {
      var parent = cur; cur = cur ? cur + '/' + name : name;
      chain = chain.then(function () {
        var url = parent ? itemUrl(root, parent, '/children') : root + '/children';
        return graph(url, { method: 'POST', body: { name: name, folder: {}, '@microsoft.graph.conflictBehavior': 'fail' } })
          .catch(function (e) { if (e.status !== 409) throw e; });
      });
    });
    return chain;
  }
  // Scrive (o sostituisce) un file JSON; crea le cartelle se mancano.
  function writeJson(root, path, obj, opts) {
    var url = itemUrl(root, path, '/content');
    var body = JSON.stringify(obj);
    var put = function () { return graph(url, { method: 'PUT', body: body, type: 'application/json', keepalive: opts && opts.keepalive && body.length < 60000 }); };
    return put().catch(function (e) {
      if (e.status !== 404 && e.status !== 409) throw e;
      var dir = path.split('/').slice(0, -1).join('/');
      return ensureFolders(root, dir).then(put);
    });
  }

  // File modificati da più amministratori (assegnazioni, moderazione): si legge anche la versione (eTag) e si scrive
  // solo se nel frattempo nessuno l'ha cambiato (If-Match). Se è cambiato: errore 'conflict', chi chiama rilegge e riprova.
  function readTagged(root, path) {
    return graph(itemUrl(root, path, '') + '?$select=id,eTag', { raw: true }).then(function (r) {
      if (r.status === 404) return { doc: null, etag: null };
      if (!r.ok) throw err('http_' + r.status, 'Lettura di ' + path + ' non riuscita (HTTP ' + r.status + ')', r.status);
      return r.json().then(function (m) { return readJson(root, path).then(function (doc) { return { doc: doc, etag: m.eTag || null }; }); });
    });
  }
  function writeTagged(root, path, obj) {
    var etag = obj && obj._etag, body = Object.assign({}, obj); delete body._etag;
    var url = itemUrl(root, path, '/content') + (etag ? '' : '?@microsoft.graph.conflictBehavior=fail');
    var put = function () { return graph(url, { method: 'PUT', body: JSON.stringify(body), type: 'application/json', headers: etag ? { 'If-Match': etag } : {} }); };
    return put().catch(function (e) {
      if (e.status === 409 || e.status === 412) throw err('conflict', 'Il file è stato modificato da un altro amministratore: riprova', e.status);
      if (e.status !== 404) throw e;
      return ensureFolders(root, path.split('/').slice(0, -1).join('/')).then(put);
    });
  }

  // ── OneDrive personale: progressi, un file per percorso ──
  function courseId(c) { if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(c || '')) throw err('bad_course', 'Percorso non valido: ' + c); return c; }
  function progressPath(course) { return (CFG.progressFolder || 'progressi') + '/' + courseId(course) + '.json'; }
  function readProgress(course) { return readJson(APP_ROOT, progressPath(course)); }
  function writeProgress(course, obj, opts) { return writeJson(APP_ROOT, progressPath(course), obj, opts); }

  // ── Sito SharePoint ──
  function siteId() {
    var key = CFG.spHost + CFG.spSitePath, c = lsGet(SITE_KEY);
    if (c && c.key === key) return Promise.resolve(c.id);
    var path = CFG.spSitePath.charAt(0) === '/' ? CFG.spSitePath : '/' + CFG.spSitePath;
    return graph('/sites/' + CFG.spHost + ':' + encPath(path)).then(function (s) { lsSet(SITE_KEY, { key: key, id: s.id }); return s.id; });
  }
  function siteRoot() { return siteId().then(function (id) { return '/sites/' + id + '/drive/root'; }); }
  function listBase() { return siteId().then(function (id) { return '/sites/' + id + '/lists/' + encodeURIComponent(CFG.usersList); }); }
  function pageAll(url, acc) {
    acc = acc || [];
    return graph(url).then(function (j) {
      acc = acc.concat(j.value || []);
      return j['@odata.nextLink'] ? pageAll(j['@odata.nextLink'], acc) : acc;
    });
  }

  // Riepilogo per l'admin: un elemento dell'elenco per utente e percorso (Title = indirizzo, Percorso, Nome, Dati = JSON).
  // L'elenco usa le autorizzazioni "solo elementi propri": ogni utente vede e modifica solo i suoi.
  function upsertSummary(course, summary) {
    var acct = account(); if (!acct) return Promise.reject(err('signed_out'));
    courseId(course);
    var fields = { Title: acct.upn, Percorso: course, Nome: acct.name, Dati: JSON.stringify(summary) };
    return listBase().then(function (base) {
      var all = lsGet(ITEM_KEY); if (!all || all.oid !== acct.oid) all = { oid: acct.oid, ids: {} };
      var findOrCreate = function () {
        // Il proprio elemento si riconosce dall'autore Microsoft (createdBy), non dal Title: un amministratore vede
        // tutti gli elementi, e un collega potrebbe crearne uno con il suo indirizzo.
        return pageAll(base + '/items?$select=id,createdBy&$expand=fields($select=Title,Percorso)&$top=200').then(function (items) {
          var mine = items.filter(function (it) {
            var by = (it.createdBy && it.createdBy.user) || {};
            return it.fields && String(by.id || '').toLowerCase() === String(acct.oid || '').toLowerCase() && (it.fields.Percorso || 'acd') === course;
          })[0];
          if (mine) return mine.id;
          return graph(base + '/items', { method: 'POST', body: { fields: fields } }).then(function (it) { return it.id; });
        }).then(function (id) { all.ids[course] = id; lsSet(ITEM_KEY, all); return id; });
      };
      var idP = all.ids[course] ? Promise.resolve(all.ids[course]) : findOrCreate();
      return idP.then(function (id) {
        return graph(base + '/items/' + id + '/fields', { method: 'PATCH', body: fields }).catch(function (e) {
          if (e.status !== 404) throw e;
          delete all.ids[course]; lsSet(ITEM_KEY, all);   // elemento cancellato dall'admin: lo si ricrea
          return findOrCreate().then(function (id2) { return graph(base + '/items/' + id2 + '/fields', { method: 'PATCH', body: fields }); });
        });
      });
    });
  }
  // Identità di chi ha scritto un elemento: si usa il "creato da" di SharePoint, non Title/Nome scritti dall'utente
  // (chiunque può creare un elemento con l'indirizzo di un collega). Elementi doppi della stessa persona e percorso:
  // vale il più recente, ma la riga viene segnalata (dup): l'app ne crea uno solo, quindi un doppione può voler dire
  // un elemento scritto a nome di un altro. suspect = Title diverso dal vero autore, riepilogo gonfiato o doppione.
  function summariesFrom(items) {
    var by = Object.create(null);
    items.forEach(function (it) {
      var f = it.fields || {}, d = null, u = (it.createdBy && it.createdBy.user) || {};
      var big = String(f.Dati || '').length > 200000;   // riepilogo gonfiato apposta: non si legge
      try { d = big ? null : JSON.parse(f.Dati || 'null'); } catch (e) {}
      if (!d || typeof d !== 'object' || Array.isArray(d)) d = null;
      var title = String(f.Title || '').toLowerCase().trim();
      var upn = String(u.email || u.userPrincipalName || '').toLowerCase().trim() || title;
      var course = String(f.Percorso || 'acd');
      var row = { id: it.id, oid: u.id || '', upn: upn, course: course, name: String(u.displayName || f.Nome || upn), data: d,
        modified: it.lastModifiedDateTime, suspect: big || !!(u.email && title && title !== upn) };
      var k = (row.oid || upn) + '|' + course, cur = by[k];
      if (cur) { row.dup = cur.dup = true; row.suspect = cur.suspect = true; }
      if (!cur || String(row.modified || '') > String(cur.modified || '')) by[k] = row;
    });
    return Object.keys(by).map(function (k) { return by[k]; });
  }
  // Solo admin: tutti gli elementi dell'elenco.
  function listSummaries() {
    return listBase().then(function (base) {
      return pageAll(base + '/items?$select=id,lastModifiedDateTime,createdBy&$expand=fields($select=Title,Percorso,Nome,Dati)&$top=500');
    }).then(summariesFrom);
  }

  // ── Domande della community: un file per autore, una cartella per percorso ──
  function communityDir(course) { return (CFG.communityFolder || 'KPAcademy/community') + '/' + courseId(course); }
  function adminDir() { return CFG.adminFolder || 'KPAcademy/admin'; }
  // Un file della community vale solo se l'ultima modifica l'ha fatta il suo proprietario (il nome del file è il suo
  // id Microsoft): così nessuno può riscrivere o pubblicare domande a nome di un collega. Il nome dell'autore mostrato
  // è quello di Microsoft, non quello scritto nel file. Gli altri file tornano con bad:true (li vede solo l'admin).
  // Contro l'abuso di volume: autore e dimensione si controllano PRIMA di scaricare; i file manomessi o più grandi di
  // COMMUNITY_MAX_BYTES non si scaricano (big:true), e di ogni autore si tengono al massimo COMMUNITY_MAX_Q domande.
  var COMMUNITY_MAX_BYTES = 300000, COMMUNITY_MAX_Q = 300, COMMUNITY_MAX_FILES = 500;
  function readCommunity(course) {
    return siteRoot().then(function (root) {
      var drive = root.replace(/\/root$/, '');
      return graph(itemUrl(root, communityDir(course), '/children') + '?$select=id,name,size,lastModifiedDateTime,lastModifiedBy&$top=' + COMMUNITY_MAX_FILES, { raw: true })
        .then(function (r) {
          if (r.status === 404) return [];
          if (!r.ok) throw err('http_' + r.status, 'Lettura della cartella community non riuscita', r.status);
          return r.json().then(function (j) { return (j.value || []).filter(function (f) { return /\.json$/i.test(f.name) && f.name.charAt(0) !== '_'; }); });
        })
        .then(function (files) {
          var out = [], todo = [], i = 0;
          files.forEach(function (f) {
            var owner = f.name.replace(/\.json$/i, ''), by = (f.lastModifiedBy && f.lastModifiedBy.user) || {};
            var meta = { owner: owner, author: String(by.displayName || ''), qs: [], by: String(by.displayName || by.email || '') };
            if (!by.id || String(by.id).toLowerCase() !== owner.toLowerCase()) { meta.bad = true; out.push(meta); }
            else if (Number(f.size) > COMMUNITY_MAX_BYTES) { meta.bad = meta.big = true; out.push(meta); }
            else todo.push({ f: f, meta: meta });
          });
          var worker = function () {
            if (i >= todo.length) return Promise.resolve();
            var x = todo[i++];
            return graph(drive + '/items/' + x.f.id + '/content', { raw: true })
              .then(function (r) { return r.ok ? r.text() : null; })
              .then(function (t) {
                if (t && t.length > COMMUNITY_MAX_BYTES) { x.meta.bad = x.meta.big = true; out.push(x.meta); return; }
                var j = null; try { j = JSON.parse(t); } catch (e) {}
                if (j && Array.isArray(j.qs)) { x.meta.qs = j.qs.slice(0, COMMUNITY_MAX_Q); out.push(x.meta); }
              }, function () {})
              .then(worker);
          };
          return Promise.all([worker(), worker(), worker(), worker()]).then(function () { return out; });
        });
    });
  }
  function writeMyCommunity(course, qs) {
    var acct = account(); if (!acct) return Promise.reject(err('signed_out'));
    return siteRoot().then(function (root) {
      return writeJson(root, communityDir(course) + '/' + acct.oid + '.json', { v: 1, course: course, author: acct.name, upn: acct.upn, updated: new Date().toISOString(), qs: qs });
    });
  }
  // Moderazione e assegnazioni stanno nella cartella admin, che per chi non è amministratore è in sola lettura.
  function moderationPath(course) { return adminDir() + '/moderazione-' + courseId(course) + '.json'; }
  // hidden = domande nascoste, blocked = autori bloccati, approved = domande approvate (usate solo con communityApproval)
  function readModeration(course) {
    return siteRoot().then(function (r) { return readTagged(r, moderationPath(course)); }).then(function (t) {
      var j = t.doc, arr = function (k) { return j && Array.isArray(j[k]) ? j[k].map(String) : []; };
      return { hidden: arr('hidden'), blocked: arr('blocked'), approved: arr('approved'), updated: j && j.updated, by: j && j.by, _etag: t.etag };
    });
  }
  function writeModeration(course, obj) { return siteRoot().then(function (r) { return writeTagged(r, moderationPath(course), obj); }); }

  // ── Gruppi e percorsi assegnati (scritti dall'admin, letti da tutti) ──
  function readAssignments() {
    return siteRoot().then(function (r) { return readTagged(r, assignmentsPath()); })
      .then(function (t) { var j = t.doc || {}; return { v: 1, groups: Array.isArray(j.groups) ? j.groups : [], assignments: Array.isArray(j.assignments) ? j.assignments : [], updated: j.updated, by: j.by, _etag: t.etag }; });
  }
  function assignmentsPath() { return CFG.assignmentsFile || adminDir() + '/assegnazioni.json'; }
  function writeAssignments(obj) { return siteRoot().then(function (r) { return writeTagged(r, assignmentsPath(), obj); }); }
  // Impronta del contenuto di una domanda della community: l'approvazione vale per questo testo, queste opzioni,
  // questa risposta e questo dominio. Se l'autore cambia qualcosa dopo l'approvazione, la domanda torna in attesa.
  function qSig(q) { return hash(JSON.stringify([String(q.q || ''), Array.isArray(q.opts) ? q.opts.map(String) : [], q.ans, q.d])); }
  function approvalKey(owner, q) { return owner + ':' + q.id + '#' + qSig(q); }
  function validDue(d) { return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null; }
  // Percorsi assegnati a un utente: direttamente, tramite un gruppo o a tutti. Uno per percorso, con la scadenza più vicina.
  function assignmentsFor(doc, upn) {
    upn = String(upn || '').toLowerCase();
    var myGroups = (doc.groups || []).filter(function (g) { return (g.members || []).map(function (m) { return String(m).toLowerCase(); }).indexOf(upn) >= 0; }).map(function (g) { return g.id; });
    var by = Object.create(null);
    (doc.assignments || []).forEach(function (a) {
      var t = a.to || {};
      var hit = t.type === 'all' || (t.type === 'user' && String(t.id || '').toLowerCase() === upn) || (t.type === 'group' && myGroups.indexOf(t.id) >= 0);
      if (!hit || !a.course) return;
      var cur = by[a.course];
      var due = validDue(a.due);
      if (!cur || (due && (!cur.due || due < cur.due))) by[a.course] = { course: String(a.course), due: due };
    });
    return Object.keys(by).map(function (k) { return by[k]; });
  }

  // Amministratore = ruolo "Admin" dell'app in Entra ID (nel token di accesso, si aggiorna a ogni rinnovo del token)
  // oppure indirizzo nella voce admins di config.js (per la prova, o finché il ruolo non è configurato).
  // Decide solo cosa mostra l'app: i dati di tutti restano protetti dai permessi di SharePoint.
  var ADMIN_ROLE = String(CFG.adminRole || 'Admin').toLowerCase();
  function isAdmin() {
    var a = account();
    if (!a) return false;
    if ((a.roles || []).some(function (r) { return String(r).toLowerCase() === ADMIN_ROLE; })) return true;
    return (CFG.admins || []).map(function (x) { return String(x).toLowerCase(); }).indexOf(a.upn) >= 0;
  }

  window.Cloud = {
    cfg: CFG, configured: configured, spConfigured: spConfigured, redirectUri: redirectUri,
    login: login, logout: logout, endMicrosoftSession: endMicrosoftSession, scopes: SCOPES, handleRedirect: handleRedirect, trySilentLogin: trySilentLogin,
    signedIn: signedIn, expired: expired, account: account, isAdmin: isAdmin, getToken: getToken, graph: graph,
    readProgress: readProgress, writeProgress: writeProgress,
    upsertSummary: upsertSummary, listSummaries: listSummaries,
    readCommunity: readCommunity, writeMyCommunity: writeMyCommunity, readModeration: readModeration, writeModeration: writeModeration,
    readAssignments: readAssignments, writeAssignments: writeAssignments, assignmentsFor: assignmentsFor,
    hash: hash, validDue: validDue, summariesFrom: summariesFrom, approvalKey: approvalKey
  };
})();
