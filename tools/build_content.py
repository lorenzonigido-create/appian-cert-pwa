#!/usr/bin/env python3
"""Genera content.js (catalogo dei percorsi + versione) da content-src/courses/ e sw.js da tools/sw.template.js.
Strumento solo per lo sviluppo: l'app resta senza dipendenze a runtime.
Uso: python3 -I tools/build_content.py
"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COURSES = os.path.join(ROOT, 'content-src', 'courses')

def load(folder, name):
    with open(os.path.join(folder, name), encoding='utf-8') as f:
        try:
            return json.load(f)
        except json.JSONDecodeError as e:
            where = os.path.basename(os.path.normpath(folder)) + '/' + name
            raise SystemExit('JSON non valido in %s: riga %d colonna %d (%s)' % (where, e.lineno, e.colno, e.msg))

def check_q(q, where):
    assert isinstance(q.get('q'), str) and q['q'].strip(), where
    assert isinstance(q.get('opts'), list) and len(q['opts']) == 4, where + ': servono 4 opzioni'
    assert len(set(q['opts'])) == 4, where + ': opzioni duplicate'
    assert isinstance(q.get('ans'), int) and 0 <= q['ans'] < 4, where + ': ans non valido'

def num_key(name):
    return int(re.sub(r'\D', '', name) or 0)

def build_course(folder):
    """Valida una cartella di percorso e restituisce i suoi dati per l'app."""
    meta = load(folder, 'course.json')
    cid = meta.get('id', '')
    where = 'percorso ' + os.path.basename(folder)
    assert re.fullmatch(r'[a-z0-9][a-z0-9-]{1,40}', cid), where + ": id non valido (minuscole, cifre, trattini)"
    for k in ('title', 'kind', 'desc'):
        assert isinstance(meta.get(k), str) and meta[k].strip(), where + ': manca ' + k
    assert meta['kind'] in ('cert', 'onboarding'), where + ': kind deve essere cert o onboarding'
    files = sorted([f for f in os.listdir(folder) if re.fullmatch(r'ch\d+\.json', f)], key=num_key)
    assert files, where + ': nessun capitolo (ch1.json, ch2.json, ...)'
    content, chapters, lesson_ids, ch_ids = {}, [], set(), set()
    exam_cfg = meta.get('exam')
    for fn in files:
        ch = load(folder, fn)
        w = where + ' ' + fn
        assert isinstance(ch.get('id'), int) and ch['id'] not in ch_ids, w + ': id capitolo mancante o ripetuto'
        ch_ids.add(ch['id'])
        for k in ('title', 'emoji', 'summary', 'docs'):
            assert isinstance(ch.get(k), str), w + ': manca ' + k
        check_url(ch['docs'], w + ' docs')
        ch.setdefault('xp', 60); ch.setdefault('tag', 'Capitolo %d' % ch['id']); ch.setdefault('cQuiz', [])
        ch.setdefault('map', {'c': ch['title'].upper(), 'n': []})
        if exam_cfg and not ch.get('extra'):
            assert isinstance(ch.get('dom'), int) and ch['dom'] > 0 and ch.get('w', 0) > 0, w + ': i capitoli d\'esame richiedono dom e w'
        assert ch.get('lessons'), w + ': nessuna lezione'
        lessons = []
        for ls in ch['lessons']:
            assert ls['id'] not in lesson_ids, w + ': lezione ripetuta ' + ls['id']
            lesson_ids.add(ls['id'])
            check_html(ls['html'], w + ' lezione ' + ls['id'])
            check_url(ls.get('docs', ''), w + ' lezione ' + ls['id'] + ' docs')
            content[ls['id']] = ls['html']
            assert ls.get('quiz'), w + ': lezione ' + ls['id'] + ' senza quiz'
            for i, q in enumerate(ls['quiz']):
                check_q(q, '%s lezione %s q%d' % (where, ls['id'], i))
            lessons.append({k: ls[k] for k in ('id', 'title', 'dur', 'docs', 'quiz')})
        for i, q in enumerate(ch['cQuiz']):
            check_q(q, '%s capitolo %s q%d' % (where, ch['id'], i))
        out = {k: v for k, v in ch.items() if k != 'lessons'}
        out['lessons'] = lessons
        chapters.append(out)
    exam = []
    for fn in sorted(f for f in os.listdir(folder) if re.fullmatch(r'exam[\w-]*\.json', f)):
        exam += load(folder, fn)
    if exam_cfg:
        for k in ('n', 'sec', 'pass'):
            assert isinstance(exam_cfg.get(k), int) and exam_cfg[k] > 0, where + ': exam.' + k + ' mancante'
        doms = {c['dom'] for c in chapters if not c.get('extra')}
        seen = set()
        for i, q in enumerate(exam):
            check_q(q, '%s esame q%d' % (where, i))
            assert q.get('d') in doms, '%s esame q%d: dominio %r non presente tra i capitoli' % (where, i, q.get('d'))
            assert q['q'] not in seen, where + ': domanda d\'esame duplicata: ' + q['q']
            seen.add(q['q'])
        assert len(exam) >= exam_cfg['n'], where + ': il banco ha meno domande di exam.n'
    else:
        assert not exam, where + ': ci sono file exam*.json ma manca il blocco exam in course.json'
    achs = load(folder, 'achievements.json') if os.path.exists(os.path.join(folder, 'achievements.json')) else []
    for a in achs:
        assert isinstance(a.get('id'), str) and isinstance(a.get('name'), str), where + ': traguardo senza id/name'
        a['rule'] = ach_rule(a.pop('fn', None), a.get('rule'), where + ' traguardo ' + a['id'])
    meta = {k: v for k, v in meta.items()}
    meta.update({'CONTENT': content, 'CHAPTERS': chapters, 'EXAM': exam, 'ACHS': achs})
    return meta

