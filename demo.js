/* KP Academy — MODALITÀ DEMO: tutta l'app (compresa la sezione Admin) senza un tenant Microsoft 365.
   Si attiva in uno di questi modi:
   - config.js: demo: true (vale ovunque l'app sia pubblicata: usare solo per presentazioni);
   - aprendo l'app da questo PC (localhost, 127.0.0.1 o doppio click sul file) con ?demo nell'indirizzo:
     resta attiva finché non si apre con ?demo=0 o si preme "Esci dalla demo".
   In demo:
   - "Accedi con Microsoft" apre una scelta tra persone fittizie (una è l'amministratore);
   - OneDrive, l'elenco SharePoint, le domande community, la moderazione e le assegnazioni sono simulati
     nel browser (localStorage, chiave kpa_demo_db), condivisi da tutte le persone fittizie dello stesso browser;
   - all'avvio ci sono già dati di esempio (progressi, tempi di studio, errori, simulazioni, domande da moderare,
     un gruppo e due assegnazioni), creati sulle domande vere del percorso.
   Non parte nessuna richiesta verso Microsoft. Il collegamento reale a Microsoft 365 va comunque provato a parte. */
(function () {
  'use strict';
  var CFG = window.APPIANPATH_CONFIG || (window.APPIANPATH_CONFIG = {});
  var FLAG = 'kpa_demo', DB_KEY = 'kpa_demo_db', AUTH_KEY = 'kpa_demo_auth', PENDING_KEY = 'kpa_demo_login';
  var local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ── attivazione ──
  var q = new URLSearchParams(location.search);
  if (q.has('demo') && local) {
    if (q.get('demo') === '0') lsSet(FLAG, null); else lsSet(FLAG, 1);
    q.delete('demo');
    var qs = q.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
  }
  // demo: true in config.js vale solo se il collegamento a Microsoft 365 NON è configurato: se restasse per errore
  // in produzione, l'app non userebbe mai login finti al posto di quelli veri.
  if (CFG.demo === true && CFG.clientId) console.warn('config.js: demo ignorata perché clientId è compilato');
  var active = (CFG.demo === true && !CFG.clientId) || (local && lsGet(FLAG) === 1);
  window.KP_DEMO = active;
  if (!active || !window.Cloud) return;

  var Cloud = window.Cloud, realHash = Cloud.hash, realAssignmentsFor = Cloud.assignmentsFor;
  var DOMAIN = 'keypartner.example';
  // Persone fittizie. Solo Giulia è amministratrice (come la voce admins di config.js).
  var USERS = [
    { oid: 'demo-giulia', name: 'Giulia Rossi', upn: 'giulia.rossi@' + DOMAIN, admin: true, role: 'Amministratrice: vede anche la sezione Admin' },
    { oid: 'demo-marco', name: 'Marco Bianchi', upn: 'marco.bianchi@' + DOMAIN, role: 'Quasi alla fine, ha superato una simulazione' },
    { oid: 'demo-sara', name: 'Sara Conti', upn: 'sara.conti@' + DOMAIN, role: 'A metà percorso' },
    { oid: 'demo-elena', name: 'Elena Galli', upn: 'elena.galli@' + DOMAIN, role: 'Percorso completato' },
    { oid: 'demo-luca', name: 'Luca Ferrari', upn: 'luca.ferrari@' + DOMAIN, role: 'Fermo da quasi due settimane, in ritardo' },
    { oid: 'demo-davide', name: 'Davide Moretti', upn: 'davide.moretti@' + DOMAIN, role: 'Nuovo: percorso assegnato, non ancora iniziato' }
  ];
  function userBy(oid) { return USERS.filter(function (u) { return u.oid === oid; })[0] || null; }

  function err(code, msg, status) { var e = new Error(msg || code); e.code = code; e.status = status; return e; }
  // Piccola attesa per far vedere gli stati "Sincronizzazione in corso…" come con la rete vera
  function later(fn) { return new Promise(function (res, rej) { setTimeout(function () { try { res(fn()); } catch (e) { rej(e); } }, 120); }); }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var DAY = 86400000;
  var DB_V = 2;   // da aumentare quando cambiano i dati di esempio

  // ── archivio simulato ──
  function db() {
    var d = lsGet(DB_KEY);
    // Dati di esempio di una versione precedente della demo: si ricreano (per vedere le novità)
    if (!d || d.v !== DB_V) { d = seed(); lsSet(DB_KEY, d); }
    return d;
  }
  function save(d) { lsSet(DB_KEY, d); }
  function drive(d, key) { return d.files[key] || (d.files[key] = {}); }
  function courseId(c) { if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(c || '')) throw err('bad_course', 'Percorso non valido: ' + c); return c; }
  function progressPath(course) { return (CFG.progressFolder || 'progressi') + '/' + courseId(course) + '.json'; }
  function communityDir(course) { return (CFG.communityFolder || 'KPAcademy/community') + '/' + courseId(course); }
  function adminDir() { return CFG.adminFolder || 'KPAcademy/admin'; }
  function asgPath() { return CFG.assignmentsFile || adminDir() + '/assegnazioni.json'; }
  function modPath(course) { return adminDir() + '/moderazione-' + courseId(course) + '.json'; }

  // ── dati di esempio, costruiti sulle domande vere del percorso ──
  function rng(seedN) { var s = seedN >>> 0; return function () { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x6D2B79F5) >>> 0; s ^= s >>> 13; return (s % 100000) / 100000; }; }
  function evalAch(fn, s) { try { return !!(new Function('s', 'return (' + fn + ');'))(s); } catch (e) { return false; } }
  function sumDev(m) {
    var out = {};
    Object.keys(m || {}).forEach(function (dev) {
      var x = m[dev];
      Object.keys(x).forEach(function (k) { var v = x[k]; if (Array.isArray(v)) { var o = out[k] || [0, 0]; o[0] += v[0]; o[1] += v[1]; out[k] = o; } else out[k] = (out[k] || 0) + v; });
    });
    return out;
  }
  // Profilo di studio di una persona → stato dell'app (come apc_v9) per il percorso con esame
  function buildState(C, p, now) {
    var r = rng(p.seed), dev = 'demo-' + p.oid.slice(5, 9);
    var EXCH = C.CHAPTERS.filter(function (c) { return !c.extra; });
    var lessons = []; EXCH.forEach(function (c) { c.lessons.forEach(function (l) { lessons.push({ l: l, c: c }); }); });
    var nDone = Math.round(lessons.length * p.prg / 100);
    var lastT = now - p.lastAgo * DAY, firstT = lastT - p.span * DAY;
    var S = { xp: 0, streak: p.streak, lastActive: new Date(lastT).toDateString(), ls: [], ch: [], earned: [], pq: 0, ea: 0, ep: false, gd: null,
      lt: {}, ct: {}, tm: {}, er: {}, da: {}, ex: [], uqDel: [], owner: p.oid };
    var tm = S.tm[dev] = {}, er = S.er[dev] = {}, da = S.da[dev] = {};
    var sk = function (c) { return C.exam ? c.dom : c.id; };
    var addDa = function (k, ok, n) { var v = da[k] || [0, 0]; v[0] += ok; v[1] += n; da[k] = v; };
    var addErr = function (kind, qq) { var k = kind + realHash(qq.q); er[k] = (er[k] || 0) + 1 + (r() < 0.25 ? 1 : 0); };
    // lezioni completate in ordine, distribuite tra il primo e l'ultimo giorno di studio
    for (var i = 0; i < nDone; i++) {
      var x = lessons[i], t = Math.round(firstT + (lastT - firstT) * (nDone > 1 ? i / (nDone - 1) : 1));
      S.ls.push(x.l.id); S.lt[x.l.id] = t; S.xp += 20;
      var wrong = 0;
      (x.l.quiz || []).forEach(function (qq) { if (r() > p.acc) { wrong++; addErr('L', qq); } });
      if (!wrong) S.pq++;
      addDa(sk(x.c), (x.l.quiz || []).length - wrong, (x.l.quiz || []).length);
    }
    // test di capitolo superati quando tutte le lezioni del capitolo sono fatte
    EXCH.forEach(function (c) {
      var all = c.lessons.every(function (l) { return S.ls.indexOf(l.id) >= 0; });
      if (!all || !c.lessons.length) return;
      var t = S.lt[c.lessons[c.lessons.length - 1].id] + 3600000;
      S.ch.push(c.id); S.ct[c.id] = t; S.xp += 50;
      var wrong = 0;
      (c.cQuiz || []).forEach(function (qq) { if (r() > p.acc + 0.05) { wrong++; addErr('C', qq); } });
      addDa(sk(c), (c.cQuiz || []).length - wrong, (c.cQuiz || []).length);
    });
    // simulazioni d'esame (punteggi del profilo), con risultato per dominio
    if (C.exam) {
      p.exams.forEach(function (pc, j) {
        var n = C.exam.n, okN = Math.round(n * pc / 100), dm = {};
        var pool = C.EXAM.slice().sort(function () { return r() - 0.5; }).slice(0, n);
        var okLeft = okN;
        pool.forEach(function (qq, k) {
          var good = okLeft > 0 && (r() < pc / 100 || n - k <= okLeft);
          if (good) okLeft--; else if (r() < 0.6) addErr('E', qq);
          var v = dm[qq.d] || [0, 0]; v[1]++; if (good) v[0]++; dm[qq.d] = v;
          addDa(qq.d, good ? 1 : 0, 1);
        });
        var t = lastT - (p.exams.length - 1 - j) * 2 * DAY - 7200000;
        S.ex.push({ t: t, p: pc, ok: okN, n: n, dm: dm, dur: Math.round(C.exam.sec * (0.6 + r() * 0.35)) });
        S.xp += 100;
      });
      S.ea = S.ex.length; S.ep = S.ex.some(function (e) { return e.p >= C.exam.pass; });
    }
    // tempo di studio: giorni con attività tra il primo e l'ultimo, più intensi verso la fine
    for (var d = Math.ceil(p.span); d >= 0; d--) {
      var dt = lastT - d * DAY;
      if (d > 0 && r() > p.freq) continue;
      tm[dayKey(dt)] = Math.round((p.minPerDay * (0.5 + r())) / 0.25) * 15;
    }
    S.gd = S.lastActive;
    (C.ACHS || []).forEach(function (a) { if (a.fn && evalAch(a.fn, S)) S.earned.push(a.id); });
    return S;
  }
  // Stesso riepilogo che l'app scrive nell'elenco SharePoint (buildSummary in index.html)
  function summaryOf(C, course, S, u, upd) {
    var EXCH = C.CHAPTERS.filter(function (c) { return !c.extra; });
    var tot = EXCH.reduce(function (a, c) { return a + c.lessons.length; }, 0);
    var done = EXCH.reduce(function (a, c) { return a + c.lessons.filter(function (l) { return S.ls.indexOf(l.id) >= 0; }).length; }, 0);
    var tm = sumDev(S.tm), days = {}; Object.keys(tm).sort().slice(-90).forEach(function (k) { days[k] = tm[k]; });
    var er = sumDev(S.er), top = {}; Object.keys(er).sort(function (a, b) { return er[b] - er[a]; }).slice(0, 60).forEach(function (k) { top[k] = er[k]; });
    return { v: 1, course: course, app: window.APP_VERSION || 'demo', upd: new Date(upd).toISOString(), name: u.name, upn: u.upn,
      xp: S.xp, streak: S.streak, last: dayKey(Date.parse(S.lastActive)), prg: Math.round(done / tot * 100), ls: S.ls.slice(), tot: tot, lt: S.lt, ch: S.ch.slice(), ct: S.ct,
      earned: S.earned.length, ea: S.ea, ep: S.ep, ex: S.ex.slice(-30), tm: days, tmTot: Object.keys(tm).reduce(function (a, k) { return a + tm[k]; }, 0),
      da: sumDev(S.da), er: top, uq: 0 };
  }
  var PROFILES = [
    { oid: 'demo-marco', seed: 11, prg: 87, acc: 0.86, lastAgo: 0, span: 24, freq: 0.8, minPerDay: 40, streak: 9, exams: [64, 70, 78] },
    { oid: 'demo-sara', seed: 22, prg: 53, acc: 0.74, lastAgo: 1, span: 18, freq: 0.6, minPerDay: 30, streak: 4, exams: [58] },
    { oid: 'demo-elena', seed: 33, prg: 100, acc: 0.9, lastAgo: 3, span: 28, freq: 0.75, minPerDay: 45, streak: 0, exams: [71, 82, 85] },
    { oid: 'demo-luca', seed: 44, prg: 20, acc: 0.62, lastAgo: 12, span: 8, freq: 0.5, minPerDay: 20, streak: 0, exams: [] }
  ];
  // Percorso di onboarding di esempio (content-src/demo/, presente nel catalogo solo in demo)
  var ONB_ID = 'onboarding-alfa';
  var ONB_PROFILES = [
    { oid: 'demo-marco', seed: 55, prg: 50, acc: 0.9, lastAgo: 0, span: 5, freq: 0.6, minPerDay: 15, streak: 9, exams: [] },
    { oid: 'demo-sara', seed: 66, prg: 100, acc: 0.85, lastAgo: 2, span: 4, freq: 0.7, minPerDay: 20, streak: 4, exams: [] }
  ];
  // Domande condivise da alcune persone (una nascosta dall'amministratrice, per far vedere la moderazione)
  var COMMUNITY = [
    { oid: 'demo-marco', qs: [
      { q: 'Quale prefisso identifica una costante in un\'espressione Appian?', opts: ['cons!', 'const!', 'ri!', 'pv!'], ans: 0, d: 7 },
      { q: 'Quale funzione usi per salvare un valore in una variabile locale quando l\'utente modifica un campo di un\'interfaccia?', opts: ['a!save()', 'a!update()', 'a!localVariables()', 'a!writeRecords()'], ans: 0, d: 5 }
    ] },
    { oid: 'demo-sara', qs: [
      { q: 'Quale nodo del process model attende un messaggio o un timer prima di proseguire?', opts: ['Script Task', 'Intermediate Event', 'XOR Gateway', 'Sub-Process'], ans: 1, d: 4 },
      { q: 'Domanda di prova duplicata: Appian è una piattaforma low-code?', opts: ['Sì', 'No', 'Solo per le interfacce', 'Solo per i processi'], ans: 0, d: 1 }
    ] },
    { oid: 'demo-elena', qs: [
      { q: 'Dove si configura chi può vedere un\'applicazione e i suoi oggetti in Appian Designer?', opts: ['Nelle impostazioni di sicurezza degli oggetti, tramite gruppi', 'Nel file config.js', 'Solo nell\'Admin Console', 'Nel process model'], ans: 0, d: 2 }
    ] }
  ];
  function seed() {
    var now = Date.now(), d = { v: DB_V, seeded: now, files: {}, list: [], next: 1 };
    var CAT = window._CATALOG || {};
    var course = CAT.acd ? 'acd' : Object.keys(CAT).filter(function (k) { return CAT[k].exam; })[0];
    var C = course && CAT[course];
    var addCourse = function (cid, profiles) {
      var CC = CAT[cid]; if (!CC) return;
      profiles.forEach(function (p) {
        var u = userBy(p.oid), S = buildState(CC, p, now), upd = now - p.lastAgo * DAY;
        drive(d, 'me:' + u.oid)[progressPath(cid)] = { v: 1, course: cid, app: window.APP_VERSION || 'demo', updated: new Date(upd).toISOString(), dev: 'demo', s: S, uq: [] };
        d.list.push({ id: String(d.next++), createdBy: u.oid, mod: new Date(upd).toISOString(),
          fields: { Title: u.upn, Percorso: cid, Nome: u.name, Dati: JSON.stringify(summaryOf(CC, cid, S, u, upd)) } });
      });
    };
    addCourse(ONB_ID, ONB_PROFILES);
    if (C) {
      addCourse(course, PROFILES);
      COMMUNITY.forEach(function (c, i) {
        var u = userBy(c.oid), qsx = c.qs.map(function (x, j) { return Object.assign({ id: 'h' + realHash(x.q), date: dayKey(now - (i * 3 + j + 2) * DAY) }, x); });
        drive(d, 'site')[communityDir(course) + '/' + u.oid + '.json'] = { v: 1, course: course, author: u.name, upn: u.upn, updated: new Date(now - (i + 1) * DAY).toISOString(), qs: qsx };
        // nella demo le domande condivise sono anche nei progressi dell'autore (come quando le scrive dall'app)
        var pf = drive(d, 'me:' + u.oid)[progressPath(course)];
        if (pf) pf.uq = qsx;
      });
      var dup = COMMUNITY[1].qs[1];
      drive(d, 'site')[modPath(course)] = { hidden: ['demo-sara:h' + realHash(dup.q)], updated: new Date(now - DAY).toISOString(), by: USERS[0].upn };
      var admin = USERS[0].upn;
      drive(d, 'site')[asgPath()] = { v: 1, updated: new Date(now - 2 * DAY).toISOString(), by: admin,
        groups: [{ id: 'g-alfa', name: 'Team Progetto Alfa', members: ['marco.bianchi', 'sara.conti', 'luca.ferrari', 'davide.moretti'].map(function (n) { return n + '@' + DOMAIN; }) }],
        assignments: [
          { id: 'a-alfa', course: course, to: { type: 'group', id: 'g-alfa' }, due: dayKey(now + 20 * DAY), at: new Date(now - 20 * DAY).toISOString(), by: admin },
          { id: 'a-alfa-onb', course: ONB_ID, to: { type: 'all' }, due: dayKey(now + 7 * DAY), at: new Date(now - 6 * DAY).toISOString(), by: admin },
          { id: 'a-luca', course: course, to: { type: 'user', id: 'luca.ferrari@' + DOMAIN }, due: dayKey(now - 2 * DAY), at: new Date(now - 15 * DAY).toISOString(), by: admin }
        ] };
    }
    return d;
  }

  // ── sessione simulata ──
  function acct() { var a = lsGet(AUTH_KEY); return a && userBy(a.oid) ? a : null; }
  function account() { var a = acct(); if (!a) return null; var u = userBy(a.oid); return { oid: u.oid, tid: 'demo', name: u.name, upn: u.upn }; }
  function signIn(u) { lsSet(AUTH_KEY, { oid: u.oid, at: Date.now() }); lsSet(PENDING_KEY, u.oid); location.reload(); }

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function picker() {
    if (document.getElementById('demo-pick')) return;
    var w = document.createElement('div');
    w.id = 'demo-pick';
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'demo-pick-t');
    w.style.cssText = 'position:fixed;inset:0;z-index:2000;background:var(--scrim,rgba(18,21,48,.55));display:flex;align-items:center;justify-content:center;padding:16px';
    var cur = acct();
    var h = '<div style="background:var(--bg2,#fff);color:var(--text,#121530);border-radius:16px;max-width:420px;width:100%;max-height:90vh;overflow:auto;padding:18px;box-shadow:var(--shadow-lg);font-family:var(--sans,system-ui)">'
      + '<span class="kp-word" role="img" aria-label="Key Partner" style="width:150px;margin:2px 0 14px;color:var(--accent,#2A327C)"></span>'
      + '<div style="font-size:11px;font-weight:800;letter-spacing:.06em;color:var(--muted,#5C6183)">MODALITÀ DEMO · ACCESSO SIMULATO</div>'
      + '<div id="demo-pick-t" style="font-size:18px;font-weight:800;margin:4px 0 4px">Scegli con chi entrare</div>'
      + '<p style="font-size:13px;color:var(--text2,#4A4F6E);margin:0 0 12px">Al posto del login Microsoft. Le persone e i loro dati sono di esempio.</p>';
    USERS.forEach(function (u) {
      h += '<button type="button" data-oid="' + esc(u.oid) + '" class="demo-u" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left;margin:0 0 8px;padding:10px 12px;border-radius:12px;cursor:pointer;font:inherit;'
        + 'background:var(--bg3,#EEF0F8);color:inherit;border:2px solid ' + (cur && cur.oid === u.oid ? 'var(--accent,#2A327C)' : 'transparent') + '">'
        + '<span aria-hidden="true" style="flex:none;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;background:' + (u.admin ? 'var(--kp-yellow,#F4F91C)' : 'var(--kp-mint,#35F1CF)') + ';color:#2A327C">'
        + esc(u.name.split(' ').map(function (x) { return x.charAt(0); }).join('')) + '</span>'
        + '<span style="min-width:0"><span style="display:block;font-weight:700;font-size:14px">' + esc(u.name) + (u.admin ? ' · admin' : '') + '</span>'
        + '<span style="display:block;font-size:12px;color:var(--muted,#5C6183)">' + esc(u.role) + '</span></span></button>';
    });
    h += '<button type="button" id="demo-pick-x" style="width:100%;padding:10px;border-radius:12px;border:1px solid var(--border2,#8A8FB0);background:transparent;color:inherit;font:inherit;cursor:pointer">Annulla</button></div>';
    w.innerHTML = h;
    w.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.demo-u');
      if (b) { signIn(userBy(b.getAttribute('data-oid'))); return; }
      if (e.target === w || (e.target.closest && e.target.closest('#demo-pick-x'))) w.remove();
    });
    document.addEventListener('keydown', function onKey(e) { if (e.key === 'Escape') { w.remove(); document.removeEventListener('keydown', onKey); } });
    document.body.appendChild(w);
    var first = w.querySelector('.demo-u'); if (first) first.focus();
  }

  // ── fascia "Modalità demo" ──
  function banner() {
    if (document.getElementById('demo-bar')) return;
    var b = document.createElement('div');
    b.id = 'demo-bar';
    b.style.cssText = 'background:var(--kp-yellow,#F4F91C);color:#2A327C;font:600 12px/1.3 var(--sans,system-ui);padding:6px 12px;display:flex;gap:6px 12px;align-items:center;justify-content:center;flex-wrap:wrap;text-align:center;position:relative;z-index:150';
    var link = 'color:#2A327C;font-weight:800;text-decoration:underline;background:none;border:0;padding:0;font:inherit;cursor:pointer';
    b.innerHTML = '<style>@media(max-width:560px){#demo-bar .dsc{display:none}}</style><span><strong>MODALITÀ DEMO</strong><span class="dsc"> · dati di esempio, solo in questo browser</span></span>'
      + (acct() ? '<button type="button" id="demo-who" style="' + link + '">Cambia persona</button>' : '')
      + '<button type="button" id="demo-reset" style="' + link + '">Ricomincia</button>'
      + (CFG.demo === true ? '' : '<button type="button" id="demo-off" style="' + link + '">Esci</button>');
    document.body.insertBefore(b, document.body.firstChild);
    // L'app occupa tutta l'altezza della finestra: le si toglie quella della fascia
    var fit = function () { var a = document.getElementById('app'); if (a) a.style.height = 'calc(100% - ' + b.offsetHeight + 'px)'; };
    fit(); window.addEventListener('resize', fit);
    document.getElementById('demo-reset').onclick = function () {
      if (!confirm('Ricominciare la demo? Si cancellano i dati di esempio, l\'accesso simulato e i progressi salvati in questo browser.')) return;
      resetAll(); location.reload();
    };
    var who = document.getElementById('demo-who');
    if (who) who.onclick = picker;
    var off = document.getElementById('demo-off');
    if (off) off.onclick = function () {
      if (!confirm('Uscire dalla modalità demo? L\'app torna a funzionare solo in locale, senza accesso.')) return;
      lsSet(FLAG, null); lsSet(AUTH_KEY, null); location.reload();
    };
  }
  // Ricomincia: dati simulati, accesso e progressi locali dell'app (tutte le chiavi apc_*, tranne tema e dispositivo)
  function resetAll() {
    [DB_KEY, AUTH_KEY, PENDING_KEY].forEach(function (k) { lsSet(k, null); });
    var keep = { apc_theme: 1, apc_dev: 1 }, del = [];
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf('apc_') === 0 && !keep[k]) del.push(k); }
    del.forEach(function (k) { localStorage.removeItem(k); });
  }
  if (document.body) banner(); else document.addEventListener('DOMContentLoaded', banner);

  // ── Cloud simulato: stessa interfaccia di cloud.js ──
  function need() { var a = account(); if (!a) throw err('signed_out', 'Accesso non effettuato'); return a; }
  function isAdmin() { var a = acct(); return !!(a && userBy(a.oid).admin); }

  Object.assign(Cloud, {
    demo: true,
    configured: function () { return true; },
    spConfigured: function () { return true; },
    login: function () { picker(); return Promise.resolve(); },
    logout: function () { lsSet(AUTH_KEY, null); lsSet(PENDING_KEY, null); },
    endMicrosoftSession: function () { lsSet(AUTH_KEY, null); lsSet(PENDING_KEY, null); location.reload(); },
    handleRedirect: function () {
      var p = lsGet(PENDING_KEY); lsSet(PENDING_KEY, null);
      var a = account();
      return Promise.resolve(p && a && a.oid === p ? { done: true, account: a } : null);
    },
    trySilentLogin: function () { return false; },
    signedIn: function () { return !!acct(); },
    expired: function () { return false; },
    account: account,
    isAdmin: isAdmin,
    getToken: function () { return Promise.reject(err('demo', 'Modalità demo: nessun token Microsoft')); },
    graph: function () { return Promise.reject(err('demo', 'Modalità demo: nessuna chiamata a Microsoft Graph')); },

    readProgress: function (course) { return later(function () { var a = need(); return clone(drive(db(), 'me:' + a.oid)[progressPath(course)] || null); }); },
    writeProgress: function (course, obj) { return later(function () { var a = need(), d = db(); drive(d, 'me:' + a.oid)[progressPath(course)] = clone(obj); save(d); return null; }); },

    upsertSummary: function (course, summary) {
      return later(function () {
        var a = need(), d = db(); courseId(course);
        var fields = { Title: a.upn, Percorso: course, Nome: a.name, Dati: JSON.stringify(summary) };
        var it = d.list.filter(function (x) { return x.createdBy === a.oid && x.fields.Percorso === course; })[0];
        if (!it) { it = { id: String(d.next++), createdBy: a.oid, fields: {} }; d.list.push(it); }
        it.fields = fields; it.mod = new Date().toISOString(); save(d); return fields;
      });
    },
    // Come l'elenco con permessi "solo elementi propri": l'admin vede tutti, gli altri solo i propri
    listSummaries: function () {
      return later(function () {
        var a = need(), adm = isAdmin();
        // stessa lettura di Microsoft 365: identità dal "creato da" dell'elemento
        return Cloud.summariesFrom(db().list.filter(function (it) { return adm || it.createdBy === a.oid; }).map(function (it) {
          var u = userBy(it.createdBy) || {};
          return { id: it.id, lastModifiedDateTime: it.mod, createdBy: { user: { id: it.createdBy, displayName: u.name, email: u.upn } }, fields: it.fields };
        }));
      });
    },

    readCommunity: function (course) {
      return later(function () {
        need(); var site = drive(db(), 'site'), dir = communityDir(course) + '/', out = [];
        Object.keys(site).forEach(function (p) {
          if (p.indexOf(dir) !== 0) return;
          var name = p.slice(dir.length);
          if (name.indexOf('/') >= 0 || name.charAt(0) === '_' || !/\.json$/i.test(name)) return;
          // come in Microsoft 365: il nome dell'autore è quello della persona, non quello scritto nel file
          var owner = name.replace(/\.json$/i, ''), u = userBy(owner);
          var j = site[p]; if (j && Array.isArray(j.qs)) out.push({ owner: owner, author: u ? u.name : '', qs: clone(j.qs), bad: !u, by: u ? u.name : '' });
        });
        return out;
      });
    },
    writeMyCommunity: function (course, qsx) {
      return later(function () {
        var a = need(), d = db();
        drive(d, 'site')[communityDir(course) + '/' + a.oid + '.json'] = { v: 1, course: course, author: a.name, upn: a.upn, updated: new Date().toISOString(), qs: clone(qsx) };
        save(d); return null;
      });
    },
    readModeration: function (course) { return later(function () { need(); var j = drive(db(), 'site')[modPath(course)]; return { hidden: j && Array.isArray(j.hidden) ? clone(j.hidden) : [], blocked: j && Array.isArray(j.blocked) ? clone(j.blocked) : [], approved: j && Array.isArray(j.approved) ? clone(j.approved) : [], updated: j && j.updated, by: j && j.by }; }); },
    writeModeration: function (course, obj) {
      return later(function () { need(); if (!isAdmin()) throw err('accessDenied', 'Solo l\'amministratore può moderare', 403); var d = db(); drive(d, 'site')[modPath(course)] = clone(obj); save(d); return null; });
    },
    readAssignments: function () {
      return later(function () {
        need(); var j = drive(db(), 'site')[asgPath()] || {};
        return { v: 1, groups: Array.isArray(j.groups) ? clone(j.groups) : [], assignments: Array.isArray(j.assignments) ? clone(j.assignments) : [], updated: j.updated, by: j.by };
      });
    },
    writeAssignments: function (obj) {
      return later(function () { need(); if (!isAdmin()) throw err('accessDenied', 'Solo l\'amministratore può assegnare i percorsi', 403); var d = db(); drive(d, 'site')[asgPath()] = clone(obj); save(d); return null; });
    },
    assignmentsFor: realAssignmentsFor,
    hash: realHash
  });
  // per i test e per chi vuole curiosare dalla console
  window.KPDemo = { users: USERS, db: db, reset: resetAll };
})();
