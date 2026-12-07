# Appian Cert PWA

PWA mobile-first per lo studio della certificazione **Appian Certified Associate Developer**.

## Caratteristiche

- 📚 **7 capitoli, uno per dominio ufficiale dell'esame** (con il suo peso) + 1 capitolo di approfondimento fuori esame: 30 lezioni con quiz, test di capitolo e flashcard
- 🎯 **149 domande d'esame** classificate per dominio, verificate sulla documentazione Appian 26.10
- 🏆 **Simulatore d'esame** — 60 domande pesate per dominio, 60 minuti, soglia 73% (formato della pagina ufficiale), risultato per dominio
- 👥 **Tab SHARE** — aggiungi domande che ricordi dall'esame reale
- 🤖 **AI Tutor** — knowledge base locale offline + API Anthropic opzionale
- 📱 **Installabile** come PWA su Android/Desktop (e iOS da "Aggiungi a Home"), funziona offline, si aggiorna da sola

---

## Avvio in locale

### Opzione 1 — Apertura diretta (solo anteprima)

Apri `index.html` nel browser con doppio click. L'app funziona, ma senza installazione,
uso offline e aggiornamenti automatici: il service worker richiede un server (http://localhost o HTTPS).

### Opzione 2 — Server locale con Node.js (consigliato)

```bash
git clone https://github.com/lorenzonigido-create/appian-cert-pwa.git
cd appian-cert-pwa
npm start
```

Poi apri: [http://localhost:3456/](http://localhost:3456/)

> `npm start` usa `npx serve` — nessun `npm install` necessario.

### Opzione 3 — Live reload durante lo sviluppo

```bash
npm run dev
```

Apre automaticamente il browser e ricarica ad ogni salvataggio.

### Opzione 4 — Python (se non hai Node)

```bash
python -m http.server 3456
```

Poi apri: [http://localhost:3456/](http://localhost:3456/)

---

## Test automatici (Playwright)

```bash
npm test
```

Esegue 47 check headless: tutti i tab dell'app, logica d'esame, migrazione dei progressi, build aggiornata, service worker, uso offline e avviso di nuova versione (richiede Playwright installato).

---

## Struttura

```
index.html             # App (HTML, CSS e JS inline)
content.js             # Dati e versione dell'app (GENERATO da tools/build_content.py)
sw.js                  # Service worker (GENERATO da tools/sw.template.js)
manifest.webmanifest   # Manifest PWA (nome, colori, icone)
icons/                 # Icone 192/512, maskable e apple-touch (da tools/make_icons.js)
appian-cert-pwa.html   # Reindirizza a index.html (vecchio indirizzo)
content-src/           # Fonte dei contenuti (capitoli, domande, traguardi)
tools/                 # build_content.py, sw.template.js, icon.svg, make_icons.js
verify.js              # Suite test Playwright
screenshots/           # Screenshot generati dai test
appian-cert-app.jsx    # Bozza React originale (riferimento)
```

## Pubblicare un aggiornamento

1. Modifica `content-src/*.json` o `index.html`.
2. `python3 -I tools/build_content.py` — rigenera `content.js` e `sw.js` con una nuova versione (data + hash dei file).
3. `npm test` — deve essere tutto verde (il test fallisce se hai dimenticato il passo 2).
4. Commit e push: chi ha l'app aperta vede "Nuova versione disponibile" e aggiorna con un tocco.

---

## Certificazione Appian Certified Associate Developer

Dalla [pagina ufficiale](https://community.appian.com/learn/certifications/p/associate-developer) (blueprint aggiornato il 2 ottobre 2023):

- **60 domande**, **60 minuti**, **soglia 73%**
- Domini: Introduzione alla piattaforma 14% · Principi generali 9% · Persistenza dei dati 13% · Process model 17% · Interface design 19% · Record 13% · Expression rule 15%
