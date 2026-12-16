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

- `content.js` — GENERATED: `window.APP_VERSION` + `window._CATALOG` (every published course, keyed by course id). Never edit by hand.
- `sw.js` — GENERATED from `tools/sw.template.js`: precaches the app files, cache-first; cache name `appianpath-<VERSION>`; other cross-origin requests (Graph, login, Anthropic API) are never cached. Waits for a `SKIP_WAITING` message, so `index.html` shows the "Nuova versione disponibile" banner (`#upd`).
- `theme.css` — shared design tokens for app AND admin (Keypartner brand from keypartner.com: navy `#2A327C`, mint `#35F1CF`, yellow `#F4F91C`; font Plus Jakarta Sans self-hosted in `fonts/`, OFL). Light/dark via `data-theme` on `<html>`, set by a small inline script in each page's `<head>` from `localStorage.apc_theme` (`auto`|`light`|`dark`; `setTheme()`, `themePref()`). Use the CSS variables (`--accent`/`--on-accent`, `--green`, `--red`, `--blue`, `--purple`, `--bg*`, `--text*`, `--muted`), never hard-coded colours; tints with `color-mix(in srgb,var(--x) N%,var(--bg2))`. Text pairs are checked for WCAG AA in both themes; mint is never used as text on light backgrounds. Touch targets ≥ 44px (`verify.js` checks Home and nav).
- `manifest.webmanifest` + `icons/` (rendered from `tools/icon.svg` by `node tools/make_icons.js`).
- `appian-cert-pwa.html` — only a redirect to `index.html` (old URL).
- `config.js` — `appName` (shown name, `APP_NAME` in app and admin; manifests hold the installed-icon name) and the ONLY per-tenant settings: Entra `clientId`/`tenantId`, SharePoint `spHost`/`spSitePath`, list/folder names, `admins`. Empty `clientId` = cloud features off (app is local-only, no Microsoft requests).
- `cloud.js` — `window.Cloud`, shared by app and admin: manual OAuth 2.0 auth code + PKCE (Entra **SPA** platform, no secret; SPA refresh tokens last 24 h → silent `prompt=none` re-login, then "Riconnetti"), Graph helper (401 retry, 429/503 Retry-After), OneDrive `progress.json`, SharePoint list upsert (one item per user, `Title`=UPN, `Nome`, `Dati`=JSON summary), community files (one `<oid>.json` per author, so no write conflicts), `moderazione.json`. `Cloud.hash()` = FNV-1a used as question key in error stats.
- `admin.js` — **Admin section inside the app** (tab `data-t="admin"`, screen `#s-admin`, hidden unless `Cloud.isAdmin()`). Lazy-loaded by `rAdmin()`/`loadAdmin()` only when an admin opens it (not in the SW precache; the SW caches it on first fetch). Whole file is an IIFE: no globals except `window.ADM` (actions used by inline handlers and by tests: `ADM.A`, `ADM.goV`, `ADM.metrics`…). Its CSS is injected and scoped under `#s-admin` (horizontal bars are `.ahb` because the app already uses `.hb`). Admin = Entra app role `config.adminRole` (default `Admin`, from the `roles` claim of the id token, saved in `Cloud.account().roles`) OR UPN in `config.admins`. Real protection is SharePoint permissions, not the hidden tab. `admin/` only holds a redirect to `index.html#admin` and a self-unregistering `admin/sw.js` for people who installed the old separate Admin PWA.
- `demo.js` — **demo mode**, loaded right after `cloud.js` in app and admin. Active when `config.js` has `demo: true`, or on localhost/127.0.0.1/file: after opening with `?demo` (sticky in `localStorage.kpa_demo`; `?demo=0` turns it off). Replaces the `window.Cloud` functions with a localStorage store (`kpa_demo_db`) seeded with 6 fictional users (Giulia Rossi = admin) built from the real course questions; login = person picker (`kpa_demo_auth`); yellow `#demo-bar` (change person, reset, exit). Never calls Microsoft. `avvia-demo.bat` + `tools/server-locale.ps1` = zero-install Windows static server (PowerShell HttpListener, localhost only). `verify.js` section 14 tests it. Demo-only example courses live in `content-src/demo/<folder>/` (same format as courses): `build_content.py` validates them and appends them to `_CATALOG` only `if (window.KP_DEMO)`.
- `tools/mock-m365.js` — test-only fake Entra ID + Graph (PKCE check, item-level list permissions, folders must exist). Used by `verify.js` section 13.

