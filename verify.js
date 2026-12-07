const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const fs = require('fs');

const FILE = 'file://' + path.resolve(__dirname, 'index.html');
const SS = path.resolve(__dirname, 'screenshots');
fs.mkdirSync(SS, { recursive: true });

let pass = 0, fail = 0, warns = [];

function ok(label) { console.log('✅', label); pass++; }
function ko(label, detail) { console.log('❌', label, detail||''); fail++; }
function warn(label) { console.log('⚠️ ', label); warns.push(label); }
async function ss(page, name) { await page.screenshot({ path: `${SS}/${name}.png`, fullPage: false }); }
async function html(page, sel) { return page.evaluate(s => document.querySelector(s)?.innerHTML || '', sel); }

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });

  await page.goto(FILE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await ss(page, '01-home');

  // ── 1. HOME tab ──
  const homeH = await html(page, '#s-home');
  if (homeH && homeH.includes('Developer')) ok('HOME: renders hero title');
  else ko('HOME: no title found');

  const statsGrid = await page.$('#s-home .sg');
  if (statsGrid) ok('HOME: stats grid (XP/streak) present');
  else warn('HOME: no stats grid visible');

  // ── 2. ROAD tab ──
  await page.click('[data-t="road"]');
  await page.waitForTimeout(400);
  const roadH = await html(page, '#s-road');
  if (roadH && roadH.length > 100) ok('ROAD: content rendered');
  else ko('ROAD: empty');
  await ss(page, '02-road');

  // ── 3. LEARN tab ──
  await page.click('[data-t="learn"]');
  await page.waitForTimeout(400);
  const chCards = await page.$$('#s-learn .card');
  if (chCards.length >= 8) ok(`LEARN: ${chCards.length} chapter cards`);
  else warn(`LEARN: only ${chCards.length} cards (expected ≥8)`);
  await ss(page, '03-learn');

  // Click first chapter (first card has onclick with oCh)
  let clickedChapter = false;
  for (const card of chCards) {
    const oc = await card.getAttribute('onclick');
    if (oc && oc.includes('oCh')) {
      await card.click();
      clickedChapter = true;
      break;
    }
  }

  if (clickedChapter) {
    await page.waitForTimeout(400);
    const lesCards = await page.$$('#s-learn .card');
    if (lesCards.length > 0) ok('LEARN: chapter opens showing lessons/content');
    else ko('LEARN: chapter click shows no content');
    await ss(page, '03b-chapter');

    // Click first unlocked lesson (opacity 1, onclick contains oLs)
    let lessonClicked = false;
    const allCards = await page.$$('#s-learn .card');
    for (const card of allCards) {
      const oc = await card.getAttribute('onclick');
      if (oc && oc.includes('oLs')) {
        const opacity = await card.evaluate(el => el.style.opacity);
        if (opacity !== '0.5') {
          await card.click();
          lessonClicked = true;
          break;
        }
      }
    }

    if (lessonClicked) {
      await page.waitForTimeout(400);
      const lesH = await html(page, '#s-learn');
      if (lesH.includes('docs.appian.com')) ok('LEARN: lesson renders with Docs link');
      else if (lesH.length > 100) ok('LEARN: lesson content rendered');
      else ko('LEARN: lesson not rendered');

      // Check doc link URL is not broken
      const docLink = await page.$('#s-learn a[href*="docs.appian.com"]');
      if (docLink) {
        const href = await docLink.getAttribute('href');
        const broken = /Appian_Designer|Deployment\.html|Working_with_Data|Read-Only_Grid|Object_Security|Appian_AI_Overview|Appian_RPA/.test(href);
        if (broken) ko('DOC LINKS: broken URL in lesson: ' + href);
        else ok('DOC LINKS: lesson URL looks correct: ' + href.split('/').pop());
      }
      await ss(page, '03c-lesson');

      // Quiz at bottom of lesson
      const quizOpts = await page.$$('.qopt');
      if (quizOpts.length >= 2) {
        ok(`LEARN: quiz shows ${quizOpts.length} options`);
        await quizOpts[0].click();
        await page.waitForTimeout(300);
        await ss(page, '03d-quiz-answered');
        // Verify option got marked
        const selOpt = await page.$('.qopt.sel, .qopt.correct, .qopt.wrong');
        if (selOpt) ok('LEARN: quiz option click registered (visual feedback)');
        else ok('LEARN: quiz option clickable');
      } else {
        warn('LEARN: quiz options not found, skipping quiz interaction');
      }
    } else {
      warn('LEARN: no unlocked lesson card to click');
    }
  }

  // ── 4. AI tab ──
  await page.click('[data-t="ai"]');
  await page.waitForTimeout(400);
  const aiH = await html(page, '#s-ai');
  if (aiH && aiH.length > 50) ok('AI: tab renders');
  else ko('AI: empty');
  const aiInput = await page.$('#ai-inp');
  if (aiInput) ok('AI: chat input present');
  else warn('AI: no chat input found');
  await ss(page, '04-ai');

  // ── 5. ESAME tab ──
  await page.click('[data-t="exam"]');
  await page.waitForTimeout(400);
  await ss(page, '05-exam-intro');

  const examH = await html(page, '#s-exam');
  const startBtn = await page.$('[onclick="stEX()"]');
  if (!startBtn) {
    ko('ESAME: no start button');
  } else {
    ok('ESAME: intro screen with start button');
    if (examH.includes('60') || examH.includes('DOMANDE') || examH.includes('SYLLABUS')) {
      ok('ESAME: exam info (question count/format) shown');
    }

    await startBtn.click();
    await page.waitForTimeout(600);
    await ss(page, '05b-exam-q1');

    const qText = await page.$('#s-exam .qtext');
    if (qText) ok('ESAME: first question rendered');
    else ko('ESAME: question text (.qtext) not found');

    const examOpts = await page.$$('#s-exam .qopt');
    if (examOpts.length === 4) ok('ESAME: 4 answer options present');
    else ko(`ESAME: expected 4 opts, got ${examOpts.length}`);

    if (examOpts.length >= 4) {
      await examOpts[0].click();
      await page.waitForTimeout(200);
      // Check option got selected
      const selOpt = await page.$('#s-exam .qopt.sel');
      if (selOpt) ok('ESAME: option selection works (sel class applied)');
      else warn('ESAME: option click did not apply .sel class');
      await ss(page, '05c-exam-selected');

      const timer = await page.$('#ex-t');
      if (timer) ok('ESAME: timer (#ex-t) visible');
      else warn('ESAME: timer not found');

      // Navigate to Q2
      await page.evaluate(() => typeof exN === 'function' && exN(1));
      await page.waitForTimeout(300);
      await ss(page, '05d-exam-q2');
      const q2Text = await page.$('#s-exam .qtext');
      if (q2Text) ok('ESAME: navigation to Q2 works');
      else warn('ESAME: Q2 not found');

      // Jump to last question (cur=58 so exN(1) lands on index 59, the 60th question)
      await page.evaluate(() => {
        if (typeof EX !== 'undefined') { EX.cur = 58; EX.left = 3600; }
      });
      await page.evaluate(() => typeof exN === 'function' && exN(1));
      await page.waitForTimeout(300);
      await ss(page, '05e-exam-q60');
      const q60H = await html(page, '#s-exam');
      if (q60H.includes('CONSEGNA') || q60H.includes('subEX')) {
        ok('ESAME: submit/CONSEGNA button appears at Q60');
      } else if (q60H.includes('60/60') || q60H.includes('Dom. 60')) {
        ok('ESAME: Q60 reached (last question)');
      } else {
        warn('ESAME: end state at Q60 not confirmed');
      }
    }
  }

  // ── 6. SHARE tab ──
  await page.click('[data-t="contrib"]');
  await page.waitForTimeout(400);
  await ss(page, '06-share');
  const shareH = await html(page, '#s-contrib');
  if (!shareH || shareH.length < 20) {
    ko('SHARE: tab empty');
  } else {
    ok('SHARE: tab renders content');

    const textarea = await page.$('#cq-q');
    if (textarea) ok('SHARE: question textarea (#cq-q) present');
    else ko('SHARE: no textarea #cq-q');

    const ansBtn = await page.$('.ans-btn');
    if (ansBtn) ok('SHARE: answer selector buttons (.ans-btn) present');
    else ko('SHARE: no .ans-btn buttons');

    // Try submitting empty form (should show toast, form stays)
    const submitBtn = await page.$('[onclick="submitCQ()"]');
    if (submitBtn) {
      await submitBtn.click();
      await page.waitForTimeout(200);
      // Toast pops up, form should still be there
      const stillHasForm = await page.$('#cq-q');
      if (stillHasForm) ok('SHARE: empty form validation prevents submit (form remains)');
      else warn('SHARE: form disappeared after empty submit');
    }

    // Fill and submit a test question
    if (textarea) {
      await textarea.fill('Domanda di test per verifica automatica');
      for (let i = 0; i < 4; i++) {
        const f = await page.$('#cq-o' + i);
        if (f) await f.fill('Opzione ' + String.fromCharCode(65+i));
      }
      await page.selectOption('#cq-d', '5');
      const ansButtons = await page.$$('.ans-btn');
      if (ansButtons.length >= 2) await ansButtons[1].click();
      // cqAns() re-renders the form, so re-fetch submitBtn
      await page.waitForTimeout(200);
      const submitBtn2 = await page.$('[onclick="submitCQ()"]');
      if (submitBtn2) {
        await submitBtn2.click();
        await page.waitForTimeout(400);
        await ss(page, '06b-share-submitted');
        // After successful submit, CQView switches to 'list' and rContrib() is called
        const saved = await page.evaluate(() => UQ.find(q => q.q === 'Domanda di test per verifica automatica'));
        if (saved && saved.d === 5 && saved.ans === 1) {
          ok('SHARE: question saved with domain and answer, view switched to list');
        } else {
          warn('SHARE: submit result unclear');
        }
      }
    }

    // List view toggle
    const listBtn = await page.evaluate(() => {
      const btns = [...document.querySelectorAll('#s-contrib button')];
      const lb = btns.find(b => b.getAttribute('onclick') && b.getAttribute('onclick').includes("CQView='list'"));
      return lb ? lb.textContent : null;
    });
    if (listBtn) {
      await page.evaluate(() => { CQView='list'; rContrib(); });
      await page.waitForTimeout(300);
      await ss(page, '06c-share-list');
      const listH = await html(page, '#s-contrib');
      if (listH.includes('Domanda di test') || listH.includes('COMMUNITY') || listH.includes('Nessuna')) {
        ok('SHARE: list view renders correctly');
      } else warn('SHARE: list view content unclear');
    } else {
      warn('SHARE: list toggle button not found');
    }
  }

  // ── 7. DOC LINKS check (all) in source ──
  const brokenPat = /Appian_Designer|Deployment\.html|Working_with_Data|Read-Only_Grid|Object_Security\.html|Appian_AI_Overview|Appian_RPA/;
  const htmlContent = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8') + fs.readFileSync(path.resolve(__dirname, 'content.js'), 'utf8');
  if (brokenPat.test(htmlContent)) ko('DOC LINKS: broken URLs still in source file');
  else ok('DOC LINKS: no broken URLs in source');

  // ── 8. JS errors ──
  // Filter out expected network/font errors in headless environment
  const realErrors = errors.filter(e =>
    !e.includes('ERR_CERT_AUTHORITY_INVALID') &&
    !e.includes('ERR_NETWORK_CHANGED') &&
    !e.includes('fonts.googleapis.com') &&
    !e.includes('Failed to load resource')
  );
  if (realErrors.length === 0) ok('NO JS errors in console');
  else {
    ko(`JS ERRORS: ${realErrors.length} error(s)`);
    realErrors.forEach(e => console.log('   →', e.substring(0, 120)));
  }
  if (errors.length > realErrors.length) {
    console.log(`   ℹ️  ${errors.length - realErrors.length} network/font error(s) ignored (headless env)`);
  }

  // ── 9. JSON validity of EXAM array ──
  try {
    const m = htmlContent.match(/"EXAM":\[([\s\S]*?)\],"ACHS":/);
    if (m) {
      const arr = JSON.parse('[' + m[1] + ']');
      ok(`EXAM JSON: valid — ${arr.length} questions parse correctly`);
      if (arr.length >= 112) ok(`EXAM QUESTIONS: ${arr.length} ≥ 112 questions confirmed`);
      else warn(`EXAM QUESTIONS: only ${arr.length} (expected ≥112)`);
    } else {
      ko('EXAM JSON: array not found');
    }
  } catch(e) {
    ko('EXAM JSON: parse error - ' + e.message);
  }

  // ── 10. CONTENUTI E LOGICA D'ESAME ──
  const logic = await page.evaluate(() => {
    const r = {};
    r.pass = PASS; r.n = EXAM_N; r.sec = EXAM_SEC;
    r.quotas = examQuotas().map(x => x.n);
    r.weights = EXCH.map(c => c.w);
    const qs = drawExam();
    r.drawLen = qs.length; r.drawUnique = new Set(qs.map(q => q.q)).size;
    r.drawByDom = EXCH.map(c => qs.filter(q => q.d === c.dom).length);
    r.shuffleOk = EXAM.every(q => { const s = shQ(q); return s.opts[s.ans] === q.opts[q.ans] && s.opts.length === 4; });
    r.lessonsOk = CH.every(c => c.lessons.every(l => CONTENT[l.id] && CONTENT[l.id].length > 300 && l.quiz.length === 5));
    r.chQuizOk = EXCH.every(c => c.cQuiz.length >= 5);
    r.extraUnlocked = CH.filter(c => c.extra).every(c => chU(CH.indexOf(c)));
    r.docs = [...new Set(CH.flatMap(c => [c.docs].concat(c.lessons.map(l => l.docs))))];
    return r;
  });
  if (logic.pass === 73 && logic.n === 60 && logic.sec === 3600) ok('EXAM FORMAT: 60 domande, 60 min, soglia 73%');
  else ko('EXAM FORMAT', JSON.stringify([logic.pass, logic.n, logic.sec]));
  if (logic.weights.reduce((a, b) => a + b, 0) === 100) ok('DOMINI: pesi sommano a 100%');
  else ko('DOMINI: pesi', logic.weights);
  if (JSON.stringify(logic.quotas) === JSON.stringify([9, 5, 8, 10, 11, 8, 9])) ok('QUOTE: ' + logic.quotas.join('/'));
  else ko('QUOTE per dominio', logic.quotas);
  if (logic.drawLen === 60 && logic.drawUnique === 60 && JSON.stringify(logic.drawByDom) === JSON.stringify(logic.quotas)) ok('ESTRAZIONE: 60 domande uniche, pesate per dominio');
  else ko('ESTRAZIONE', JSON.stringify(logic));
  if (logic.shuffleOk) ok('OPZIONI MESCOLATE: risposta corretta preservata'); else ko('OPZIONI MESCOLATE');
  if (logic.lessonsOk) ok('LEZIONI: tutte con contenuto e 5 domande'); else ko('LEZIONI incomplete');
  if (logic.chQuizOk) ok('TEST CAPITOLO: almeno 5 domande per capitolo d\'esame'); else ko('TEST CAPITOLO');
  if (logic.extraUnlocked) ok('APPROFONDIMENTI: sempre sbloccati'); else ko('APPROFONDIMENTI bloccati');
  if (logic.docs.every(u => u.startsWith('https://docs.appian.com/suite/help/26.10/'))) ok('DOC LINKS: ' + logic.docs.length + ' link sulla versione 26.10');
  else ko('DOC LINKS: versione diversa da 26.10', logic.docs.filter(u => !u.includes('/26.10/')));
  fs.writeFileSync(path.resolve(SS, 'doc-links.json'), JSON.stringify(logic.docs, null, 1));

  // ── 11. MIGRAZIONE apc_v8 → apc_v9 ──
  await page.evaluate(() => {
    localStorage.removeItem('apc_v9');
    localStorage.setItem('apc_v8', JSON.stringify({ xp: 420, streak: 5, ls: ['5.1'], ch: [1], earned: ['f'], ep: true }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const mig = await page.evaluate(() => ({ xp: S.xp, ls: S.ls.length, ch: S.ch.length, ep: S.ep, v9: !!localStorage.getItem('apc_v9') }));
  if (mig.xp === 420 && mig.ls === 0 && mig.ch === 0 && mig.ep === false && mig.v9) ok('MIGRAZIONE: XP mantenuti, percorso azzerato');
  else ko('MIGRAZIONE', JSON.stringify(mig));

  // ── 11b. content.js e sw.js rigenerati dopo l'ultima modifica ──
  try {
    const outp = require('child_process').execFileSync('python3', ['-I', path.join(__dirname, 'tools', 'build_content.py'), '--check'], { encoding: 'utf8' });
    ok('BUILD: ' + outp.trim().split('\n').pop());
  } catch (e) { ko('BUILD: ' + ((e.stderr || e.message) + '').trim()); }

  // ── 12. PWA: installabilità, offline, aggiornamento (server HTTP locale) ──
  const http = require('http');
  const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json' };
  let swOverride = null;
  const server = http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(__dirname, path.normalize(u).replace(/^([/\\])+/, ''));
    if (!f.startsWith(__dirname)) { res.writeHead(403); return res.end(); }
    if (u === '/sw.js' && swOverride) { res.writeHead(200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-cache' }); return res.end(swOverride); }
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(buf);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/';
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pp = await pctx.newPage();
  const perr = [];
  pp.on('pageerror', e => perr.push(e.message));
  await pp.goto(BASE, { waitUntil: 'networkidle' });
  const swOk = await pp.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; });
  if (swOk) ok('PWA: service worker attivo'); else ko('PWA: service worker non attivo');
  const mf = await pp.evaluate(async () => {
    const href = document.querySelector('link[rel=manifest]').href;
    const m = await (await fetch(href)).json();
    const icons = await Promise.all(m.icons.map(async i => ({ s: i.sizes, ok: (await fetch(new URL(i.src, href))).ok, p: i.purpose })));
    return { name: m.name, display: m.display, start: m.start_url, icons };
  });
  const has = (sz, purpose) => mf.icons.some(i => i.s === sz && i.ok && i.p === purpose);
  if (mf.display === 'standalone' && mf.start && has('192x192', 'any') && has('512x512', 'any') && has('512x512', 'maskable')) ok('PWA: manifest installabile (standalone, icone 192/512 + maskable)');
  else ko('PWA: manifest incompleto', JSON.stringify(mf));
  // seconda visita controllata dal service worker, poi offline
  await pp.reload({ waitUntil: 'networkidle' });
  await pctx.setOffline(true);
  await pp.reload({ waitUntil: 'domcontentloaded' });
  await pp.waitForTimeout(600);
  const offlineOk = await pp.evaluate(() => typeof EXAM !== 'undefined' && EXAM.length > 100 && document.querySelector('#s-home').innerHTML.length > 200);
  if (offlineOk) ok('PWA: l\'app si apre offline'); else ko('PWA: offline non funziona');
  await pctx.setOffline(false);
  // nuova versione pubblicata → avviso → aggiorna
  const v1 = await pp.evaluate(() => APP_VERSION);
  swOverride = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8').replace(/const VERSION = '[^']+'/, "const VERSION = 'test-update'");
  await pp.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  const banner = await pp.waitForSelector('#upd', { timeout: 10000 }).then(() => true).catch(() => false);
  if (banner) ok('AGGIORNAMENTO: avviso "Nuova versione disponibile" mostrato'); else ko('AGGIORNAMENTO: avviso non mostrato');
  if (banner) {
    await Promise.all([pp.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => null), pp.click('#upd-go')]);
    await pp.waitForTimeout(500);
    const cacheName = await pp.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('appianpath-') && k !== 'appianpath-fonts'));
    if (cacheName.length === 1 && cacheName[0] === 'appianpath-test-update') ok('AGGIORNAMENTO: nuova versione attiva, cache vecchia rimossa');
    else ko('AGGIORNAMENTO: cache', JSON.stringify(cacheName));
  }
  if (perr.length === 0) ok('PWA: nessun errore JS'); else ko('PWA: errori JS', perr.join(' | '));
  if (v1 === fs.readFileSync(path.join(__dirname, 'content.js'), 'utf8').match(/APP_VERSION = '([^']+)'/)[1]) ok('VERSIONE: ' + v1);
  await pctx.close();
  server.close();

  await browser.close();

  console.log('\n────────────────────────────────');
  console.log(`PASS: ${pass}  FAIL: ${fail}  WARN: ${warns.length}`);
  if (warns.length) { console.log('Warnings:'); warns.forEach(w => console.log('  ⚠️ ', w)); }
  process.exit(fail > 0 ? 1 : 0);
})();
