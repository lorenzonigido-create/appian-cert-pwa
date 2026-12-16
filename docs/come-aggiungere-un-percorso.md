# KP Academy: come aggiungere un percorso, un modulo o un onboarding

Versione online della guida (con commenti): https://claude.ai/artifact/EUJQf791URrLvxa7DxtAaB

## In breve

Non serve toccare il codice: un percorso è una cartella di file di testo (JSON) e l'app lo pubblica da sola dopo una build.

| Cosa vuoi fare | Cosa si tocca | Tempo indicativo |
| --- | --- | --- |
| Aggiungere un modulo (capitolo) o lezioni a un percorso esistente | un nuovo file `chN.json` nella cartella del percorso | 1-2 ore per capitolo |
| Creare un onboarding su un progetto | una copia della cartella modello, con i propri capitoli | mezza giornata per 3-4 capitoli |
| Creare un nuovo percorso di certificazione | come l'onboarding, più domini d'esame e banco domande | qualche giorno |

Due modi di farlo:

- **Il più semplice: chiederlo a Claude nel progetto.** Si mandano i contenuti (documento, appunti, link), Claude li trasforma in percorso, esegue i controlli e apre la modifica su GitHub.
- **In autonomia:** seguendo i passi qui sotto. Servono Python 3 (build), Node.js (test) e accesso al repository.

## Come è fatto un percorso

```
content-src/courses/
  acd/                      percorso Associate Developer (pubblicato)
  _modello-onboarding/      modello da copiare (non pubblicato: inizia con _)
  onboarding-progetto-x/    il tuo nuovo percorso
    course.json             scheda del percorso
    ch1.json, ch2.json …    un file per capitolo, in ordine numerico
    achievements.json       traguardi (facoltativo)
    exam-*.json             banco domande d'esame (solo certificazioni)
```

L'`id` del percorso è permanente: progressi su OneDrive, righe SharePoint e assegnazioni sono legati a lui. Minuscole, cifre e trattini (es. `onboarding-progetto-x`); non si cambia dopo la pubblicazione.

## Nuovo onboarding, passo passo

1. **Copia la cartella modello** `content-src/courses/_modello-onboarding` con un nome senza `_`, es. `onboarding-progetto-x`.
2. **Compila `course.json`** (`order` 2 o più, così Associate Developer resta il primo):

```json
{
 "id": "onboarding-progetto-x",
 "order": 2,
 "kind": "onboarding",
 "icon": "🧭",
 "title": "Onboarding Progetto X",
 "short": "Progetto X",
 "desc": "Allineamento sul Progetto X: obiettivi, persone, ambienti e regole del team.",
 "roadmapIntro": "Segui i capitoli in ordine: alla fine conosci il progetto e sai come lavorare nel team.",
 "ai": {
  "system": "Sei un tutor per l'onboarding sul Progetto X. Rispondi in italiano, in modo conciso, usando solo le informazioni del percorso. Se non sai qualcosa, dillo.",
  "suggestions": ["Chi sono i referenti del progetto?", "Come funziona il rilascio in produzione?"]
 }
}
```

3. **Scrivi i capitoli**, un file `ch1.json`, `ch2.json`, … Esempio (una domanda per quiz per brevità; nella realtà 5):

```json
{
 "id": 1,
 "emoji": "🏁",
 "title": "Il progetto in breve",
 "xp": 60,
 "docs": "https://azienda.sharepoint.com/sites/ProgettoX",
 "summary": "Obiettivi del progetto, referenti e regole di lavoro del team.",
 "map": {"c": "PROGETTO X", "n": ["Obiettivi", "Referenti", "Ambienti", "Rilasci"]},
 "lessons": [
  {
   "id": "1.1",
   "title": "Obiettivi e referenti",
   "dur": "5 min",
   "docs": "https://azienda.sharepoint.com/sites/ProgettoX",
   "html": "<h4>Obiettivi</h4><p>Il Progetto X digitalizza le richieste di rimborso.</p><h4>Referenti</h4><ul><li><strong>Product owner</strong>: Maria Rossi</li></ul><div class='tip'>Per dubbi funzionali scrivi prima nel canale Teams del progetto.</div>",
   "quiz": [
    {"q": "Chi decide le priorità funzionali?", "opts": ["Il product owner", "Il tech lead", "Il cliente finale", "Chi apre il ticket"], "ans": 0}
   ]
  }
 ],
 "cQuiz": [
  {"q": "Dove si chiede per primo un chiarimento funzionale?", "opts": ["Nel canale Teams del progetto", "Via email al cliente", "Al supporto Appian", "In un ticket di bug"], "ans": 0}
 ]
}
```

4. **Regole per i contenuti**
   - Ogni domanda ha 4 opzioni diverse; `ans` è la posizione della giusta contando da 0. L'app mescola le opzioni.
   - 5 domande per lezione e almeno 5 nel test di capitolo: la lezione si completa con almeno il 67% (4 su 5).
   - Gli `id` delle lezioni (`1.1`, `1.2`, `2.1` …) non si ripetono nel percorso.
   - HTML ammesso: `<h4>`, `<p>`, `<ul>`/`<li>`, `<strong>`, `<code>`, `<a href='https://…'>`, `<div class='tip'>`, `<div class='warn'>` (la build rifiuta immagini, script, `style=` e `on…=` per sicurezza). Dentro l'HTML apici singoli: le virgolette doppie chiudono il testo JSON.
   - `"extra": true` in un capitolo = facoltativo, sempre aperto, non conta per il completamento.
