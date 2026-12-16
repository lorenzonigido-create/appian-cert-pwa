# KP Academy (ex AppianPath)

PWA mobile-first con percorsi di studio: oggi la certificazione **Appian Certified Associate Developer**, domani altre certificazioni e l'onboarding sui progetti.

## Caratteristiche

- 🗂️ **Più percorsi** — certificazioni e onboarding, ognuno con capitoli, quiz, progressi e (se serve) esame propri; l'admin li assegna a persone o gruppi con scadenza

- 📚 **7 capitoli, uno per dominio ufficiale dell'esame** (con il suo peso) + 1 capitolo di approfondimento fuori esame: 30 lezioni con quiz, test di capitolo e flashcard
- 🎯 **149 domande d'esame** classificate per dominio, verificate sulla documentazione Appian 26.10
- 🏆 **Simulatore d'esame** — 60 domande pesate per dominio, 60 minuti, soglia 73% (formato della pagina ufficiale), risultato per dominio
- 👥 **Tab SHARE** — aggiungi domande che ricordi dall'esame reale
- 🤖 **AI Tutor** — knowledge base locale offline + API Anthropic opzionale
- ☁️ **Microsoft 365** (opzionale) — login aziendale, progressi sincronizzati su OneDrive tra più dispositivi, domande condivise tra colleghi su SharePoint
- 🛠️ **Sezione Admin** nella stessa app, visibile solo agli amministratori (ruolo `Admin` in Entra ID): progressi, tempo di studio, errori frequenti, simulazioni, moderazione delle domande, percorsi e assegnazioni, export CSV. Il suo codice (`admin.js`) si scarica solo quando un amministratore la apre
- 📱 **Installabile** come PWA su Android/Desktop (e iOS da "Aggiungi a Home"), funziona offline, si aggiorna da sola

---

## Prova in modalità demo (senza Microsoft 365)

Per provare o presentare tutta l'app, compresa **KP Academy Admin**, prima di collegare il tenant:

**Windows, senza installare nulla**
1. Scarica la cartella dell'app (su GitHub: **Code → Download ZIP**) ed estraila.
2. Doppio click su **`avvia-demo.bat`**. Se Windows mostra "PC protetto", scegli *Ulteriori informazioni → Esegui comunque*.
3. Si apre il browser su `http://localhost:3456/` in modalità demo. Lascia aperta la finestra nera finché usi l'app.

**Con Node.js o Python** (`npm start` o `python -m http.server 3456`): apri `http://localhost:3456/?demo`.

In demo:
- "Accedi con Microsoft" apre una scelta tra 6 persone fittizie; **Giulia Rossi** è l'amministratrice.
- OneDrive e SharePoint sono simulati nel browser: progressi, riepiloghi per l'admin, domande condivise,
  moderazione, gruppi e assegnazioni funzionano come con il tenant, con dati di esempio già pronti.
- La fascia gialla in alto permette di passare dall'app all'Admin, cambiare persona, **ricominciare** (dati di esempio
  ricreati da capo) o uscire dalla demo (`?demo=0`).
- Nessuna richiesta parte verso Microsoft: la demo mostra le funzioni, non prova il collegamento reale al tenant.

`?demo` funziona solo da questo PC (localhost). Per una demo pubblicata online serve `demo: true` in `config.js`
(da non usare nella versione per gli sviluppatori).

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

Esegue 93 check headless: tutti i tab dell'app, logica d'esame, migrazione dei progressi, build aggiornata, service worker, uso offline, avviso di nuova versione e, con un Microsoft 365 simulato, login, sincronizzazione tra due dispositivi, scadenza della sessione e pannello admin, gruppi, assegnazioni e cambio di percorso (richiede Playwright installato).

---

## Struttura

```
index.html             # App (HTML, CSS e JS inline)
content.js             # Dati e versione dell'app (GENERATO da tools/build_content.py)
sw.js                  # Service worker (GENERATO da tools/sw.template.js)
manifest.webmanifest   # Manifest PWA (nome, colori, icone)
icons/                 # Icone 192/512, maskable e apple-touch (da tools/make_icons.js)
config.js              # Configurazione Microsoft 365 (unico file da compilare per il vostro tenant)
cloud.js               # Login Microsoft (PKCE) e Microsoft Graph: OneDrive, SharePoint
admin.js               # Sezione Admin (scaricata solo dagli amministratori)
admin/                 # Vecchio indirizzo della app Admin separata: porta a index.html#admin
appian-cert-pwa.html   # Reindirizza a index.html (vecchio indirizzo)
content-src/courses/   # Un percorso per cartella (capitoli, domande, traguardi); _modello-onboarding = modello
tools/                 # build_content.py, sw.template.js, icon.svg, make_icons.js, mock-m365.js (solo test)
verify.js              # Suite test Playwright
screenshots/           # Screenshot generati dai test
appian-cert-app.jsx    # Bozza React originale (riferimento)
```

## Collegamento a Microsoft 365

Finché `config.js` è vuoto l'app funziona solo in locale. Per attivare login, sincronizzazione e sezione Admin servono una registrazione in Entra ID (piattaforma SPA, permessi delegati `Files.ReadWrite.AppFolder` e `Sites.Selected` con consenso amministratore, accesso dell'app concesso al solo sito KP Academy, "Assegnazione utente obbligatoria", ruolo dell'app `Admin` assegnato agli amministratori), un sito SharePoint con l'elenco `KPAcademy_Utenti` (colonne `Percorso`, `Nome` e `Dati`, permessi "solo elementi propri"), la cartella `KPAcademy/community` (scrivibile dai membri) e la cartella `KPAcademy/admin` (sola lettura per i membri, modifica solo per gli amministratori). Poi si compila `config.js` e si pubblica.

## Pubblicare un aggiornamento

1. Modifica `content-src/courses/<percorso>/*.json` o `index.html`. Per un nuovo percorso copia `content-src/courses/_modello-onboarding/` (istruzioni nel suo README).
2. Se l'aggiornamento corregge una falla di sicurezza, aumenta di 1 il numero in `tools/livello-sicurezza.txt`: le app aperte si aggiornano da sole.
3. `python3 -I tools/build_content.py` — rigenera `content.js` e `sw.js` con una nuova versione (data + hash dei file).
4. `npm test` — deve essere tutto verde (il test fallisce se hai dimenticato il passo 3).
5. Commit e push: chi ha l'app aperta vede "Nuova versione disponibile" e aggiorna con un tocco.

---

## Certificazione Appian Certified Associate Developer

Dalla [pagina ufficiale](https://community.appian.com/learn/certifications/p/associate-developer) (blueprint aggiornato il 2 ottobre 2023):

- **60 domande**, **60 minuti**, **soglia 73%**
- Domini: Introduzione alla piattaforma 14% · Principi generali 9% · Persistenza dei dati 13% · Process model 17% · Interface design 19% · Record 13% · Expression rule 15%
