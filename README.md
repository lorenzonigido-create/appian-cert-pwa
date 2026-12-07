# Appian Cert PWA

PWA mobile-first per lo studio della certificazione **Appian Certified Associate Developer**.

## Caratteristiche

- 📚 **7 capitoli, uno per dominio ufficiale dell'esame** (con il suo peso) + 1 capitolo di approfondimento fuori esame: 30 lezioni con quiz, test di capitolo e flashcard
- 🎯 **149 domande d'esame** classificate per dominio, verificate sulla documentazione Appian 26.10
- 🏆 **Simulatore d'esame** — 60 domande pesate per dominio, 60 minuti, soglia 73% (formato della pagina ufficiale), risultato per dominio
- 👥 **Tab SHARE** — aggiungi domande che ricordi dall'esame reale
- 🤖 **AI Tutor** — knowledge base locale offline + API Anthropic opzionale
- 📱 **Installabile** come PWA su iOS/Android/Desktop

---

## Avvio in locale

### Opzione 1 — Apertura diretta (più semplice)

Scarica `appian-cert-pwa.html` e aprilo nel browser con doppio click.  
Funziona completamente offline, nessun server necessario.

### Opzione 2 — Server locale con Node.js (consigliato per PWA)

```bash
git clone https://github.com/lorenzonigido-create/appian-cert-pwa.git
cd appian-cert-pwa
npm start
```

Poi apri: [http://localhost:3456/appian-cert-pwa.html](http://localhost:3456/appian-cert-pwa.html)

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

Poi apri: [http://localhost:3456/appian-cert-pwa.html](http://localhost:3456/appian-cert-pwa.html)

---

## Test automatici (Playwright)

```bash
npm test
```

Esegue 39 check headless su tutti i tab dell'app, sulla logica d'esame e sulla migrazione dei progressi (richiede Playwright installato).

---

## Struttura

```
appian-cert-pwa.html   # App completa (single-file PWA)
content-src/           # Fonte dei contenuti (capitoli, domande, traguardi)
tools/build_content.py # Valida content-src/ e aggiorna i dati nell'HTML
package.json           # Script npm start / dev / test
verify.js              # Suite test Playwright (29 check)
screenshots/           # Screenshot generati dai test
appian-cert-app.jsx    # Bozza React originale (riferimento)
```

---

## Certificazione Appian Certified Associate Developer

Dalla [pagina ufficiale](https://community.appian.com/learn/certifications/p/associate-developer) (blueprint aggiornato il 2 ottobre 2023):

- **60 domande**, **60 minuti**, **soglia 73%**
- Domini: Introduzione alla piattaforma 14% · Principi generali 9% · Persistenza dei dati 13% · Process model 17% · Interface design 19% · Record 13% · Expression rule 15%