**Release rule:** after ANY change to `index.html`, `content-src/`, the manifest, icons or the SW template, run `python3 -I tools/build_content.py` (new `APP_VERSION` = date + hash of all assets) and then `verify.js`. `verify.js` runs `build_content.py --check` and fails if `content.js`/`sw.js` are stale. Adding a new static file means adding it to `ASSETS` in `build_content.py`.

### Courses ("percorsi") and the data layer — generated, do not edit by hand

KP Academy (formerly AppianPath) is multi-course: certifications (`kind: "cert"`) and project onboarding (`kind: "onboarding"`).
Each course is a folder `content-src/courses/<folder>/` with `course.json` (id, title, short, desc, kind, icon, order, roadmapIntro, optional `exam` {n, sec, pass, note, source}, optional `ai` {system, suggestions, hint, kb}), `ch1.json`…`chN.json`, optional `exam*.json`, optional `achievements.json`. Folders starting with `_` are validated but not published: `_modello-onboarding/` is the template (its README explains how to add a course). Adding a course needs no code change.
`python3 -I tools/build_content.py` validates every course (ids, 4 unique options, exam domains must match chapter `dom`, bank ≥ `exam.n`, no exam files without `exam`) and writes `content.js` and `sw.js`.
The course id is permanent once published: localStorage keys, OneDrive files and SharePoint rows are keyed by it.

At runtime `index.html` picks the course: `localStorage.apc_course` → first assigned course (`apc_assign`) → first by `order`. `const COURSE = CATALOG[CID]; const _D = COURSE;` everything below works on one course. `setCourse(id)` saves the choice and reloads. `XC` = `COURSE.exam` or null: without it the exam and SHARE tabs are hidden, `EXAM_N/EXAM_SEC/PASS` are 0 and stats are keyed by chapter id instead of domain (`statKey(ch)`). The course `acd` keeps the historical localStorage keys; other courses use `<key>_<id>` (`ckey()`).

Per course `_D` has:

- `_D.CONTENT` — lesson body HTML keyed by lesson ID (e.g. `"1.1"`, `"3.2"`)
- `_D.CHAPTERS` — 7 exam chapters (one per official exam domain: `dom` 1–7, weight `w` in %) + 1 extra chapter (`extra: true`, not counted for progress, always unlocked). Each has `lessons[]` (quiz), `cQuiz[]` (chapter test), `docs`, `map`, `summary`
- `_D.EXAM` — exam bank `{q, opts[], ans, d}`; `d` = domain 1–7. Options are shuffled at runtime (`shQ`), so `ans` position in the source does not matter
- `_D.ACHS` — achievement definitions (`fn` is evaluated with `s` = state; may call `exDone()`, `totL()`, `EXCH`)

These are aliased near the top of the main script: `const CONTENT`, `const CH`, `const EXAM`, `const ACHS_DEF`.

### State management

Two `localStorage` keys:
Keys below are per course via `ckey()` (shown for `acd`). Global keys: `apc_course`, `apc_assign`, `apc_auth`, `apc_dev`.
- `apc_v9` — user progress (migrated from `apc_v8` for `acd` only: XP/streak kept, lessons reset because chapter IDs changed): `{xp, streak, ls[] (lesson IDs), ch[] (chapter IDs), earned[], ea (exam attempts), ep (passed), gDone, notif, ...}`. Loaded by `loadS()`, saved by `saveS()`.
- `apc_uq` — the user's own community questions (each has a stable `id`). Loaded into `UQ[]`, saved by `saveUQ()`.
- `apc_cqx` — colleagues' questions downloaded from SharePoint (`CQX[]`, escaped with `escH` wherever rendered). `drawExam()` uses `EXAM` + `UQ` + `CQX`, de-duplicated by normalized text.
- `apc_auth` (tokens + account), `apc_dev` (random device id), `apc_lastsync`, `apc_site`, `apc_spitems` (list item id per course) — cloud bookkeeping.

