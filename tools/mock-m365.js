// Simulatore minimo di Entra ID + Microsoft Graph per verify.js (solo test, mai usato dall'app).
// Riproduce ciò che l'app usa: authorize/token con PKCE, OneDrive personale, sito SharePoint
// (cartelle, file, elenco con permessi "solo elementi propri"), errori 401/404/409.
// Permessi simulati come da guida: OneDrive solo nella cartella dell'app (special/approot), cartella
// KPAcademy/admin in sola lettura per chi non è amministratore, metadati createdBy/lastModifiedBy veri.
const crypto = require('crypto');

function b64url(buf) { return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

function createMock(opts) {
  const st = {
    user: null,                 // utente che "accede" alla prossima authorize
    admins: new Set(opts.adminOids || []),
    roles: {},                  // oid → ruoli dell'app assegnati in Entra ID (claim roles del token), es. ['Admin']
    noSession: false,           // prompt=none → login_required
    expireRefresh: false,       // refresh token scaduto → invalid_grant
    codes: {}, tokens: {}, refresh: {},
    drives: {},                 // 'me:<oid>' (cartella dell'app) | 'site' → { '<path>': {id,name,folder,body,mod,by} }
    people: {},                 // oid → { oid, name, upn } di chi ha fatto l'accesso
    items: [], nextId: 1,
    log: [],                    // { kind, method, path, ... }
    siteId: 'contoso.sharepoint.com,site-guid,web-guid'
  };
  const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'access-control-expose-headers': '*' };
  const json = (route, status, obj) => route.fulfill({ status, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: obj === undefined ? '' : JSON.stringify(obj) });
  const gErr = (route, status, code, msg) => json(route, status, { error: { code, message: msg || code } });
  function drive(key) { return st.drives[key] || (st.drives[key] = {}); }
  function newId() { return 'id' + (st.nextId++); }
  function idToken(u) {
    const h = b64url(JSON.stringify({ alg: 'none', typ: 'JWT' }));
    const p = b64url(JSON.stringify({ oid: u.oid, tid: 'tid-contoso', name: u.name, preferred_username: u.upn, aud: opts.clientId, roles: st.roles[u.oid] }));
    return h + '.' + p + '.sig';
  }
  function issue(u) {
    const at = 'at-' + u.oid + '-' + crypto.randomBytes(6).toString('hex');
    const rt = 'rt-' + u.oid + '-' + crypto.randomBytes(6).toString('hex');
    st.tokens[at] = u; st.refresh[rt] = u; st.people[u.oid] = u;
    return { token_type: 'Bearer', scope: 'User.Read Files.ReadWrite.AppFolder Sites.Selected', expires_in: 3600, access_token: at, refresh_token: rt, id_token: idToken(u) };
  }

  async function login(route) {
    const req = route.request(), url = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (url.pathname.endsWith('/authorize')) {
      const q = url.searchParams;
      st.log.push({ kind: 'authorize', prompt: q.get('prompt'), hint: q.get('login_hint'), scope: q.get('scope'), method: q.get('code_challenge_method') });
      const back = new URL(q.get('redirect_uri'));
      if (q.get('client_id') !== opts.clientId) back.searchParams.set('error', 'unauthorized_client');
      else if (q.get('prompt') === 'none' && st.noSession) { back.searchParams.set('error', 'login_required'); back.searchParams.set('error_description', 'AADSTS50058: no session'); }
      else {
        const code = 'code-' + crypto.randomBytes(6).toString('hex');
        st.codes[code] = { user: st.user, challenge: q.get('code_challenge'), method: q.get('code_challenge_method'), redirect: q.get('redirect_uri') };
        back.searchParams.set('code', code);
      }
      back.searchParams.set('state', q.get('state'));
      return route.fulfill({ status: 302, headers: { location: back.toString() } });
    }
    if (url.pathname.endsWith('/logout')) {
      st.log.push({ kind: 'logout', hint: url.searchParams.get('logout_hint') });
      return route.fulfill({ status: 302, headers: { location: url.searchParams.get('post_logout_redirect_uri') } });
    }
    if (url.pathname.endsWith('/token')) {
      const p = new URLSearchParams(req.postData() || '');
      const entry = { kind: 'token', grant: p.get('grant_type'), secret: p.has('client_secret'), origin: req.headers()['origin'] || null };
      st.log.push(entry);
      if (p.get('client_id') !== opts.clientId) return json(route, 400, { error: 'unauthorized_client' });
      if (p.get('grant_type') === 'authorization_code') {
        const c = st.codes[p.get('code')]; delete st.codes[p.get('code')];
        if (!c) return json(route, 400, { error: 'invalid_grant', error_description: 'code' });
        const calc = b64url(crypto.createHash('sha256').update(p.get('code_verifier') || '').digest());
        entry.pkceOk = c.method === 'S256' && calc === c.challenge;
        entry.redirectOk = c.redirect === p.get('redirect_uri');
        if (!entry.pkceOk || !entry.redirectOk) return json(route, 400, { error: 'invalid_grant', error_description: 'PKCE/redirect' });
        return json(route, 200, issue(c.user));
      }
      if (p.get('grant_type') === 'refresh_token') {
        const u = st.refresh[p.get('refresh_token')];
        if (!u || st.expireRefresh) return json(route, 400, { error: 'invalid_grant', error_description: 'AADSTS700084: refresh token expired' });
        return json(route, 200, issue(u));
      }
      return json(route, 400, { error: 'unsupported_grant_type' });
    }
    return route.fulfill({ status: 404, headers: CORS, body: '' });
  }

  async function graph(route) {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const url = new URL(req.url());
    let p = decodeURIComponent(url.pathname.replace(/^\/v1\.0/, ''));
    const auth = (req.headers()['authorization'] || '').replace(/^Bearer /, '');
    const u = st.tokens[auth];
    st.log.push({ kind: 'graph', method: req.method(), path: p, user: u && u.oid });
    if (!u) return gErr(route, 401, 'InvalidAuthenticationToken', 'Access token is empty or invalid');
    const m = req.method();

    // sito per percorso
    let mm = p.match(/^\/sites\/([^/:]+):(\/.+)$/);
    if (mm) return mm[1] === 'contoso.sharepoint.com' && mm[2] === '/sites/KPAcademy' ? json(route, 200, { id: st.siteId, name: 'KPAcademy' }) : gErr(route, 404, 'itemNotFound');

    // drive: /me/drive o /sites/{id}/drive
    let dkey = null, rest = null;
    // OneDrive: solo la cartella dell'app (Files.ReadWrite.AppFolder); il resto del OneDrive è vietato
    if (p.indexOf('/me/drive/special/approot') === 0) { dkey = 'me:' + u.oid; rest = '/root' + p.slice('/me/drive/special/approot'.length); }
    else if (p.indexOf('/me/drive') === 0) return gErr(route, 403, 'accessDenied', 'mock: only the app folder is allowed');
    else if (p.indexOf('/sites/' + st.siteId + '/drive') === 0) { dkey = 'site'; rest = p.slice(('/sites/' + st.siteId + '/drive').length); }
    const who = oid => { const x = st.people[oid] || {}; return { user: { id: oid, displayName: x.name || oid, email: x.upn } }; };
    // Cartella admin del sito: sola lettura per chi non è amministratore (permessi interrotti, come da guida)
    const denied = path => dkey === 'site' && /^KPAcademy\/admin(\/|$)/.test(path) && !st.admins.has(u.oid);
    if (dkey) {
      const d = drive(dkey);
      const folderExists = f => !f || (d[f] && d[f].folder);
      if ((mm = rest.match(/^\/root:\/(.+):\/content$/))) {
        const path = mm[1];
        if (m === 'GET') return d[path] && !d[path].folder ? route.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/octet-stream' }, CORS), body: d[path].body }) : gErr(route, 404, 'itemNotFound');
        if (m === 'PUT') {
          if (denied(path)) return gErr(route, 403, 'accessDenied', 'Access denied');
          // controllo di versione come Graph: If-Match (eTag) e conflictBehavior=fail
          const ifm = req.headers()['if-match'];
          if (ifm && (!d[path] || d[path].etag !== ifm)) return gErr(route, 412, 'resourceModified', 'ETag does not match');
          if (url.searchParams.get('@microsoft.graph.conflictBehavior') === 'fail' && d[path]) return gErr(route, 409, 'nameAlreadyExists');
          const dir = path.split('/').slice(0, -1).join('/');
          if (!folderExists(dir)) return gErr(route, 404, 'itemNotFound', 'parent folder missing');   // obbliga l'app a creare le cartelle
          const it = d[path] || { id: newId(), name: path.split('/').pop() };
          it.body = req.postData() || ''; it.mod = new Date().toISOString(); it.by = u.oid; it.etag = '"' + it.id + ',' + (st.nextId++) + '"'; d[path] = it;
          return json(route, 201, { id: it.id, name: it.name });
        }
      }
      if ((mm = rest.match(/^\/root:\/(.+):$/)) && m === 'GET') {
        const it = d[mm[1]];
        return it ? json(route, 200, { id: it.id, name: it.name, eTag: it.etag || '"' + it.id + ',0"' }) : gErr(route, 404, 'itemNotFound');
      }
      if ((mm = rest.match(/^\/root(?::\/(.+):)?\/children$/))) {
        const parent = mm[1] || '';
        if (!folderExists(parent)) return gErr(route, 404, 'itemNotFound');
        if (m === 'POST') {
          const b = JSON.parse(req.postData() || '{}');
          const path = parent ? parent + '/' + b.name : b.name;
          if (d[path]) return gErr(route, 409, 'nameAlreadyExists');
          if (denied(path)) return gErr(route, 403, 'accessDenied', 'Access denied');
          d[path] = { id: newId(), name: b.name, folder: true };
          return json(route, 201, { id: d[path].id, name: b.name, folder: {} });
        }
        if (m === 'GET') {
          const kids = Object.keys(d).filter(k => !d[k].folder && k.split('/').slice(0, -1).join('/') === parent).map(k => ({ id: d[k].id, name: d[k].name, lastModifiedDateTime: d[k].mod, size: Buffer.byteLength(d[k].body || ''), lastModifiedBy: who(d[k].by) }));
          return json(route, 200, { value: kids });
        }
      }
      if ((mm = rest.match(/^\/items\/([^/]+)\/content$/)) && m === 'GET') {
        const k = Object.keys(d).find(x => d[x].id === mm[1]);
        return k ? route.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/octet-stream' }, CORS), body: d[k].body }) : gErr(route, 404, 'itemNotFound');
      }
      return gErr(route, 400, 'invalidRequest', 'mock: ' + m + ' ' + p);
    }

    // elenco KPAcademy_Utenti con permessi a livello di elemento
    const base = '/sites/' + st.siteId + '/lists/KPAcademy_Utenti';
    if (p.indexOf('/sites/' + st.siteId + '/lists/') === 0 && p.indexOf(base) !== 0) return gErr(route, 404, 'itemNotFound', 'list not found');
    if (p === base + '/items') {
      if (m === 'GET') {
        const vis = st.items.filter(it => st.admins.has(u.oid) || it.createdBy === u.oid);
        return json(route, 200, { value: vis.map(it => ({ id: it.id, lastModifiedDateTime: it.mod, createdBy: who(it.createdBy), fields: Object.assign({}, it.fields) })) });
      }
      if (m === 'POST') {
        const b = JSON.parse(req.postData() || '{}');
        const it = { id: String(st.items.length + 1), createdBy: u.oid, mod: new Date().toISOString(), fields: Object.assign({}, b.fields) };
        st.items.push(it);
        return json(route, 201, { id: it.id, fields: it.fields });
      }
    }
    if ((mm = p.match(/^\/sites\/[^/]+\/lists\/KPAcademy_Utenti\/items\/([^/]+)\/fields$/)) && m === 'PATCH') {
      const it = st.items.find(x => x.id === mm[1]);
      if (!it) return gErr(route, 404, 'itemNotFound');
      if (it.createdBy !== u.oid && !st.admins.has(u.oid)) return gErr(route, 403, 'accessDenied');
      Object.assign(it.fields, JSON.parse(req.postData() || '{}')); it.mod = new Date().toISOString();
      return json(route, 200, it.fields);
    }
    return gErr(route, 400, 'invalidRequest', 'mock: ' + m + ' ' + p);
  }

  async function attach(ctx) {
    await ctx.route('https://login.microsoftonline.com/**', login);
    await ctx.route('https://graph.microsoft.com/**', graph);
  }
  function file(dkey, path) { const d = st.drives[dkey] || {}; return d[path] && !d[path].folder ? JSON.parse(d[path].body) : null; }
  // by = chi lo scrive (id Microsoft); di default il proprietario indicato dal nome del file (<oid>.json)
  function putFile(dkey, path, obj, by) {
    const d = drive(dkey), parts = path.split('/');
    for (let i = 1; i < parts.length; i++) { const f = parts.slice(0, i).join('/'); if (!d[f]) d[f] = { id: newId(), name: parts[i - 1], folder: true }; }
    const nid = newId();
    d[path] = { id: nid, etag: '"' + nid + ',' + (st.nextId++) + '"', name: parts[parts.length - 1], body: JSON.stringify(obj), mod: new Date().toISOString(), by: by || parts[parts.length - 1].replace(/\.json$/, '') };
  }
  return { st, attach, file, putFile };
}
module.exports = { createMock };