5. **Traguardi:** `achievements.json` del modello va bene così.
6. **Build e test:** `python3 -I tools/build_content.py` (Windows: `py tools\build_content.py`), poi `npm test` (deve finire con `FAIL: 0`).
7. **Pubblica:** commit e push; quando la modifica entra in `main` gli utenti vedono "Nuova versione disponibile".

## Aggiungere un modulo o lezioni a un percorso esistente

| Caso | Come si fa | Attenzione |
| --- | --- | --- |
| Nuova lezione in un capitolo | nuovo elemento in `lessons` con il primo `id` libero (es. `3.5`) | 5 domande di quiz |
| Nuovo capitolo in un onboarding | nuovo file `ch5.json` con `"id": 5` | nessuno |
| Approfondimento in Associate Developer | nuovo capitolo con `"extra": true` | fuori esame |
| Nuovo capitolo d'esame in Associate Developer | non si fa | i 7 capitoli seguono i 7 domini ufficiali |

In Associate Developer ogni fatto deve essere verificabile nella documentazione Appian, con link alla versione 26.10.

### Cosa succede a chi sta già studiando

I progressi sono legati all'`id` di ogni lezione e capitolo, quindi un aggiornamento non cancella niente.

| Modifica | Effetto sulle persone |
| --- | --- |
| Lezione nuova | La percentuale scende un poco (c'è una lezione in più da fare). Chi era più avanti non si ritrova bloccato: i capitoli già iniziati restano aperti. |
| Testo, quiz o link di una lezione cambiati | Nessuno: la lezione resta completata. Gli errori sulle domande riscritte compaiono in Admin come "Domanda non più presente". |
| Lezione tolta | Non conta più nella percentuale, né nell'app né in Admin. |
| `id` di una lezione cambiato (es. lezioni rinumerate) | Chi l'aveva completata la perde. Per inserire una lezione in mezzo usa un `id` nuovo (es. `3.5`) e lascia gli altri come sono: l'ordine lo decide la posizione nel file. |
| Capitolo con il test già superato che riceve lezioni nuove | Resta "superato"; la lezione nuova compare da fare. |
| Percorso tolto dal catalogo | Sparisce dall'app; i progressi restano su OneDrive e tornano se il percorso viene ripubblicato con lo stesso `id`. |

`build_content.py` avvisa con **ATTENZIONE** se rispetto alla versione precedente manca una lezione, un capitolo o un percorso: se è un errore (un `id` cambiato per sbaglio), rimetti l'`id` di prima.

L'aggiornamento arriva da solo: dopo la pubblicazione chi apre l'app vede "Nuova versione disponibile" e con AGGIORNA passa alla nuova versione, senza perdere i progressi. In Admin le percentuali sono subito calcolate sul percorso aggiornato, anche per chi non ha ancora aperto la nuova versione.

## Nuovo percorso di certificazione (con esame)

1. In `course.json`: `"kind": "cert"` e il blocco `exam` (valori della certificazione, dalla pagina ufficiale Appian Community):

```json
"exam": {"n": 60, "sec": 3600, "pass": 73, "source": "https://community.appian.com/learn/certifications/...", "note": "Formato ufficiale: 60 domande, 60 minuti, soglia 73%."}
```

2. Un capitolo per dominio con `"dom"` (1, 2, 3 …) e `"w"` (peso %); i pesi sommano a 100.
3. Domande in `exam-….json`: `[{"d": 1, "q": "…?", "opts": ["…", "…", "…", "…"], "ans": 0}]`. Almeno `n` domande, meglio il doppio.
4. Facoltativo: `ai.kb` = parole chiave → lezioni per il tutor offline, es. `[{"keys": ["record type"], "ids": ["4.1"]}]`.

## Pubblicare, assegnare ed errori comuni

Il percorso pubblicato compare nella Home (pulsante "Percorsi"). Per assegnarlo: KP Academy Admin → **Percorsi e assegnazioni** → percorso, persona/gruppo/tutti, scadenza → **Assegna**.

| Messaggio della build | Causa | Rimedio |
| --- | --- | --- |
| `id non valido` | maiuscole, spazi o accenti nell'`id` | minuscole, cifre, trattini |
| `servono 4 opzioni` / `opzioni duplicate` | 3 o 5 risposte, o due uguali | 4 opzioni diverse |
| `ans non valido` | `ans` fuori da 0-3 | 0 = prima, 3 = ultima |
| `lezione ripetuta` | due lezioni con lo stesso `id` | numerazione unica |
| `lezione … senza quiz` | lezione senza domande | almeno una, meglio 5 |
| `tag non ammesso` / `attributo non ammesso` | HTML fuori dall'elenco del punto 4 (es. `<img>`, `<script>`, `style=`, `onclick=`) | usa solo i tag dell'elenco e l'attributo `class` |
| `link non valido` | link che non inizia con `https://` o contiene spazi o virgolette | link completo `https://…` |
| `regola non supportata` | `fn` di un traguardo scritto a mano in una forma nuova | copia una regola da `achievements.json` del modello |
| `JSON non valido in …` | virgola mancante o virgolette doppie nell'HTML | controlla riga e colonna indicate |

Da non fare: cambiare l'`id` di un percorso pubblicato; rinumerare lezioni già pubblicate. Per ritirare un percorso senza perdere dati, rinomina la cartella con `_` davanti.