Stats fields in `S` (added by `normS()` for old saves): `lt`/`ct` completion timestamps, `tm[dev][YYYY-MM-DD]` study seconds (counted every 15 s while visible and active in the last 2 min), `er[dev][kind+hash]` wrong answers (`L` lesson, `C` chapter test, `E` exam, `X` community), `da[dev][domain]=[ok,tot]`, `ex[]` exam history, `uqDel[]` tombstones, `owner` (Entra oid). Per-device counters make `mergeS()` (union / max per device) idempotent: syncing twice never double-counts. Sync = read `KPAcademy/progressi/<course>.json` → `mergeS` → write → upsert summary (`buildSummary()`, list item per user AND course: column `Percorso`) → own community file (`KPAcademy/community/<course>/<oid>.json`) → every 30 min pull colleagues' questions (exam courses) and `KPAcademy/assegnazioni.json` (groups + assignments written by the admin app; `Cloud.assignmentsFor()` resolves user / group / all). A different account logging in on the same device resets local state instead of merging.

### Screen rendering

Layout: mobile-first; at ≥ 1024 px a media query turns `#app` into a grid (header on top, `.nav` as a left sidebar, screen content up to 1120 px). Every screen's `.fade` wrapper is a flex column with a 12 px gap (direct children's mb/mt margins are reset). Home is built from blocks (`blk(col, order, html)`): two columns on desktop (`.hm` > `.hcol`), one column in `order` on mobile (`.hcol{display:contents}`). Chapter list uses `.cgrid` (2 columns on desktop); lessons, roadmap, tutor, exam and share stay at 820 px (`.rd`). With more than one course, `#hdr-crs` in the header opens `coursesM()`.

The HTML has 7 empty `<div class="screen">` elements (`#s-home`, `#s-road`, `#s-learn`, `#s-ai`, `#s-exam`, `#s-contrib`, `#s-admin`). Navigation calls `go(tab)`, which toggles the active screen and calls the render function for that tab.

| Tab | Nav `data-t` | Render function |
|-----|-------------|-----------------|
| Home | `home` | `rHome()` |
| Roadmap | `road` | `rRoad()` |
| Learn | `learn` | `rLearn()` → `oCh(id)` → `oLs(chId, lsId)` |
| AI Tutor | `ai` | `rAI()` |
| Exam | `exam` | `rExam()` → `renderEX()` |
| Share | `contrib` | `rContrib()` |
| Admin (admins only) | `admin` | `rAdmin()` → lazy `admin.js` → `ADM.show()` |

All render functions build innerHTML strings and set `sc.innerHTML = h`. No virtual DOM.

**No inline event handlers (strict CSP).** Never write `onclick=`/`onchange=`/`oninput=` in HTML or in rendered strings: use `act('name', args…)` (→ `data-a` + JSON `data-x`), `actCh('name')` (change) or `actIn('name')` (input), and register the action in `ACT` (index.html, top of the main script; admin actions are added by `admin.js` with `Object.assign(ACT, …)`, prefix `adm`). A document-level dispatcher calls `ACT[name](...args, element, event)`; only names in `ACT` run. The CSP meta in `index.html` allows scripts only from `'self'` plus the SHA-256 of each inline `<script>`, which `build_content.py` recomputes (so rebuild after touching any inline script). `verify.js` fails if any `on*` attribute appears in the DOM. Escape every user/SharePoint value with `escH` (dates only via the AAAA-MM-GG check).

