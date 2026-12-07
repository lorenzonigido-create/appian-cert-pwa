#!/usr/bin/env python3
"""Genera content.js (dati _D + versione) da content-src/ e sw.js da tools/sw.template.js.
Strumento solo per lo sviluppo: l'app resta senza dipendenze a runtime.
Uso: python3 -I tools/build_content.py
"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'content-src')

def load(name):
    with open(os.path.join(SRC, name), encoding='utf-8') as f:
        return json.load(f)

def check_q(q, where):
    assert isinstance(q.get('q'), str) and q['q'].strip(), where
    assert isinstance(q.get('opts'), list) and len(q['opts']) == 4, where + ': servono 4 opzioni'
    assert len(set(q['opts'])) == 4, where + ': opzioni duplicate'
    assert isinstance(q.get('ans'), int) and 0 <= q['ans'] < 4, where + ': ans non valido'

content, chapters = {}, []
for n in range(1, 9):
    ch = load('ch%d.json' % n)
    lessons = []
    for ls in ch['lessons']:
        content[ls['id']] = ls['html']
        for i, q in enumerate(ls['quiz']):
            check_q(q, 'lezione %s q%d' % (ls['id'], i))
        lessons.append({k: ls[k] for k in ('id', 'title', 'dur', 'docs', 'quiz')})
    for i, q in enumerate(ch['cQuiz']):
        check_q(q, 'capitolo %s q%d' % (ch['id'], i))
    out = {k: v for k, v in ch.items() if k != 'lessons'}
    out['lessons'] = lessons
    chapters.append(out)

exam = load('exam-reviewed.json') + load('exam-new.json')
seen = set()
for i, q in enumerate(exam):
    check_q(q, 'esame q%d' % i)
    assert q.get('d') in range(1, 8), 'esame q%d: dominio mancante' % i
    assert q['q'] not in seen, 'esame: domanda duplicata: ' + q['q']
    seen.add(q['q'])

achs = load('achievements.json')
D = {'CONTENT': content, 'CHAPTERS': chapters, 'EXAM': exam, 'ACHS': achs}
data = json.dumps(D, ensure_ascii=False, separators=(',', ':'))
assert '</script' not in data.lower()

import datetime, hashlib
CONTENT_JS = os.path.join(ROOT, 'content.js')
# Versione = data + impronta dei file dell'app: cambia solo se cambia qualcosa.
ASSETS = ['./', './index.html', './content.js', './config.js', './cloud.js', './manifest.webmanifest',
          './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png']
# AppianPath Admin: app separata in admin/, con il suo service worker (percorsi relativi a admin/)
ADMIN_ASSETS = ['./', './index.html', './manifest.webmanifest', '../content.js', '../config.js', '../cloud.js',
                '../icons/icon-192.png', '../icons/icon-512.png', '../icons/maskable-512.png', '../icons/apple-touch-icon.png']
h = hashlib.sha256(data.encode('utf-8'))
for a in ASSETS[1:] + ['./admin/index.html', './admin/manifest.webmanifest']:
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

content_js = ('// Generato da tools/build_content.py a partire da content-src/. Non modificare a mano.\n'
              "window.APP_VERSION = '%s';\n" % version + 'window._D = ' + data + ';\n')
with open(os.path.join(ROOT, 'tools', 'sw.template.js'), encoding='utf-8') as f:
    tpl = f.read()
sw = tpl.replace('__VERSION__', version).replace('__PREFIX__', 'appianpath-').replace('__ASSETS__', json.dumps(ASSETS))
sw_admin = tpl.replace('__VERSION__', version).replace('__PREFIX__', 'appianpath-admin-').replace('__ASSETS__', json.dumps(ADMIN_ASSETS))
outputs = {CONTENT_JS: content_js, os.path.join(ROOT, 'sw.js'): sw, os.path.join(ROOT, 'admin', 'sw.js'): sw_admin}
if '--check' in sys.argv:
    # Usato da verify.js: fallisce se content.js o sw.js non sono aggiornati rispetto ai sorgenti.
    stale = [os.path.basename(f) for f, txt in outputs.items()
             if not os.path.exists(f) or open(f, encoding='utf-8').read() != txt]
    if stale:
        sys.exit('DA RIGENERARE: ' + ', '.join(stale) + ' (esegui python3 -I tools/build_content.py)')
    print('content.js e sw.js aggiornati, versione', version)
    sys.exit(0)
for f, txt in outputs.items():
    with open(f, 'w', encoding='utf-8') as fh:
        fh.write(txt)
print('versione:', version)

from collections import Counter
print('capitoli:', len(chapters), '| lezioni:', len(content), '| domande esame:', len(exam),
      '| per dominio:', dict(sorted(Counter(q['d'] for q in exam).items())))