# HTML delle lezioni: finisce nella pagina così com'è, quindi si accettano solo tag di formattazione e l'attributo
# class (più href https:// sui link). Niente script, eventi on*, javascript: o immagini: un percorso scritto male (o manomesso) non può eseguire codice.
from html.parser import HTMLParser
SAFE_TAGS = {'p', 'div', 'span', 'br', 'hr', 'h3', 'h4', 'h5', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'u',
             'a', 'code', 'pre', 'kbd', 'small', 'sub', 'sup', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td'}

class _LessonHTML(HTMLParser):
    def __init__(self, where):
        super().__init__(convert_charrefs=True)
        self.where = where
    def handle_starttag(self, tag, attrs):
        assert tag in SAFE_TAGS, self.where + ': tag non ammesso <' + tag + '>'
        for k, v in attrs:
            if tag == 'a' and k == 'href':
                check_url(v or '', self.where + ' <a href>')
                continue
            if tag == 'a' and k in ('target', 'rel'):
                assert re.fullmatch(r'[\w ]*', v or ''), self.where + ': ' + k + ' non valido'
                continue
            assert k == 'class', self.where + ': attributo non ammesso ' + k + ' su <' + tag + '>'
            assert v is None or re.fullmatch(r'[\w\- ]*', v), self.where + ': class non valida'
    handle_startendtag = handle_starttag
    def handle_comment(self, data):
        raise AssertionError(self.where + ': commenti HTML non ammessi')
    def handle_decl(self, decl):
        raise AssertionError(self.where + ': dichiarazioni non ammesse')
    def handle_pi(self, data):
        raise AssertionError(self.where + ': istruzioni non ammesse')
    def unknown_decl(self, data):
        raise AssertionError(self.where + ': CDATA non ammesso')

def check_url(u, where):
    # Finisce in href="...": solo https e nessun carattere che possa chiudere l'attributo.
    assert isinstance(u, str) and re.fullmatch(r'https://[A-Za-z0-9.-]+(/[^\s"\'<>`]*)?', u), where + ': link non valido (serve https://...)'

def check_html(html, where):
    assert isinstance(html, str), where + ': html mancante'
    p = _LessonHTML(where)
    p.feed(html)
    p.close()

# Traguardi: la regola scritta in "fn" (espressione JS) diventa un oggetto "rule" che l'app interpreta senza eval
# (la Content Security Policy rigorosa vieta Function()/eval). Sono ammesse solo queste forme.
ACH_PATTERNS = [
    (r's\.ls\.length\s*>=\s*(\d+)', lambda m: {'k': 'n', 'f': 'ls', 'min': int(m[1])}),
    (r's\.(xp|streak|ea|pq)\s*>=\s*(\d+)', lambda m: {'k': 'n', 'f': m[1], 'min': int(m[2])}),
    (r's\.ch\.includes\((\d+)\)', lambda m: {'k': 'ch', 'id': int(m[1])}),
    (r's\.ep', lambda m: {'k': 'ep'}),
    (r'exDone\(\)\s*(?:===|>=)\s*totL\(\)', lambda m: {'k': 'lessons', 'frac': 1}),
    (r'exDone\(\)\s*>=\s*Math\.ceil\(totL\(\)/2\)', lambda m: {'k': 'lessons', 'frac': 0.5}),
    (r'EXCH\.every\(function\(c\)\{return s\.ch\.includes\(c\.id\);\}\)', lambda m: {'k': 'examCh'}),
    (r'CH\.filter\(function\(c\)\{return c\.extra;\}\)\.every\(function\(c\)\{return c\.lessons\.every\(function\(l\)\{return s\.ls\.includes\(l\.id\);\}\);\}\)',
     lambda m: {'k': 'extra'}),
]
RULE_KINDS = {'n': {'f', 'min'}, 'ch': {'id'}, 'ep': set(), 'lessons': {'frac'}, 'examCh': set(), 'extra': set()}

def ach_rule(fn, rule, where):
    if rule is None:
        assert isinstance(fn, str), where + ': serve "fn" o "rule"'
        for pat, mk in ACH_PATTERNS:
            m = re.fullmatch(pat, fn.strip())
            if m:
                rule = mk(m)
                break
        assert rule, where + ': regola non supportata: ' + fn + ' (vedi ACH_PATTERNS in tools/build_content.py)'
    assert isinstance(rule, dict) and rule.get('k') in RULE_KINDS, where + ': rule.k non valido'
    assert set(rule) - {'k'} == RULE_KINDS[rule['k']], where + ': campi di rule non validi'
    if rule['k'] == 'n':
        assert rule['f'] in ('ls', 'xp', 'streak', 'ea', 'pq') and isinstance(rule['min'], int), where + ': rule n non valida'
    if rule['k'] == 'ch':
        assert isinstance(rule['id'], int), where + ': rule ch non valida'
    if rule['k'] == 'lessons':
        assert rule['frac'] in (0.5, 1), where + ': rule lessons non valida'
    return rule

CATALOG, stats = {}, []
for name in sorted(os.listdir(COURSES)):
    folder = os.path.join(COURSES, name)
    if not os.path.isdir(folder):
        continue
    c = build_course(folder)          # anche le cartelle "_modello" vengono validate
    if name.startswith('_'):
        continue
    assert c['id'] not in CATALOG, 'id di percorso ripetuto: ' + c['id']
    CATALOG[c['id']] = c
assert CATALOG, 'nessun percorso pubblicato in content-src/courses/'
data = json.dumps(CATALOG, ensure_ascii=False, separators=(',', ':'))
assert '</script' not in data.lower()

# Percorsi di esempio della MODALITÀ DEMO (content-src/demo/): entrano nel catalogo solo se demo.js ha attivato la demo.
DEMO_DIR = os.path.join(ROOT, 'content-src', 'demo')
DEMO = {}
for name in sorted(os.listdir(DEMO_DIR)) if os.path.isdir(DEMO_DIR) else []:
    folder = os.path.join(DEMO_DIR, name)
    if os.path.isdir(folder):
        c = build_course(folder)
        assert c['id'] not in CATALOG and c['id'] not in DEMO, 'id di percorso demo ripetuto: ' + c['id']
        DEMO[c['id']] = c
demo_data = json.dumps(DEMO, ensure_ascii=False, separators=(',', ':'))

import datetime, hashlib, base64
CONTENT_JS = os.path.join(ROOT, 'content.js')
# Content Security Policy di index.html: gli script scritti dentro la pagina sono permessi solo tramite la loro
# impronta SHA-256 (niente 'unsafe-inline'). Ogni modifica a uno script inline cambia l'impronta: qui si ricalcola.
INDEX = os.path.join(ROOT, 'index.html')
index_html = open(INDEX, encoding='utf-8').read()
inline = re.findall(r'<script>(.*?)</script>', index_html, re.S)
hashes = ' '.join("'sha256-%s'" % base64.b64encode(hashlib.sha256(x.encode('utf-8')).digest()).decode() for x in inline)
csp_re = re.compile(r"(<meta http-equiv=\"Content-Security-Policy\" content=\"[^\"]*?script-src )[^;]*(;)")
assert csp_re.search(index_html), 'manca la Content Security Policy in index.html'
index_new = csp_re.sub(lambda m: m.group(1) + "'self' " + hashes + m.group(2), index_html, count=1)
if '--check' not in sys.argv and index_new != index_html:
    with open(INDEX, 'w', encoding='utf-8') as fh:
        fh.write(index_new)
    index_html = index_new
# Versione = data + impronta dei file dell'app: cambia solo se cambia qualcosa.
ASSETS = ['./', './index.html', './content.js', './config.js', './cloud.js', './demo.js', './theme.css', './brand/kp-logo.svg', './fonts/plus-jakarta-sans-latin.woff2', './manifest.webmanifest',
          './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png']
# Area Admin (admin.js): fa parte della versione ma non è precaricata dal service worker (la scaricano solo gli amministratori)
LAZY = ['./admin.js']
# Livello di sicurezza: si aumenta di 1 (tools/livello-sicurezza.txt) quando un rilascio corregge una falla.
# Le app aperte con un livello più basso si aggiornano da sole, senza aspettare che qualcuno prema "AGGIORNA".
SEC = int(open(os.path.join(ROOT, 'tools', 'livello-sicurezza.txt'), encoding='utf-8').read().strip())
h = hashlib.sha256(data.encode('utf-8'))
h.update(str(SEC).encode())
h.update(demo_data.encode('utf-8'))
for a in ASSETS[1:] + LAZY:
    if a == './content.js':
        continue
    with open(os.path.join(ROOT, a[2:]), 'rb') as f:
        h.update(f.read())
with open(os.path.join(ROOT, 'tools', 'sw.template.js'), 'rb') as f:
    h.update(f.read())
digest = h.hexdigest()[:8]
old_version = None
if os.path.exists(CONTENT_JS):
    m = re.search(r"window\.APP_VERSION = '([^']+)'", open(CONTENT_JS, encoding='utf-8').read())
    old_version = m.group(1) if m else None
version = old_version if old_version and old_version.endswith(digest) else datetime.date.today().strftime('%Y.%m.%d') + '-' + digest

content_js = ('// Generato da tools/build_content.py a partire da content-src/courses/. Non modificare a mano.\n'
              "window.APP_VERSION = '%s';\n" % version + 'window.APP_SEC = %d;\n' % SEC + 'window._CATALOG = ' + data + ';\n'
              + ('if (window.KP_DEMO) Object.assign(window._CATALOG, ' + demo_data + ');\n' if DEMO else ''))
with open(os.path.join(ROOT, 'tools', 'sw.template.js'), encoding='utf-8') as f:
    tpl = f.read()
sw = tpl.replace('__VERSION__', version).replace('__PREFIX__', 'appianpath-').replace('__ASSETS__', json.dumps(ASSETS)).replace('__SEC__', str(SEC))
outputs = {CONTENT_JS: content_js, os.path.join(ROOT, 'sw.js'): sw, INDEX: index_new}
if '--check' in sys.argv:
    # Usato da verify.js: fallisce se content.js o sw.js non sono aggiornati rispetto ai sorgenti.
    stale = [os.path.basename(f) for f, txt in outputs.items()
             if not os.path.exists(f) or open(f, encoding='utf-8').read() != txt]
    if stale:
        sys.exit('DA RIGENERARE: ' + ', '.join(stale) + ' (esegui python3 -I tools/build_content.py)')
    print('content.js, sw.js e CSP di index.html aggiornati, versione', version)
    sys.exit(0)
# Percorsi già pubblicati: avvisa se sparisce una lezione, un capitolo o un percorso rispetto al content.js precedente.
# I progressi sono legati agli id: una lezione tolta non conta più nella percentuale; un id cambiato
# (es. lezioni rinumerate) fa perdere quella lezione a chi l'aveva completata. Per aggiungere lezioni usare id nuovi.
def ids_of(cat):
    out = {}
    for cid, co in cat.items():
        out[cid] = ({ls['id'] for ch in co['CHAPTERS'] for ls in ch['lessons']}, {ch['id'] for ch in co['CHAPTERS']})
    return out
if os.path.exists(CONTENT_JS):
    m = re.search(r"window\._CATALOG = (.*);\n", open(CONTENT_JS, encoding='utf-8').read())
    try:
        before, after = ids_of(json.loads(m.group(1))) if m else {}, ids_of(CATALOG)
    except Exception:
        before, after = {}, {}
    for cid, (ls0, ch0) in before.items():
        if cid not in after:
            print('ATTENZIONE: il percorso %s non c\'è più: chi lo seguiva non lo vede più (i suoi progressi restano su OneDrive)' % cid)
            continue
        gone_ls, gone_ch = sorted(ls0 - after[cid][0]), sorted(ch0 - after[cid][1])
        if gone_ch:
            print('ATTENZIONE: %s, capitoli tolti: %s' % (cid, ', '.join(map(str, gone_ch))))
        if gone_ls:
            print('ATTENZIONE: %s, lezioni tolte o con id cambiato: %s. Chi le aveva completate non le vede più contate; '
                  'se una lezione è stata solo spostata o rinominata, rimettile il suo id di prima.' % (cid, ', '.join(gone_ls)))
for f, txt in outputs.items():
    with open(f, 'w', encoding='utf-8') as fh:
        fh.write(txt)
print('versione:', version)

from collections import Counter
for c in CATALOG.values():
    print('%s (%s): capitoli %d | lezioni %d | domande esame %d %s' % (c['id'], c['kind'], len(c['CHAPTERS']), len(c['CONTENT']), len(c['EXAM']),
          dict(sorted(Counter(q['d'] for q in c['EXAM']).items())) if c['EXAM'] else ''))