**Security releases:** bump the integer in `tools/livello-sicurezza.txt` when a release fixes a vulnerability: pages running a lower level install the new version by themselves (no "AGGIORNA" click). The app refuses to run inside a frame of another site, except in demo mode. `Cloud.graph` only sends the token to `GRAPH/…` URLs. Admin files (assignments, moderation) are written with eTag `If-Match` through `withRetry`. Lesson HTML is whitelisted at build time (formatting tags, `class`, `https` links). Achievements: `fn` in `achievements.json` is translated by `build_content.py` (`ACH_PATTERNS`) into a `rule` object read by `achOk()`; no eval (CSP). `config.communityApproval: true` = community questions reach colleagues only once approved in Admin; approvals are stored as `Cloud.approvalKey(owner, q)` = `owner:id#hash(text, options, answer, domain)`, so an edit after approval goes back to pending. The own summary list item is found by `createdBy` id (admins see every item), duplicate items of one person are flagged `dup`/suspect in Admin, the own community file is re-uploaded when missing or rewritten by someone else, and a login `?error=` is shown only when its `state` matches a login started by the app.

### Quiz engine

`startQuiz(qs, containerId, onDone, title)` renders an interactive quiz into any container div. Used for both lesson quizzes and chapter tests. State is stored in `QS[containerId]`.

### Exam flow

`stEX()` → `drawExam()` picks `EXAM_N` (60) questions weighted by domain (`examQuotas()`, largest remainder: 9/5/8/10/11/8/9), from `EXAM` + community `UQ` with a domain, starts the `EXAM_SEC` timer. Pass mark `PASS` = 73% (official Associate Developer cut score). Result screen shows score per domain → `renderEX()` renders current question → `exP(i)` records answer → `exN(d)` navigates → `subEX()` calculates score and shows result. State in the `EX` object: `{ph: 'intro'|'exam'|'result', qs[], ans{}, cur, left, tmr}`.

### Key CSS classes

`.qopt` — quiz/exam answer buttons; `.qopt.sel` — selected; `.qopt.correct` / `.qopt.wrong` — after reveal. `.qtext` — question text. `#ex-t` — exam timer. `.ci` — text input fields in SHARE form. `.btn.bp` — primary orange button. `.card` — card container.

### Doc link base URL

All Appian documentation links use `https://docs.appian.com/suite/help/26.10/` (26.4 is not a real version; the URL silently serves the latest). Check new links exist before using them: page names changed across versions (e.g. `interface_object.html`, `Record_Type_Object.html`, `record-type-relationships.html`). `verify.js` asserts every lesson link uses 26.10. Broken URL patterns to avoid: `Appian_Designer`, `Deployment.html`, `Working_with_Data`, `Read-Only_Grid`, `Object_Security.html`, `Appian_AI_Overview`, `Appian_RPA`.

### Adding exam questions

Add to `content-src/courses/acd/exam-new.json` (or the course's own `exam*.json`): `{"d":N,"q":"...","opts":["A","B","C","D"],"ans":N}` (`d` = a domain used by the course's chapters, `ans` 0-indexed), then run `tools/build_content.py` (it rejects duplicates, missing domains and repeated options) and `verify.js`. Every fact must be checkable in the Appian docs.

### Testing

`verify.js` drives the app with Playwright (Chromium). All 6 tabs are exercised end-to-end; section 12 serves the folder over a local HTTP server (service workers, offline, update banner, admin.js not downloaded by non-admins, old admin/ URL); section 13 swaps in a filled `config.js` plus a second course built from the template, and runs login, two-device sync, token refresh/expiry, account switch, the Admin section (config list and Entra app role), groups/assignments and course switching against `tools/mock-m365.js`. Key selectors: `#s-home .sg` (stats), `.card` (chapter/lesson cards with `onclick` containing `oCh`/`oLs`), `.qopt` (quiz options), `[onclick="stEX()"]` (exam start), `#ex-t` (timer), `#cq-q` (SHARE textarea), `.ans-btn` (answer selector). After `cqAns()` is called, the SHARE form re-renders — always re-fetch DOM references.

Internal identifiers keep the old name on purpose (`window.APPIANPATH_CONFIG`, `apc_*` localStorage keys, `appianpath-` cache prefixes, repo name): renaming them would orphan users' local data.
