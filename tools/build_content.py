#!/usr/bin/env python3
"""Genera l'oggetto _D da content-src/ e lo inserisce in appian-cert-pwa.html.
Strumento solo per lo sviluppo: l'app resta senza dipendenze a runtime.
Uso: python3 -I tools/build_content.py
"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'content-src')
HTML = os.path.join(ROOT, 'appian-cert-pwa.html')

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

with open(HTML, encoding='utf-8') as f:
    html = f.read()
start = html.index('const _D = ')
end = html.index('\nconst CONTENT', start)
html = html[:start] + 'const _D = ' + data + ';' + html[end:]
with open(HTML, 'w', encoding='utf-8') as f:
    f.write(html)

from collections import Counter
print('capitoli:', len(chapters), '| lezioni:', len(content), '| domande esame:', len(exam),
      '| per dominio:', dict(sorted(Counter(q['d'] for q in exam).items())))
