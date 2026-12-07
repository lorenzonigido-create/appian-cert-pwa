# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Serve locally (http://localhost:3456/) — needed for the service worker
npm start

# Live-reload during development (opens browser automatically)
npm run dev

# Run Playwright test suite (requires headless browser at /opt/pw-browsers)
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node verify.js

# Without npm: Python fallback
python -m http.server 3456
```

## Architecture

**App code lives in `index.html`** — HTML, CSS, and JS inline, no bundler, no framework, no runtime dependencies. Next to it:

- `content.js` — GENERATED: `window.APP_VERSION` + `window._D` (all content). Never edit by hand.
- `sw.js` — GENERATED from `tools/sw.template.js`: precaches the app files, cache-first; cache name `appianpath-<VERSION>`; Google Fonts stale-while-revalidate; other cross-origin requests (Graph, login, Anthropic API) are never cached. Waits for a `SKIP_WAITING` message, so `index.html` shows the "Nuova versione disponibile" banner (`#upd`).
- `manifest.webmanifest` + `icons/` (rendered from `tools/icon.svg` by `node tools/make_icons.js`).
- `appian-cert-pwa.html` — only a redirect to `index.html` (old URL).

**Release rule:** after ANY change to `index.html`, `content-src/`, the manifest, icons or the SW template, run `python3 -I tools/build_content.py` (new `APP_VERSION` = date + hash of all assets) and then `verify.js`. `verify.js` runs `build_content.py --check` and fails if `content.js`/`sw.js` are stale. Adding a new static file means adding it to `ASSETS` in `build_content.py`.

### Data layer (`_D` object, in `content.js`) — generated, do not edit by hand

Content source of truth is `content-src/` (one JSON per chapter, exam banks, achievements).
`python3 -I tools/build_content.py` validates it and writes `content.js` and `sw.js` (`index.html` reads `const _D = window._D;`).
The tool is dev-only: the app itself has no runtime dependencies.

- `_D.CONTENT` — lesson body HTML keyed by lesson ID (e.g. `"1.1"`, `"3.2"`)
- `_D.CHAPTERS` — 7 exam chapters (one per official exam domain: `dom` 1–7, weight `w` in %) + 1 extra chapter (`extra: true`, not counted for progress, always unlocked). Each has `lessons[]` (quiz), `cQuiz[]` (chapter test), `docs`, `map`, `summary`
- `_D.EXAM` — exam bank `{q, opts[], ans, d}`; `d` = domain 1–7. Options are shuffled at runtime (`shQ`), so `ans` position in the source does not matter
- `_D.ACHS` — achievement definitions (`fn` is evaluated with `s` = state; may call `exDone()`, `totL()`, `EXCH`)

These are aliased near the top of the main script: `const CONTENT`, `const CH`, `const EXAM`, `const ACHS_DEF`.

### State management

Two `localStorage` keys:
- `apc_v9` — user progress (migrated from `apc_v8`: XP/streak kept, lessons reset because chapter IDs changed): `{xp, streak, ls[] (lesson IDs), ch[] (chapter IDs), earned[], ea (exam attempts), ep (passed), gDone, notif, ...}`. Loaded by `loadS()`, saved by `saveS()`.
- `apc_uq` — community questions contributed via the SHARE tab. Loaded into `UQ[]` array. Managed by `saveUQ()` / `loadUQ()`.

### Screen rendering

The HTML has 6 empty `<div class="screen">` elements (`#s-home`, `#s-road`, `#s-learn`, `#s-ai`, `#s-exam`, `#s-contrib`). Navigation calls `go(tab)` (line 312) which toggles the active screen and calls the render function for that tab.

| Tab | Nav `data-t` | Render function |
|-----|-------------|-----------------|
| Home | `home` | `rHome()` |
| Roadmap | `road` | `rRoad()` |
| Learn | `learn` | `rLearn()` → `oCh(id)` → `oLs(chId, lsId)` |
| AI Tutor | `ai` | `rAI()` |
| Exam | `exam` | `rExam()` → `renderEX()` |
| Share | `contrib` | `rContrib()` |

All render functions build innerHTML strings and set `sc.innerHTML = h`. No virtual DOM.

### Quiz engine

`startQuiz(qs, containerId, onDone, title)` renders an interactive quiz into any container div. Used for both lesson quizzes and chapter tests. State is stored in `QS[containerId]`.

### Exam flow

`stEX()` → `drawExam()` picks `EXAM_N` (60) questions weighted by domain (`examQuotas()`, largest remainder: 9/5/8/10/11/8/9), from `EXAM` + community `UQ` with a domain, starts the `EXAM_SEC` timer. Pass mark `PASS` = 73% (official Associate Developer cut score). Result screen shows score per domain → `renderEX()` renders current question → `exP(i)` records answer → `exN(d)` navigates → `subEX()` calculates score and shows result. State in the `EX` object: `{ph: 'intro'|'exam'|'result', qs[], ans{}, cur, left, tmr}`.

### Key CSS classes

`.qopt` — quiz/exam answer buttons; `.qopt.sel` — selected; `.qopt.correct` / `.qopt.wrong` — after reveal. `.qtext` — question text. `#ex-t` — exam timer. `.ci` — text input fields in SHARE form. `.btn.bp` — primary orange button. `.card` — card container.

### Doc link base URL

All Appian documentation links use `https://docs.appian.com/suite/help/26.10/` (26.4 is not a real version; the URL silently serves the latest). Check new links exist before using them: page names changed across versions (e.g. `interface_object.html`, `Record_Type_Object.html`, `record-type-relationships.html`). `verify.js` asserts every lesson link uses 26.10. Broken URL patterns to avoid: `Appian_Designer`, `Deployment.html`, `Working_with_Data`, `Read-Only_Grid`, `Object_Security.html`, `Appian_AI_Overview`, `Appian_RPA`.

### Adding exam questions

Add to `content-src/exam-new.json`: `{"d":N,"q":"...","opts":["A","B","C","D"],"ans":N}` (`d` = domain 1–7, `ans` 0-indexed), then run `tools/build_content.py` (it rejects duplicates, missing domains and repeated options) and `verify.js`. Every fact must be checkable in the Appian docs.

### Testing

`verify.js` drives the app with Playwright (Chromium). All 6 tabs are exercised end-to-end. Key selectors: `#s-home .sg` (stats), `.card` (chapter/lesson cards with `onclick` containing `oCh`/`oLs`), `.qopt` (quiz options), `[onclick="stEX()"]` (exam start), `#ex-t` (timer), `#cq-q` (SHARE textarea), `.ans-btn` (answer selector). After `cqAns()` is called, the SHARE form re-renders — always re-fetch DOM references.
