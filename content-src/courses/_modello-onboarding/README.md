# Come creare un nuovo percorso

Ogni cartella in `content-src/courses/` è un percorso (una certificazione o un onboarding).
Le cartelle che iniziano con `_` vengono controllate dalla build ma non pubblicate: questa è il modello.

1. Copia questa cartella con un nome senza `_` (es. `content-src/courses/onboarding-progetto-x/`).
2. In `course.json` cambia `id` (lettere minuscole, cifre e trattini; non cambiarlo più dopo la pubblicazione:
   progressi e dati SharePoint sono legati all'id), `title`, `desc`, `kind` (`cert` o `onboarding`), `icon`, `order`.
3. Scrivi i capitoli in `ch1.json`, `ch2.json`, … (ordine numerico). Ogni capitolo ha lezioni con quiz (4 opzioni, `ans` 0-3)
   e un test di capitolo (`cQuiz`). `"extra": true` = capitolo facoltativo, sempre aperto, non conta per il completamento.
4. Facoltativo, solo per le certificazioni: blocco `exam` in `course.json` (`n` domande, `sec` secondi, `pass` soglia %),
   campi `dom` (dominio) e `w` (peso %) in ogni capitolo d'esame, e uno o più file `exam*.json` con domande `{q, opts, ans, d}`.
   Senza `exam` il percorso non ha la simulazione d'esame.
5. Facoltativo: `achievements.json` (traguardi; la regola `fn` deve avere una delle forme di `ACH_PATTERNS` in
   `tools/build_content.py`, che la traduce in `rule` perché l'app non esegue codice) e il blocco `ai` (istruzioni e domande suggerite per l'AI Tutor;
   `kb` = parole chiave → lezioni per la risposta offline).
6. `python3 -I tools/build_content.py` poi `npm test`, poi commit e push. Il nuovo percorso compare nell'app
   e in KP Academy Admin, dove si può assegnare a persone o gruppi.

> Guida passo passo (con esempio pronto da copiare): `docs/come-aggiungere-un-percorso.md` e online https://claude.ai/artifact/EUJQf791URrLvxa7DxtAaB
