# Phase 15 — Conversation Village / Everyday Conversations Preflight Report (Read-Only)

- **Date:** 2026-12-25
- **Mode:** Strictly read-only preflight. The only repository write performed is this report at `docs/stitch/dragon-academy/verification/phase-15/preflight-report.md`.
- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2` (unchanged; no commits)
- **Actual next eligible module:** `situational` — Everyday conversations / Conversation Village (Speak region)
- **Status:** Preflight complete; no implementation performed; awaiting explicit approval.
- **DB snapshot timestamp:** `2026-12-25T11:20:00.387Z` (read-only Mongoose queries; earlier snapshots at `11:15:51Z` and `11:17:17Z` were consistent)

---

## 1. Workspace and Git integrity

### Branch, HEAD, and working-tree status

```text
branch: ui-redesign/dragon-map-shell
HEAD:   16d6a922648cee2d8e1eaebb0df7be50e80e0da2

git status --short:
 M frontend/index.html
 M frontend/js/discover/discover.js
 M frontend/js/map-home.js
 M frontend/js/views-dragon-academy.js
 M frontend/js/views-idioms.js
 M frontend/js/views-reading.js
 M frontend/js/views-simulator.js
 M frontend/js/views-student.js
 M frontend/js/views-weakwords.js
 M frontend/js/views-world-stage.js
?? docs/stitch/
?? frontend/css/dragon-stitch.css
?? frontend/img/stitch/
?? opencode.jsonc
```

- All uncommitted Phase 1–14 work is preserved; no commit, reset, stash, checkout, clean, or delete was performed.
- No temporary `phase15*` files were created in the repository or in `C:/Users/HP/AppData/Local/Temp/opencode`.
- Read-only sanity checks at preflight:
  - `node --check frontend/js/views-student.js` — **PASS** (exit 0)
  - `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css` — **PASS** (exit 0)

### Baseline/protected hash verification

The Phase 14 baseline (`phase-14/baseline-20261225-145436.txt`) contains 45 hashed source/backend entries. Recomputing all 45 against the current workspace:

- **43/45 byte-identical** to the Phase 14 baseline.
- The only two differing entries are the two Phase 14 targets (`frontend/js/views-student.js` and `frontend/css/dragon-stitch.css`); their current hashes match the Phase 14 post-edit hashes exactly.
- No other tracked/untracked protected source, backend, config, or prior evidence file changed.

### Current target and protected hashes

| File | Bytes | SHA-256 |
|---|---:|---|
| `frontend/js/views-student.js` | 373,903 | `a758cfc2283caf797361c5993c426727b75a1fb8c1910c06149971141ef4a9bd` |
| `frontend/css/dragon-stitch.css` | 219,265 | `45be99c06fc09117c9a9e24e6b4d3376636c4779ec22a30f4c3b7ad2ac78bb6c` |
| `frontend/js/app.js` | 72,443 | `3a6e5b0f08a316e2d9d58274080f140444f5fa09462364e9c22dea5c64259c90` |
| `frontend/js/api.js` | 33,461 | `e4fa09471593cb9dec63ac1d5b14e25dab0929c8bd88ef14892ff01956c1e0c8` |
| `frontend/js/speech.js` | 19,619 | `b301855dc6434020b3e28f4ea40ee453eea6bcf1f1b68ecf5abe8e9995c0dfdf` |
| `frontend/js/mic-ui.js` | 5,953 | `8eea74bad792f4c9b5ca76792eb52a3303df371e2a2f56c703dd8557fbb88df2` |
| `frontend/js/practice-ui.js` | 6,345 | `59bbf396f0c07365236c8a22d738b8c24d3e15e36557105d608c4e4e140ea0b9` |
| `frontend/js/turn-ui.js` | 4,640 | `15371b3c5dc5edf9a36ff69d1c90851bc9400db47954231e2dc7b05b9b95c171` |
| `frontend/js/shell.js` | 17,001 | `aecc4d22c4a7c21b60de5fed594ddb661ecc72afc2db70db6da477bfd9812d52` |
| `frontend/index.html` | 7,589 | `c654900bb441843de72f4e5485fd82f0d41e1eb6317b2db86611020b44741334` |
| `frontend/css/components.css` | 32,690 | `0cd11fc2be5fcd572510b27a30458ef597f64901278dfcacf595aad1bf651d92` |
| `frontend/css/redesign.css` | 67,323 | `018b39c01c838850260d01ad6b6351fd2a7fa4da7f81bb3fbf73521f45a74d4e` |
| `frontend/css/style.css` | 74,368 | `777433dd5971516a9a4be112b5c4d964b10b24afbd603f1e98fff9aa46134298` |
| `backend/src/routes/situational.js` | 6,411 | `eed9ecb9df45c949f923255a213e221df05be31304fb5178e329825f2c0df902` |
| `backend/src/models/SituationalPhrase.js` | 1,127 | `7168723cb44f255a6ce7d7c2a9b2a235bf72ad0b765155b89e80c75bbc8fba95` |
| `backend/src/models/SituationalAttempt.js` | 756 | `01cb8a965c56a83591c393b0d80ed1b4e6a1f52b7f7e0560902b541f062c6935` |
| `backend/src/config/levelAccess.js` | 6,462 | `4e2b6565c79911727ba67b048006ab7c34b7de8b15fa6eb44fedda869737fb6f` |
| `backend/src/middleware/levelGate.js` | 5,097 | `175bc0ef4fb0467a9fe274d669f8ddd1f3d0c9dcf7c80f2d234f4704cd79df71` |
| `backend/src/middleware/auth.js` | 1,004 | `ce2dadb57db246b11a067f4316c3b55b53e5a76f53a360492d9ba8f67d8c6086` |
| `backend/src/services/progressionEngine.js` | 6,518 | `d220a85653959ecd7e6c46273b4ba5350734af19603e757ce1e08a2af21b9a89` |
| `backend/src/services/progressService.js` | 6,786 | `3ccb50176236c8aafdb59c1d9611663d5400390f4ce62f244f61b7d7b326e983` |
| `backend/src/app.js` | 9,184 | `0b02df9e015014df4d1541311973d40a588f2916206ec95d9eaa9bf27663984d` |
| `backend/tests/situational.test.js` | 2,522 | `0b5ee27ae0d43871ea2d0a6e9af9a6e81842d5694ff2902e417afa2ed16e20b9` |
| `backend/tests/gate3bModuleGates.test.js` | 26,829 | `43f4ba7628488a4a0a995cd608f05491b3a0a39f41317b9d0b19a00dfd7df2ea` |
| `backend/tests/levelAccess.test.js` | 18,106 | `d4f2bb6199f5dbf18a3ae84c7313ade22173b9fcea2008d05192592708ff9e52` |
| `backend/package.json` | 1,040 | `5f960c6415f2a61337660065eb8d0119d3e3607f12028e815c7c0fb31bbd6001` |

No dependency installation, config edit, environment-file edit, or backend change was made.

---

## 2. Phase 1–14 evidence integrity

### Reference package and verification tree

There is no `verification/phase-1/` directory. Phase 1 reference material and the preserved design package are intact at `docs/stitch/dragon-academy/`:

| Area | Files | Bytes | Notes |
|---|---:|---:|---|
| `docs/stitch/dragon-academy/screens/` | 8 | 43,424,442 | 4 desktop + 4 mobile Stitch HTML exports, unchanged |
| `docs/stitch/dragon-academy/assets/` | 8 | 6,820,861 | Extracted JPEG assets, unchanged |
| `docs/stitch/dragon-academy/design-system/` | 3 | 44,505 | `manifest.json` SHA-256 `3622844b8eb3f8032b7045ce4f53f435569ccc3d93c6c1ede9e894a0282b1758`; `design-md.md` SHA-256 `f6030bf9792b39369ede3e3cc3c2ec29385c7da6f272e2e2802aace3ce981dfb` |
| `docs/stitch/dragon-academy/reports/` | 8 | 108,339 | Screen/asset inventories and implementation mapping intact |
| `docs/stitch/dragon-academy/README.md` | 1 | 4,849 | SHA-256 `1ab40b74b32bcee6e3682435d092b89487728f96d68af09bacca6e99c8b02fa9` |
| `docs/stitch/dragon-academy/verification/` (loose pre-existing artifacts) | 25 | 6,991,760 | Includes `browser-verification.json`, `state-verification.json`, and 23 PNGs; unchanged |
| `docs/stitch/dragon-academy/verification/phase-2` through `phase-14` | 362 | 86,121,776 | All prior phase evidence present; no deletions |

Total verification tree before this report: **387 files, 93,113,536 bytes** across the 25 loose root artifacts and `phase-2`..`phase-14` (the Phase 15 report adds only itself under `phase-15/`).

### Per-phase evidence inventory

| Phase directory | Files | Bytes | Key report(s) present |
|---|---:|---:|---|
| `phase-2` | 57 | 22,391,365 | `phase-2-implementation-report.md` |
| `phase-3` | 30 | 7,076,391 | `phase-3-implementation-report.md` |
| `phase-4` | 26 | 6,709,918 | `phase-4-implementation-report.md` |
| `phase-5` | 67 | 13,148,187 | `phase-5-implementation-report.md`, disclosure/environment/final-verification/gap-closure reports |
| `phase-6` | 17 | 2,164,419 | `implementation-report.md`, `preflight-report.md`, backups, screenshots |
| `phase-7` | 22 | 3,958,984 | `implementation-report.md`, `preflight-report.md`, backups, screenshots |
| `phase-8` | 21 | 4,982,758 | `implementation-report.md`, `preflight-report.md`, backups, screenshots |
| `phase-9` | 20 | 4,611,216 | `implementation-report.md`, `preflight-report.md`, backups, screenshots |
| `phase-10` | 19 | 3,709,474 | `implementation-report.md`, `preflight-report.md`, backups, screenshots |
| `phase-11` | 20 | 3,756,420 | `implementation-report.md`, `preflight-report.md`, backups, screenshots |
| `phase-12` | 17 | 3,149,655 | `implementation-report.md`, `preflight-report.md`, backups, screenshots |
| `phase-13` | 19 | 3,536,488 | `implementation-report.md`, `preflight-report.md`, backups, screenshots |
| `phase-14` | 27 | 6,926,501 | `implementation-report.md`, `preflight-report.md`, `post-edit-integrity.json`, `pre-edit-integrity.json`, learner snapshots, 17 PNGs + `screenshots/browser-results.json` |

### Phase 14 evidence and backup verification

Phase 14 remains complete and internally consistent:

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| `phase-14/implementation-report.md` | 30,567 | `80f441867445e9c0e96a025285270eed341b51cf71148f53bba50e387062faeb` |
| `phase-14/preflight-report.md` | 55,408 | `fc5bbd393b7f79e9af297519f32ce7cc7d7a3017dfada518168c9d84f06f4c43` |
| `phase-14/post-edit-integrity.json` | 4,401 | `df93350373a58d178e541b8306b1eb30613377af298812149b3d1f25a9abd149` |
| `phase-14/pre-edit-integrity.json` | 2,897 | `e82c4054fb05a5a297842815cc97a90ce221ac1604288ab0dcbb7ad2851ac2f6` |
| `phase-14/baseline-20261225-145436.txt` | 8,319 | `95b1c9059d7c0414828da2d3b59b3d40bce6c0965326a24e2b72ad65322ab4e0` |
| `phase-14/screenshots/browser-results.json` | 23,959 | `2dbf47fa067fa6888ecd34dc47999cb127744584cb7b14f75fad9736fbd84a86` |
| `phase-14/learner-data-before.json` | 1,004 | `72cb9bafe930460fb06696fa37d133e06935ebf8457293cf35cc2f3d29453858` |
| `phase-14/learner-data-after.json` | 1,004 | `30ed4a10a4fd07ac176b9c3a744597200592af461aa59b2f2f89d4ad1d1cdf38` |
| `phase-14/views-student.js.20261225-153216.bak` | 335,705 | `8348ef79dbf42e0366edd03463429fe268e0d9af33bca4e63030c202c3eeea6c` |
| `phase-14/dragon-stitch.css.20261225-153216.bak` | 190,096 | `f8d64b63edbd85c1f8c9331d044d1aa53cb832428b762efb51cad4622d7676dc` |

- `phase-14/post-edit-integrity.json`: `allOk=true`, **18/18 checks true**.
- `phase-14/screenshots/browser-results.json`: **25/25 scenarios PASS**, 29 browser audits with 0 unexpected console errors, 0 page errors, 0 request failures; 4 expected mocked-resource console errors; 17 mocked PNG screenshots present.
- Prior Phase 6–14 backups are present and intact in their phase directories; Phase 14's own integrity record verified prior-phase backup/evidence preservation. No prior evidence was modified or overwritten in Phase 15.

---

## 3. Actual next module and registry evidence

The next eligible module is **`situational` — Everyday conversations / Conversation Village**, derived from the live registries/config rather than assumed from older reports.

### Registry evidence

| Source | Evidence | Implication |
|---|---|---|
| `frontend/js/shell.js:30-35` | Speak region `modules: ['read-aloud', 'situational', 'simulator', 'world-stage']` | `situational` is the first unredesigned module immediately after `read-aloud` in the Speak region order |
| `frontend/js/shell.js:85-88` | `situational: { plain: 'Everyday conversations', detail: 'Real-life situations' }`; `read-aloud` declared before it | Canonical module label and ordering |
| `frontend/js/shell.js:105-112` | `DESTINATION_OF_VIEW.situational = 'speak'` | Belongs to Speak destination; back target is `speak` |
| `frontend/js/app.js:490-512` | NAV student item `{ id:'situational', label:'Conversation Village', icon:'message', minLevel:'Beginner' }` at line 508, after `read-aloud` line 505 | Active navigation registration and min level |
| `frontend/js/app.js:373` | `situational: 'Beginner'` in level fallback map | Fallback min level is Beginner |
| `frontend/js/app.js:537-551` | `VIEW_TITLES.situational = ['Conversation Village','Master real-life campus & professional English conversations']` | View title/subtitle registration |
| `frontend/js/app.js:708` | `setView` invokes `window.SituationalCleanup()` on navigation | Existing lifecycle hook is already wired; no shared-file edit needed |
| `frontend/js/map-home.js:36` | `situational` included in `MODULE_VIEWS` | Map/home recognizes the module |
| `frontend/js/views-dragon-academy.js:109-120` | Region `conversation-village`, name `Conversation Village`, destination `situational` | Academy map realm destination |
| `frontend/js/views-dragon-academy.js:1410,1587,1753-1763,2418` | Source label `situational: 'Everyday conversations'`; dashboard mapping `situational: 'situational'`; attempts count via `Api.mySituationalAttempts()` | Dashboard/map progress integration exists; attempts history can contain null populated scenarios (see DB baseline) |
| `frontend/js/views-dragon-academy.js:2704` | Existing beginner activity `Campus Everyday Dialogue: Library Desk` has `destination: 'situational'` | Module is live and reachable from map flow |
| `backend/src/config/levelAccess.js:131` | `'situational': LEVELS.BEGINNER` | Backend module minimum is Beginner; all onboarded student levels pass module-level gate |
| `backend/src/app.js:140` | `/api/situational` mounted with `requireAuth`, `requireOnboarded`, `requireModuleAccess('situational')` | Backend route already gated |
| `frontend/css/dragon-stitch.css` | No `.da-situational`, `.situ-*`, or `.situational` scoped rules; only 0 matches for `.situ-` | Not yet redesigned in Stitch CSS layer |

### Completion sequence check

Completed/redesigned modules by verification phase: Grammar (3), Simulator (4), World Stage (5), Listening (6), Reading (7), Vocabulary (8), Idioms (9), Weak Words (10), Lessons (11), Discover (12), Story (13), Read Aloud (14). The next Speak-region item after `read-aloud` that still uses the legacy renderer is `situational` (Conversation Village / Everyday conversations). This is the proposed Phase 15 target.

---

## 4. Renderer architecture and source boundaries

### `frontend/js/views-student.js`

- Current size: **373,903 bytes**, **7,416 lines**, CRLF line endings.
- Situational renderer block is the **EVERYDAY CONVERSATIONS** section, lines **6764–7176** inclusive:
  - Line 6764: `/* ---------------------------- EVERYDAY CONVERSATIONS ---------------------------- */`
  - Line 6766: `VIEW_RENDERERS['situational'] = async (mount) => {`
  - Line 6785: `function renderSituationalView(mount, scenarios)`
  - Line 6820: `async function openSituationalScenario(scenarioId, mount, scenarios)`
  - Lines 6826–6839: local `state` (`loading | learn | question | result | error`, `qIndex`, `selected`, `answers`, `result`, `sending`, `abort`, `mic`, `attempts`)
  - Lines 6841–6848: `window.SituationalCleanup` — aborts pending submit and calls `MicUI.stopAll()`
  - Lines 6870–6875: `backToGrid`
  - Lines 6877–6925: `renderLearn`
  - Lines 6927–6950: `bindLearn`
  - Lines 6952–6963: `renderMic`
  - Lines 6965–7004: `startMic`
  - Lines 7006–7012: `stopMic`
  - Lines 7014–7069: `renderQuestion`
  - Lines 7071–7109: `submitRoleplay`
  - Lines 7111–7162: `renderResult`
  - Lines 7164–7175: initial scenario detail load / error transition
  - Line 7177: `function renderLockedModuleView(...)` begins the protected suffix.

Exact byte boundaries and hashes:

| Segment | Lines | Bytes | SHA-256 |
|---|---:|---:|---|
| Prefix (protected) | 1–6763 | 344,153 | `6fa608ec288214fcdcfd146f9abeb7ceedbcb5c49498179cfe5e529b7e622c67` |
| Situational block (proposed editable range) | 6764–7176 | 16,942 | `67fec8515a4256d02c24b3cbd43014bedb51c7b3ad039251aaeca905a46e3cff` |
| Suffix (protected) | 7177–7416 | 12,808 | `3f71d16423dc2f8226a7be646116dec2cb4a4f409894a1ccb12fe724fd3126e6` |

- Boundary bytes: prefix ends with `}\r\n\r\n` immediately before the block marker; the block begins at the marker and ends with `}\r\n\r\n` immediately before `function renderLockedModuleView`.
- Only one reference outside the block mentions `situational`: line 7208 inside the shared `renderLockedModuleView` helper (`<button ... data-nav="situational">`); this is outside the block and must remain untouched.
- Shared helpers called from the block include `VIEW_RENDERERS`, `PracticeUI.head/error/empty/result/progress/bindBack`, `Loader.show`, `Api.situationalScenarios/getSituationalScenario/submitSituational`, `TurnUI.mountMic/thinking/retry`, `MicUI.*`, `SpeechInput.*`, `SpeechOutput.speak`, `Ignis.render`, `lucide`, `esc`, `toast`, `addStudentXP`, `$`.

### Current renderer flow (legacy behavior to preserve)

1. `VIEW_RENDERERS['situational']` writes `#situational-root`, shows `Loader` dots (`Loading situations…`), calls `Api.situationalScenarios()`.
   - Success: `renderSituationalView(mount, scenarios)`.
   - Error: `PracticeUI.error` with title `Could not load situations`, message, and `#retry-situational` retry that re-invokes the renderer.
2. `renderSituationalView` renders `PracticeUI.head` with `title: 'Everyday conversations'`, `fantasy: 'Conversation Village'`, subtitle, `iconName: 'message-circle'`, `backView: 'speak'`; binds back; renders `.region-modules#situational-grid` containing a `<button class="region-module">` per scenario with title, category/level/phrase count/prompt count, context, and pill (`completed ? 'NN% best' : 'New'`) or `PracticeUI.empty` (`No situations yet`). Click starts `openSituationalScenario(id, mount, scenarios)`.
3. `openSituationalScenario` hides grid, creates local state and `window.SituationalCleanup`, then shows loading dots (`Opening the situation…`) and calls `Api.getSituationalScenario(scenarioId)`.
   - Error state: `PracticeUI.error` (`Could not open this situation`) with `#retry-open-situational` retry.
   - Success: `view='learn'`.
4. **Learn view**: `.situ-wrap` with `#btn-back-situational` (“All situations”), `.situ-card` metadata/title/context, Key phrases section (phrase cards with speaker pill, Listen button calling `SpeechOutput.speak`, quote, explanation, optional `keyTips`), “Say it aloud” section with `TurnUI.mountMic`, Ignis host, `#situ-transcript` (`aria-live="polite"`), and `#btn-start-roleplay`. Phrase card click selects `state.mic.targetIdx` and re-renders; Listen does not toggle/stop in the legacy code. Mic states are `idle`, `recording`, `processing`, `result`, `retry`, denied/unsupported; transcript is **not submitted or scored**.
5. **Roleplay questions**: `PracticeUI.progress` (`Roleplay n of total`), scenario kicker, prompt, `.grove-options` option buttons with `aria-pressed`, Back/Next/Submit controls with disabled boundaries; `Back` saves current answer and moves back; `Next` requires selected answer; Submit validates all answers (toast `Answer roleplay question N first` and jumps to first unanswered), sets `state.sending`, creates `AbortController`, calls `Api.submitSituational(state.scenario._id, state.answers, { signal })`. While sending it shows `TurnUI.thinking('Checking your answers…')`; error shows `TurnUI.retry` (`#situ-retry-submit`).
   - Client success handling: sets result, `state.view='result'`, clears `sending`/`abort`; if `res.xpEarned > 0`, `toast('+N XP', 'sprout')` and `addStudentXP(res.xpEarned)`; renders result.
   - Error: preserves answers, sets `state.error`, `state.sending=false`, re-renders question view.
   - AbortError: returns without clearing local state (view has normally been left).
6. **Result view**: Ignis mascot (`cheering` if `score >= 50`, else `encouraging`), `PracticeUI.result` with score/title/subtitle/actions, Answer feedback list showing each question, selected option, recommended answer if wrong, and explanation. `#situ-retry` resets answers/question state without refetching; `#situ-next` (“Back to situations”) fetches fresh scenarios with fallback to old `scenarios`, calls `backToGrid()`, and re-renders the list.

### CSS/design layers and legacy selectors

- `frontend/css/components.css` defines legacy `.situ-*` rules at lines 242–271 (`.situ-wrap`, `.situ-card*`, `.situ-section*`, `.situ-phrase*`, `.situ-question*`, `.situ-feedback`, `.situ-fb*`, `.situ-hint`, `.situ-result-mascot`), plus shared `.sim-voice-row` etc. near lines 211–272.
- `frontend/css/redesign.css` defines shared `.region-module*` (lines 591–628), `.practice-*`, `.grove-*` helpers used by the legacy view.
- `frontend/css/dragon-stitch.css` currently has **no** `.da-situational` or `.situ-*` rules; existing Stitch sections are module-scoped (`.da-home`, `.da-map`, `.da-grammar`, `.da-speaking`, `.da-listening`, `.da-reading`, `.da-vocabulary`, `.da-idioms`, `.da-weakwords`, `.da-lessons`, `.da-discover`, `.da-story`, `.da-readaloud`), with Phase 14 appended at line 4987 through EOF.
- Current `dragon-stitch.css`: **219,265 bytes**, **6,191 lines**, SHA-256 `45be99c06fc09117c9a9e24e6b4d3376636c4779ec22a30f4c3b7ad2ac78bb6c`; last bytes `...\r\n  }\r\n}\r\n` (tail hex ends `696d706f7274616e743b0d0a20207d0d0a7d0d0a`).
- `frontend/index.html` loads `css/dragon-stitch.css?v=1.0` last (line 24); scripts include `speech.js`, `mic-ui.js`, `practice-ui.js`, `turn-ui.js`, `views-student.js?v=12.0` (lines 98–105).

### Shared lifecycle (protected; no blocker found)

- `frontend/js/app.js` `setView` calls `MicUI.stopAll()`, `SimulatorCleanup`, `WorldStageCleanup`, and `SituationalCleanup`, then uses a generation token; renderers are serialized with `_viewRenderPromise` (lines 700–854). `hashchange` routes through `setView` (lines 938–945).
- `Api.submitSituational(id, answers, options)` passes options through `Api.post` → `Api.request` → `_rawRequest`, which sets `signal: options.signal` on `fetch` (`frontend/js/api.js:38-50, 238-240`). Scenarios/detail/attempts use uncached `this.get(...)`; no cache invalidation concern.
- `MicUI.stopAll()` stops waveform and SpeechInput; `SpeechOutput.stop()` exists but is **not** called by the situational cleanup hook nor by `app.js` (see defects/risks).
- All required hooks already exist in protected files; therefore **no shared-file change is required** for the proposed two-file scope.

---

## 5. Backend / API contracts

### Mount and authorization

- `backend/src/app.js:140`: `app.use('/api/situational', requireAuth, requireOnboarded, requireModuleAccess('situational'), require('./routes/situational'));`
- `requireAuth` (`backend/src/middleware/auth.js`): verifies Bearer JWT, loads `User.findById(payload.sub)`, rejects missing/suspended accounts, sets `req.user`; no writes.
- `requireOnboarded`: for students rejects missing onboarding/level with 403 `ONBOARDING_REQUIRED`; teachers/admins bypass.
- `requireModuleAccess('situational')` → `MODULE_MIN_LEVEL['situational'] = 'Beginner'` → `requireLevel('Beginner', 'situational chamber')`; all onboarded students pass module-level gate (Beginner/Intermediate/Advanced cumulative ranks). Item-level checks use `canUserAccessLevel(req.user, scenario.level)`, which reads `user.level` (rank) and lets teachers/admins bypass. `user.unlockedLevels` is returned in some payloads but not used by `canAccess`.
- Demo learner is `Advanced`, `onboardingCompleted=true`, so all seven scenarios are level-accessible for that account. A Beginner student hits scenario-level 403 on Intermediate/Advanced scenarios, but **`GET /scenarios` itself does not filter or strip locked content** (see §7 D1).

### Frontend API client (`frontend/js/api.js:237-241`)

| Method | Endpoint | Notes |
|---|---|---|
| `Api.situationalScenarios(category)` | `GET /situational/scenarios` (+ optional `?category=`) | Uncached `this.get`; optional `level` supported by backend but not exposed in helper |
| `Api.getSituationalScenario(id)` | `GET /situational/scenarios/:id` | Uncached; `id` interpolated directly |
| `Api.submitSituational(id, answers, options)` | `POST /situational/scenarios/:id/submit` with `{ answers }` | Passes `{ signal }` through; AbortSignal supported |
| `Api.mySituationalAttempts()` | `GET /situational/attempts/me` | Used by map/dashboard, not by current situational renderer |

### Route contracts (`backend/src/routes/situational.js`)

| Route | Request | Success response | Errors / behavior / write side effects |
|---|---|---|---|
| `GET /api/situational/scenarios` (lines 9–42) | Optional query `category`, `level`; auth required | Array of scenario objects (`...s.toObject()`) with computed `bestScore`, `attemptsCount`, `completed: attemptsCount > 0`; sorted `createdAt: 1` | 500 on error. Reads `SituationalPhrase` + current user's `SituationalAttempt` only. No writes/write-on-read. **No level filtering/stripping**: returns phrases/prompts/correctAnswer for locked scenarios too. |
| `GET /api/situational/attempts/me` (lines 44–54) | Auth required | Array of attempts for user, populated `scenario` (`title category level`), sorted newest first | 500 on error. No writes. Historical attempts with deleted scenario populate `scenario: null` (present in baseline). |
| `GET /api/situational/scenarios/:id` (lines 56–84) | Auth required; `:id` | Scenario document | 404 if absent; 403 for students failing `canUserAccessLevel` with `{ error, locked: true, requiredLevel, unlockedLevels }`; 500 otherwise. Duplicate identical 403 check at lines 61–68 and 70–77 (dead code). No write side effects. 403 body lacks `code: 'LEVEL_LOCKED'`. |
| `POST /api/situational/scenarios/:id/submit` (lines 86–161) | Auth required; body `{ answers: number[] }` matching prompt order | `{ attempt, evaluatedAnswers, score, correctCount, totalQuestions, xpEarned, progression, message }` | 400 if `answers` not array; 404 missing scenario; 403 item level check (same payload style); 500 error. Evaluates each prompt by `Number(answers[idx]) === q.correctAnswer` (missing → -1). `score = totalQuestions > 0 ? round(correct/total*100) : 0`. If `score >= 50`: `xpEarned = round(20 + score/100*10)` (50 → 25, 100 → 30); direct `awardXP(req.user, xpEarned)`; `maybeAwardBadge(req.user)` (no key ⇒ no-op); saves `SituationalAttempt`; calls `recordActivityCompletion({ activityId: scenario id, activityType: 'situational', level, category, score, xp: xpEarned })`, catching errors to `null`; `progression` returned. Below 50: `xpEarned=0`, no `awardXP`, no progression, attempt still saved. |

### XP, progression, and write side effects

- `awardXP(user, amount)` (`progressService.js`) increments `User.xp` and calls `recordLearningActivity` (may write activity/streak records unless `skipActivityLog`). `maybeAwardBadge(user, key, bonusXp)` requires a badge key; the route passes only `req.user`, so `def` is undefined and it returns `null` without awarding/logging anything.
- `recordActivityCompletion` (`progressionEngine.js`) computes key `situational:<scenarioId>`, checks existing `ChallengeProgress` by `{ user, challengeId }` for first-time status, upserts with `$setOnInsert`, and if first-time awards `xp` again via `awardXP`. It throws `LEVEL_LOCKED` for unauthorized student, but route pre-check normally blocks that first; route catches progression errors and still returns success.
- Therefore a first passing submit can increment XP **twice** (direct `xpEarned` + progression first-time `xpEarned`); every later passing submit still increments direct `xpEarned` with no per-scenario attempt/idempotency cap. Response exposes only base `xpEarned`; `progression.xpAwarded` is a second value the client ignores. Model `SituationalAttempt` has no unique/idempotency index.
- GET routes have no application-level write side effects. `requireAuth` only reads `User`; no scheduler/seed is triggered by GET routes. `POST` is mutating and was **not** called during preflight.

### Existing tests inspected (not run during read-only preflight)

- `backend/tests/situational.test.js`: 2 tests — list scenarios with progress; submit evaluates answers and awards XP (uses test setup).
- `backend/tests/gate3bModuleGates.test.js`: exercises `/api/situational` onboarding rejection (line 194), Beginner 403 on Intermediate scenario detail (352–361), Advanced 200 on Intermediate scenario detail (396–405), and route gate coverage list includes `situational`.
- `backend/tests/levelAccess.test.js`: core module/level gate tests; no situational-specific case found beyond shared gate behavior.
- `backend/tests/setup.js` sets `NODE_ENV=test`, uses `TEST_MONGODB_URI` or derives `lingrow_test` from `MONGO_URI`, falls back to `MongoMemoryServer`, and clears/drops only databases whose name includes `test`. It must still be run only with `NODE_ENV=test` and after confirming the test DB name is not `lingrow_ai`.

---

## 6. Read-only database baseline

Captured via Mongoose read-only queries against `MONGO_URI` database `lingrow_ai` (no `.save()`, updates, or live HTTP calls). Snapshots at 11:15:51Z, 11:17:17Z and 11:20:00Z were consistent.

### Collection counts

| Collection | Count |
|---|---:|
| `users` | 37 |
| `situationalphrases` | 7 |
| `situationalattempts` | 6 |
| `challengeprogresses` | 9 |
| `weakwords` | 8 |
| `readaloudattempts` | 1 |
| `passages` | 3,116 |
| `readingpassages` | 0 |
| `storyattempts` | 0 |
| `notifications` | 3 |

### Demo learner (`student@lingrow.demo`)

| Field / relation | Value |
|---|---|
| `_id` | `6a7c5544e9bbe4d7cf18c6c9` |
| Name / email / role | `Aarav Krishnan` / `student@lingrow.demo` / `student` |
| Level / `unlockedLevels` | `Advanced` / `["Beginner"]` |
| XP | `2517` |
| `onboardingCompleted` / `interestsOnboardingCompleted` | `true` / `true` |
| Interests | `technology-software`, `engineering`, `science-space`, `entertainment-media` |
| Streak / longest / timezone | `1` / `3` / `Asia/Kolkata` |
| `ChallengeProgress` total | 4 (categories: discover 1, world-stage 1, interview 1, listening 1; no `situational` key/category) |
| `WeakWord` total / by source | 8 / read-aloud 4, manual 2, simulator 1, world-stage 1 |
| `SituationalAttempt` total (all) / demo | 6 / 6 |
| Demo situational `ChallengeProgress` records | 0 |

### Situational catalog (7 scenarios)

All prompts have 4 options; phrase `keyTips` is optional and absent on the Intermediate/Advanced phrase cards observed.

| `_id` | Title | Category | Level | Phrases | Prompts |
|---|---|---|---|---:|---:|
| `6b22dd8726973e173405a970` | Politely Asking a Professor for a Deadline Extension | Campus Life | Beginner | 3 | 3 |
| `6b22dd8726973e173405a977` | Group Project Introduction & Task Division | Campus Life | Beginner | 3 | 3 |
| `6b22dd8726973e173405a97e` | Asking for Clarification During a Technical Lecture | Campus Life | Beginner | 2 | 3 |
| `6b22dd8726973e173405a984` | Ordering Food at the Campus Canteen & Paying | Social & Daily | Beginner | 2 | 3 |
| `6b22dd8726973e173405a98a` | Answering “Tell Me About Yourself” in a Job Interview | Professional & Jobs | Beginner | 3 | 3 |
| `6b22dd8740801ac015bebcea` | Participating in an Agile Standup & Communicating Blockers | Professional & Jobs | Intermediate | 2 | 1 |
| `6b22dd8740801ac015bebceb` | Executive Salary & Compensation Package Negotiation | Professional & Jobs | Advanced | 1 | 1 |

Breakdown: 5 Beginner, 1 Intermediate, 1 Advanced; 3 Campus Life, 3 Professional & Jobs, 1 Social & Daily.

### Existing situational attempts

| Attempt `_id` | Scenario reference | Score | Correct/Total | XP | Created |
|---|---|---:|---:|---:|---|
| `6a7c692cae40bee95827aae3` | `6a7c68a74136df8b704c3be9` (deleted; populate → `null`) | 100 | 1/1 | 30 | 2026-08-12T12:38:04.863Z |
| `6a7c6f3a1e347964800307b4` | `6a7c68a74136df8b704c3bf1` (deleted; populate → `null`) | 100 | 1/1 | 30 | 2026-08-12T13:03:54.948Z |
| `6a7c767e13948c3dbc25bc41` | `6a7c761595d3c28fcceb197b` (deleted; populate → `null`) | 100 | 3/3 | 30 | 2026-08-12T13:34:54.851Z |
| `6b2ad2c970d90b1842abe4d9` | `6b22dd8726973e173405a970` | 33 | 1/3 | 0 | 2026-12-22T19:43:05.351Z |
| `6b2bf85ddd72cdc6b729e3ec` | `6b22dd8726973e173405a970` | 33 | 1/3 | 0 | 2026-12-23T16:35:41.719Z |
| `6b2bf88ddd72cdc6b729e440` | `6b22dd8726973e173405a970` | 33 | 1/3 | 0 | 2026-12-23T16:36:29.529Z |

Consequences for read-only/browser work:

- The demo account has existing failed attempts on the first scenario; `completed` is `attemptsCount > 0`, so that scenario reports `completed: true` and `bestScore: 33` despite never passing 50.
- Three legacy attempts populate `scenario: null`; any UI consuming `Api.mySituationalAttempts()` must tolerate null.
- There are **zero** demo `situational:<id>` progression records; any real passing submission would trigger first-time progression + direct XP (double-award defect). Preflight makes no submissions.

---

## 7. Defects, risks, and deferred backend issues

| ID | Finding and evidence | Impact | Proposed disposition |
|---|---|---|---|
| **D1** | `GET /api/situational/scenarios` returns all scenarios (`...s.toObject()`) and full phrases/prompts/correct answers without level filtering (`routes/situational.js:9-42`). Frontend lists every card to Beginner students; clicking an Intermediate/Advanced card later returns 403. 403 body lacks `code: 'LEVEL_LOCKED'`, so `Api.request` (`api.js:100-108`) does not open the existing lock modal; the renderer shows generic `Could not open this situation` + Retry. | Content/tier leak and confusing locked-card UX for lower levels. | Backend contract is out of scope; in-block UI can handle 403 gracefully (e.g., display locked state/message) while preserving API. Do not claim backend fixed. |
| **D2** | Double XP on first passing submit: route calls `awardXP(req.user, xpEarned)` directly (`routes/situational.js:123-126`) and then `recordActivityCompletion` with the same `xp`, which on `isFirstTime` calls `awardXP` again (`progressionEngine.js`). Response exposes only base `xpEarned`, so client shows/adds one amount while actual user XP can increase by two times. | Learner XP divergence; data integrity risk if live submit tested. | Backend defect deferred; verification mocks submit; record in report. |
| **D3** | No idempotency/unique constraint on `SituationalAttempt` or submit; every passing retry/subsequent submit awards XP again (`routes/situational.js:86-161`; model has no unique index). A duplicate network request (e.g., lost response then retry) can create a second attempt + XP. | Repeat XP farming / duplicate attempts. | Backend defect deferred; client single-flight (`state.sending`) must be preserved; mocked tests forbid duplicate POSTs in normal flow; never submit live. |
| **D4** | `maybeAwardBadge(req.user)` called with wrong signature (`routes/situational.js:126`; `progressService.maybeAwardBadge(user, key, bonusXp)` requires `key`), so it always returns `null`. | Badge/progression call is a no-op; potentially misleading code path. | Backend defect deferred; no UI claim of badges. |
| **D5** | `GET /api/situational/scenarios/:id` duplicates the identical 403 check (`routes/situational.js:61-68` and `70-77`); 403 payload omits `code: 'LEVEL_LOCKED'` and `currentLevel` expected by generic client lock modal. | Dead code; generic lock error UX. | Backend deferred; in-block UI can show honest lock/error message. |
| **D6** | Weak submit validation: only `Array.isArray(answers)`; missing/NaN/out-of-range values become `-1`/`NaN` and still allow attempt persistence with score 0; extra array entries ignored; zero-prompt scenario yields score 0 attempt. | Malformed/clientside requests create junk attempts; no server input bounds. | Backend deferred; new UI validates answers and guards zero-prompt scenarios. |
| **D7** | Existing phrase cards use clickable `div` (`situ-phrase`) with no keyboard role/tabindex or `aria-pressed`; selection is mouse-only. Listen button calls `SpeechOutput.speak` with no toggle/stop; no TTS cleanup on navigation. | Keyboard/screen-reader accessibility gap; narration continues after leaving module. | Fix inside Phase 15 block/markup/CSS (semantic buttons, `aria-pressed`, keyboard, `SpeechOutput.stop` in cleanup/transitions). No shared-file change needed. |
| **D8** | `SituationalCleanup` aborts pending submit and calls `MicUI.stopAll()` (`views-student.js:6841-6848`), but never calls `SpeechOutput.stop()`. TTS can continue after `setView` navigation. | Audio bleed after navigation. | Fix inside block: call `SpeechOutput.stop()` in cleanup and before voice replay/leaving. |
| **D9** | Async stale-paint race: `#situ-next` is async — awaits fresh `Api.situationalScenarios()` then calls `backToGrid()`/`renderSituationalView(mount, fresh)` without checking whether the view is still active. If the student navigates away while that fetch is pending, the callback can repaint `#view-inner` over a newer view. `submitRoleplay` success continuation can also toast/addStudentXP after leaving if response resolves before cleanup abort catches; initial list/detail fetches are not abortable. | Stale view overwrite / misleading toast/XP after navigation. | Fix inside block with instance/disposed token, document/root checks around every async continuation, abort controller for submit (already), guard toast/addStudentXP/render; mocked navigation tests required. |
| **D10** | Frontend severity/status mismatch: `bestScore 33` is rendered in `pill sprout` for `completed` scenario; `completed` means any attempt, not pass. | Visual false-success signaling. | In-block presentation can distinguish attempted/passed (≥50) and label honestly using existing fields; no API change. |
| **D11** | Demo history contains 3 attempts with `scenario: null` after populate; renderer does not consume attempts history today, but any enriched UI must tolerate null. | Crash risk in related history presentation. | Preserve safe null handling; no backend change. |
| **D12** | Catalog data assumes non-empty `phrases` and `interactivePrompts`; `renderLearn` reads `target.englishText` and `renderQuestion` reads `prompt.prompt` without guards. Current 7 scenarios all have ≥1 phrase and ≥1 prompt, but backend schema does not require non-empty arrays. | Runtime error on malformed/empty scenario data. | In-block defensive empty/zero-question states in new renderer. |
| **D13** | "Say it aloud" mic capture is practice-only: transcript is never submitted, scored, or persisted; roleplay grading is 100% multiple-choice answer evaluation on server. | Product expectation gap if UI implies spoken grading. | Preserve honest scope; do not invent speech grading endpoint or claim acoustic score. UI copy should keep it as practice. |
| **D14** | Accessibility gaps in legacy UI: no focus management/live result announcement, question progress uses 0-based `aria-valuenow` with 1-based label, phrase selection mouse-only, option buttons lack group semantics, no `aria-busy` on loading. Existing `PracticeUI.error` (role alert), `empty` (role status), transcript (`aria-live="polite"`) are partial positives. | A11y regression/barrier for Phase 15 redesign if carried forward. | In-block address in new markup; retain shared helpers/classes where useful while keeping changes to the two approved files. |
| **D15** | Browser/server abort semantics: `Api.submitSituational` supports `AbortSignal`, but aborting fetch does not undo server-side work if request already reached server; response loss + retry can double-mutate (see D3). | Cannot guarantee "no persistence" from client abort; mock verification only. | Document limitation; never test live submit in Phase 15; mocked POST assertions only. |
| **D16** | Real microphone, SpeechRecognition, audible TTS, and live backend submit are not exercised in preflight; no frontend unit test harness exists; Playwright-core is installed under `backend/node_modules` with Chromium builds localized in `ms-playwright` (bundled default `chromium-1259` missing; `chromium-1260/chrome-win64/chrome.exe` exists). | Verification must use stubbed speech + route-intercepted API and explicit Chromium path. | Include exact path/plan in §12–§13; label limitations in implementation report after approval. |

No defect blocks the two-file scope; all backend contract defects remain deferred unless the approver explicitly expands scope (which would require a new preflight/approval).

---

## 8. Stitch references and design system audit

### Existing Stitch package (only these references were used)

- Project: **LinGrow AI: Dragon Academy** (`projects/17402599972656584044`).
- Preserved screens (8): Student Dashboard — Desktop/Mobile, Academy Map — Desktop/Mobile, Grammar Lesson — Desktop, Grammar Question — Mobile, Speaking Simulator — Desktop/Mobile.
- **No dedicated Conversation Village / Everyday Conversations / Situational screen exists** in the preserved Stitch exports. `implementation-mapping.md` only mentions `situational` in the Speaking Arena row as an additional related module/API touchpoint.
- Nearest reference: **Speaking Simulator — Desktop** (`screens/speaking-simulator-desktop.html`, 5,463,295 B) and **Speaking Simulator — Mobile** (`screens/speaking-simulator-mobile.html`, 830,880 B), plus existing `.da-speaking` CSS section (Phase 4) and `.da-readaloud` section (Phase 14) as implementation precedents. These are references for layout/tone patterns only; no situational mockup is claimed.

### Design system tokens and patterns available

- Tokens are already mapped in `frontend/css/dragon-stitch.css` `:root` from `design-system/manifest.json` / `design-md.md`: Electric Cobalt `#2456E6`, Deep Midnight `#10172A`, Coral `#FF6B4A`, Reward Amber `#FFB020`, Success `#15803D`, Error `#C62828`; light/dark surfaces, outline, semantic containers; Instrument Sans display, Manrope body, Red Hat Mono numeric/transcript; 8px spacing rhythm; radius/motion tokens.
- Existing DA CSS pattern: append-only, module-scoped section with local alias variables, `[data-theme="dark"] .da-<module>` overrides, `@media` responsive blocks, reduced-motion block, and scoped focus-visible/disabled rules. Phase 14’s `.da-readaloud` section (lines 4987–6191) is the immediate precedent.
- Reusable interactions from existing Stitch references (e.g., speaking simulator session/card layout) can inform the visual hierarchy, but prototype scripts, CDN Tailwind, hard-coded sample data, Stitch sidebar/bottom-nav shells and `class="dark"` toggles must not be copied. The app uses its existing shell, `data-theme` + `lingrow_theme`, Lucide icons and `Ignis.render`.

### Assets

- `docs/stitch/dragon-academy/assets/` contains 8 verified JPEGs totaling 6,820,861 B: `ai_partner_maya.jpg`, `ignis_academy_hero.jpg`, `region_grammar_castle.jpg`, `region_speaking_arena.jpg` (909,901 B, SHA-256 `d1686bb006488dbf44488bb9609ae4c0ef68561d9e80cfa8caf79cf60d8e6aa6`), `region_vocab_library.jpg`, `region_whispering_grove.jpg`, `region_world_stage.jpg`, `student_avatar_arjun.jpg`.
- Missing/unextracted from Stitch HTML: `region_listening_observatory.jpg` and `region_reading_sanctuary.jpg` have no embedded copies; external references for `region_whispering_grove.jpg`/`region_world_stage.jpg` are not byte-verified. Not needed for this module.
- `frontend/img/stitch/` contains 6 local JPEGs (the six regional images); no new asset will be downloaded or invented. Proposed Phase 15 direction can use existing tokens, Lucide, CSS, and existing Ignis mascot with **no new image asset** (optionally reference existing `region_speaking_arena.jpg` only if approved; not required).

### Proposed visual direction for approval only (not implemented)

**Conversation Village — Everyday Conversations**: a Stitch-token-aligned hero/header with `message-circle` icon, scenario catalogue cards using `--da-*` surfaces/outlines/radius/typography, category/level pills, attempt/best-score status, and a clean learn/roleplay workspace with phrase cards, listen controls, mic practice panel (practised-only label), progress indicator, option cards, result summary with Ignis, and explicit loading/empty/error states. No dedicated Stitch screen exists; design derives from existing DA design system and the nearest speaking-simulator patterns.

---

## 9. Strict file scope (proposed; awaiting approval)

### In scope — only these two source files

1. **`frontend/js/views-student.js`** — replace only the **EVERYDAY CONVERSATIONS** block, **lines 6764–7176**, bytes **344,153–361,095** (16,942 bytes), with the redesigned `.da-situational` renderer/state machine using existing shared helpers and API contracts.
   - Must remain byte-identical:
     - Prefix lines 1–6763, 344,153 bytes, SHA-256 `6fa608ec288214fcdcfd146f9abeb7ceedbcb5c49498179cfe5e529b7e622c67`.
     - Suffix lines 7177–7416, 12,808 bytes, SHA-256 `3f71d16423dc2f8226a7be646116dec2cb4a4f409894a1ccb12fe724fd3126e6` (includes shared `renderLockedModuleView`, Profile, etc.).
   - Keep `VIEW_RENDERERS['situational']` registration and `window.SituationalCleanup` hook interface compatible with `frontend/js/app.js:708`.
   - In-block fixes allowed: semantic phrase selection, TTS stop/cleanup, stale-async/disposed guards, zero-prompt/missing-field states, accessible live/focus states, safe status labels. No new global dependencies/routes/endpoints.
2. **`frontend/css/dragon-stitch.css`** — **append-only** Phase 15 section at current EOF (byte 219,265, after line 6191 / closing Phase 14 block), introduced by a unique marker such as `/* Phase 15 — Conversation Village / Everyday Conversations */`.
   - Existing 219,265 bytes (SHA-256 `45be99c06fc09117c9a9e24e6b4d3376636c4779ec22a30f4c3b7ad2ac78bb6c`) must remain an exact prefix.
   - All new selectors scoped under `.da-situational` (including `[data-theme="dark"] .da-situational`, media queries, focus-visible/disabled/reduced-motion rules, and prefixed keyframes such as `da-situational-*`/`da-convo-*`). Do not edit existing Phase 1–14 CSS in place or add unscoped selectors.

### Evidence after explicit approval only

- Create timestamped backups under `docs/stitch/dragon-academy/verification/phase-15/`:
  - `views-student.js.<timestamp>.bak` (expected 373,903 B, SHA-256 `a758cfc2…4a9bd`)
  - `dragon-stitch.css.<timestamp>.bak` (expected 219,265 B, SHA-256 `45be99c0…8bb6c`)
- Add only Phase 15 verification evidence under `phase-15/`: screenshots (`*-mocked.png`), `browser-results.json`, `learner-data-before.json`, `learner-data-after.json`, integrity proof, and implementation report. Never overwrite prior phase evidence.

### Explicitly out of scope / not claimed fixed

- Shared frontend files: `app.js`, `api.js`, `speech.js`, `mic-ui.js`, `practice-ui.js`, `turn-ui.js`, `shell.js`, `index.html`, `map-home.js`, `views-dragon-academy.js`, all other renderer JS/CSS/HTML/assets.
- Backend: all `backend/src/**` routes/models/services/middleware/config, `server.js`, tests, package/dependency/config/env files, DB migrations/seeds.
- Backend defects D1–D6/D15 (level filtering/stripping on list, double/repeat XP, idempotency, badge no-op, duplicate 403/error code, validation, server-side abort semantics), real submissions/XP/progression mutations.
- Real microphone/SpeechRecognition/audible TTS verification; no new assets/parallel design system.
- No shared-file blocker: `app.js` already calls `SituationalCleanup`, and `Api.submitSituational` already supports `AbortSignal`; if any requirement later needs a shared file, stop and seek new approval rather than editing it.

---

## 10. Functional preservation requirements

The redesigned block must preserve all existing observable behavior unless explicitly improved in-block:

1. **Renderer/navigation:** register `VIEW_RENDERERS['situational']`; initial loading → scenario catalogue; `backView: 'speak'` via `PracticeUI.head`/`PracticeUI.bindBack`; heading/fantasy/subtitle preserved; single root/state per open.
2. **Scenarios list:** use `Api.situationalScenarios()`; render actual API title/category/level/phrase count/prompt count/context/`completed`/`bestScore`; preserve empty state when array empty; safe display for missing optional/falsy fields; loading and error/retry states (`Learning`/`Loader` pattern); no hard-coded scenario content or fake counts; handle `GET /scenarios/:id` 403 gracefully without implying access.
3. **Scenario open:** use `Api.getSituationalScenario(id)` with loader; error card with retry; no crash on 404/403/network failure; abort/ignore stale results after navigation; preserve back to grid without losing page context or stale-render races.
4. **Learn view:** display scenario category/level/title/context; phrase cards show speaker, English text, explanation, optional `keyTips`; Listen uses `SpeechOutput.speak(englishText)` (with safe stop/toggle behavior and navigation cleanup); target phrase selection works by mouse/keyboard and updates `Say it aloud` prompt; handle zero phrases safely; mic practice states via `MicUI` + `SpeechInput` + `TurnUI.mountMic` + Ignis are preserved and transcript remains `aria-live`; mic capture stays practice-only (not submitted/scored).
5. **Roleplay questions:** initialize `answers` length to `interactivePrompts.length` with `-1`; option selection stored; Back/Next navigation preserves answers and disabled boundary states; progress label/dots updated; cannot advance without selection; final submit validates all answers with user-facing message/jump to missing; zero prompts handled gracefully with no crash.
6. **Submit:** call `Api.submitSituational(id, answers, { signal })` with exact answers array order/payload shape; single-flight guard (`sending`) prevents duplicate clicks/retries while pending; abort controller registered with cleanup; pending thinking state shown; failure preserves answers, shows error/retry; retry sends same payload; success transitions to result.
7. **Result/actions:** render server `score`, `correctCount`, `totalQuestions`, `xpEarned`, `message`, and `evaluatedAnswers` (question prompt, selected option, correct option on wrong, explanation); Ignis mood based on `score >= 50`; if `xpEarned > 0`, toast `+N XP` and call `addStudentXP(res.xpEarned)` exactly once; if 0, do not toast/add XP; Try again resets question/answers/result without refetch; Back to situations refetches `Api.situationalScenarios()` with fallback to existing scenarios, updates best/attempt status, and guards against stale navigation.
8. **Cleanup:** `window.SituationalCleanup` aborts pending submit, stops microphone/waveform via `MicUI.stopAll()`, stops any narration via `SpeechOutput.stop()`, and marks instance disposed so late promises do not paint/toast/add XP; restore/clear hook on grid return consistent with current code.
9. **Preserve API/usage contracts:** no changes to `Api.*` method names/signatures, no new endpoints, no changes to XP formula/score semantics, no client-side recomputation of server truth, no backend calls beyond scenarios/detail/submit; map/dashboard `Api.mySituationalAttempts()` untouched.

---

## 11. Accessibility requirements and audit

### Legacy gaps observed

- Phrase selection uses non-focusable `<div class="situ-phrase">` with click handler; no role/keyboard/`aria-pressed`.
- Question changes/result transitions have no live announcement or focus movement; `PracticeUI.result` is plain markup; initial loading lacks explicit `aria-busy`.
- Progress dots use `aria-valuenow` based on 0-based index while label is 1-based (`Roleplay 1 of 3` shows 0 of 3 dots done); needs consistent accessible progress semantics.
- Listen button has only `aria-label="Listen to phrase"` with no toggle/stop state; TTS can outlive view.
- Error/empty helpers provide `role="alert"` / `role="status"` and transcript has `aria-live="polite"` — preserve these good behaviors.

### Required Phase 15 acceptance criteria

- **Semantics/keyboard:** all interactive controls are native buttons/links or have proper role/tabindex; phrase target selection operable by Tab/Enter/Space with `aria-pressed` or equivalent state; full learn → roleplay → submit → result flow keyboard-only; visible `:focus-visible` styles using DA tokens.
- **Announcements/focus:** loading has `aria-busy`/status; errors use alert semantics and focus-retry behavior; stage changes announce via scoped polite live region without stealing focus during mic recording; move focus appropriately on opening scenario / entering roleplay / showing result, with stable focus restoration on retry/back; result summary exposed as status/region or focused heading.
- **Labels/states:** options use `aria-pressed` or radio-group semantics with accessible names containing option text; disabled states reflected natively; progressbar has valid min/max/now and 1-based current label; status pills include text, never color alone; icons `aria-hidden`; mic/transcript labels clear; no unlabeled buttons.
- **Visual/theme/responsive:** meet contrast using `--da-*` tokens in light and dark; 44px minimum touch targets; layouts verified at 1440, 768, 390 px; no horizontal overflow; text wraps for long phrases/options; dark theme via `[data-theme="dark"]` and `prefers-reduced-motion` disables non-essential transitions/animations; recognisable focus indicators on all surfaces.
- **Preserve** existing `aria-live="polite"` transcript and role alert/status semantics of shared PracticeUI helpers where used.

---

## 12. Automated test plan (to run only after explicit approval)

### Pre-edit protection

1. Recheck `git status --short`, branch, HEAD, and SHA-256 of protected files against this report/baseline; abort if anything unexpected changed.
2. Capture read-only DB snapshot (`learner-data-before.json`) for demo/catalog counts exactly as in §6.
3. Create timestamped backups under `phase-15/` and verify backup hashes match `a758cfc2…4a9bd` (JS) and `45be99c0…8bb6c` (CSS).

### Static and integrity checks

| Check | Requirement |
|---|---|
| `node --check frontend/js/views-student.js` | Exit 0 |
| `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css` | Exit 0 |
| Byte-boundary proof against backups | Prefix bytes 0–344,153 and suffix bytes from `renderLockedModuleView` to EOF byte-identical; block change confined to lines 6764–7176 |
| CSS append-only proof | Existing 219,265 bytes exact prefix; new marker count 1 at EOF; every new selector scoped under `.da-situational` (dark/media/reduced-motion/keyframes scoped/prefixed); 0 unscoped selectors |
| Hash table | Recompute all protected files; compare against §1/Phase 14 post-edit; only two approved source targets differ from backups/current baseline |
| Scope check | No unexpected files in `git status`; only approved two source files + new `phase-15/` evidence after implementation |

### Preserved/targeted backend tests (after approval; test environment only)

- Existing frontend has no unit-test runner; automated checks are static/integrity + mocked Playwright.
- Targeted backend tests can be run in `backend/` with `NODE_ENV=test` and verified test-DB guard (never `lingrow_ai`):
  - `npx vitest run tests/situational.test.js tests/gate3bModuleGates.test.js`
  - Record file/test counts; ensure setup resolves to `lingrow_test`/memory, not the live DB. These only verify unchanged backend contracts; no backend edits are planned.
- Optional read-only sanity: `git diff --name-only` + integrity JSON script (run from temp outside repo, delete before finishing).

---

## 13. Mocked Playwright verification plan (after approval only)

### Environment and safety setup

- App at `http://127.0.0.1:5000` (local static frontend); browser via `backend/node_modules/playwright-core` using existing Chromium binary at `C:/Users/HP/AppData/Local/ms-playwright/chromium-1260/chrome-win64/chrome.exe` (present; bundled default 1259 absent). If using local server process, start/stop only for verification; no live API traffic.
- **All `/api/**` requests intercepted** with deterministic fixtures: `/api/auth/me` fixture user (demo-shaped session), `/api/situational/scenarios`, `/api/situational/scenarios/:id`, `/api/situational/attempts/me`, submit route, and any sidebar/topbar auxiliary calls. Prefer `addInitScript` localStorage token + mocked `/api/auth/me` so no real login/API request is needed. Any unmatched `/api/**` request must be recorded and **failed**, and any unexpected POST/PUT/PATCH/DELETE must be blocked. No real `POST /api/situational/.../submit` can reach the server.
- Stub `SpeechOutput`, `SpeechInput` and mic/waveform entry points in page context for deterministic state transitions; optionally exercise real `MicUI.startWaveform` permission-denial branch with patched `getUserMedia(NotAllowedError)` as Phase 14 did. No real audio device claim.
- Use fixture data derived from the real schema/catalog (not live data mutations), including pass/fail scores, `xpEarned: 0`, positive XP, missing optional `keyTips`, null/missing fields, locked-card 403, zero-prompt/empty-phrase edge cases. Screenshots named `*-mocked.png`; all API data clearly synthetic.

### Scenario matrix (minimum 25 cases)

| # | Scenario | Assertions |
|---:|---|---|
| 1 | Initial loading | Skeleton/loader + `aria-busy`/live announcement; no scenario cards until resolved; no flash |
| 2 | Scenario catalogue success (desktop 1440 light) | Real fixture cards with title/category/level/counts/context/status pills; `backView='speak'`; accessible names; no fake numbers |
| 3 | Empty catalogue | `No situations yet` empty state shown; no retry loop; grid empty |
| 4 | Catalogue error + retry | 503 shows error + message, retry focusable; retry reloads and renders fixture cards; request count 2 |
| 5 | Open scenario loading → learn | Detail fetch pending loader; resolves to learn view with scenario card and phrases |
| 6 | Detail error / locked 403 + retry | Error state shown for 500/403 with honest message (no crash); retry reissues detail request; 403 not silently treated as success |
| 7 | Learn content + optional fields | Phrases/explanation/keyTips render when present and omit cleanly when absent; optional missing context safe; zero-phrase fixture shows graceful empty state |
| 8 | Listen narration control | Stubbed `SpeechOutput.speak` called with phrase text; toggle/stop or re-click cancels previous; `aria-pressed`/label/state announced; no TTS claim |
| 9 | Phrase selection keyboard + mouse | Mouse click selects; Tab+Enter/Space selects; `aria-pressed`/current target updates “Say it aloud” prompt; focus stays logical |
| 10 | Mic permission failure | Real `MicUI.startWaveform` denial path yields denied state/hint; no recognition start; retry after permission starts once; navigation cancels |
| 11 | Mic recording/processing/result/retry | Idle→recording waveform→stop/processing→result transcript (`aria-live`)→retry; `SpeechInput` stop/start counts correct; transcript not submitted to API |
| 12 | Start roleplay / first question | Progress shows 1 of N; prompt/options rendered; Next disabled until selection; accessible group/labels |
| 13 | Answer navigation prev/next | Select, Next, Back, change answer; selections preserved by index; boundary disabled; focus/progress updates |
| 14 | Submit validation | Attempting submit with missing answers shows toast/jumps first unanswered (if reachable via state/Back); no POST issued |
| 15 | Submit pending + single-flight | Pending shows thinking, controls disabled; double click/Enter/rapid duplicate dispatch sends exactly one mocked POST with exact `{ answers }` in prompt order |
| 16 | Submit success pass (≥50) | Server fixture score/correct/total/message/evaluated answers rendered; result focus/live announcement; toast + `addStudentXP(xp)` called once; pass styling; `progression` ignored as in legacy |
| 17 | Submit success fail (<50) and zero XP | Fail messaging/mascot; `xpEarned: 0` shows no `+0 XP`, no `addStudentXP`; feedback correct/recommended/explanation displayed; Try again resets |
| 18 | Submit failure + retry | 500 shows error/retry, preserves answers, no XP/toast; retry sends identical payload and then renders success once |
| 19 | Honest server XP | Fixture `xpEarned` nondefault (e.g. 27) displayed exactly; no hardcoded `+20`; `addStudentXP` mirrors exact value; omitted/zero safe |
| 20 | Try again + Back to situations | Try again clears answers/result and returns to Q1; Back refetches scenarios and displays updated best/attempt counts; fallback to old list on refetch failure |
| 21 | Locked scenario / 403 behavior | Locked fixture card gives graceful lock/non-success feedback; no generic crash; no invented unlock |
| 22 | Navigation cleanup during pending submit | Navigating away aborts submit (`signal.aborted`), calls `MicUI.stopAll` and `SpeechOutput.stop`; late resolve/reject causes no paint/toast/XP |
| 23 | Stale async race guards | Delay detail/list/back-to-situations fetch, navigate away, resolve late: no overwrite of newer view/toast/XP (covers D9) |
| 24 | Responsive/theme matrix | 1440 light/dark, 768 light/dark, 390 light/dark catalogue+learn+roleplay+result; no horizontal overflow; touch targets ≥44px; dark overrides readable |
| 25 | Reduced motion, console/request audit, screenshots | Reduced-motion disables animations; keyboard-only pass; 0 unexpected console/page errors; all API intercepted with 0 unexpected requests; capture mocked screenshots (loading/error/empty/list desktop+mobile light/dark/learn/recording/question/submit-error/result pass/fail/matrix/reduced-motion) labeled `*-mocked.png` |

Record results in `phase-15/screenshots/browser-results.json` (summary total/passed/failed, per-scenario details, audits, request counts) and screenshots under `phase-15/screenshots/`. No real submit/network mutation is permitted; limitations (real mic/TTS/backend persistence) must be stated honestly in the implementation report.

---

## 14. Learner-data safety plan

### Read-only baseline to preserve

Before any post-approval verification (and never during preflight) capture a fresh read-only snapshot (`learner-data-before.json`) and compare after all mocked/static checks (`learner-data-after.json`). Expected invariants from this preflight:

- Demo user (`student@lingrow.demo`): `xp = 2517`, `level = Advanced`, `unlockedLevels = ["Beginner"]`, onboarding fields `true`, `streak = 1`, `longestStreak = 3`, role `student`.
- `SituationalAttempt`: total `6`, demo `6`; scores/xp and timestamps unchanged; 3 legacy attempts still `scenario:null` on populate; 3 attempts on first scenario score `33`, `xpEarned=0`.
- Demo `ChallengeProgress`: total `4`; situational records `0`; categories/XP unchanged.
- Demo `WeakWord`: total `8`; source counts read-aloud 4, manual 2, simulator 1, world-stage 1 unchanged.
- Collection counts: `users 37`, `situationalphrases 7`, `situationalattempts 6`, `challengeprogresses 9`, `weakwords 8`, `readaloudattempts 1`, `passages 3116`, `readingpassages 0`, `storyattempts 0`, `notifications 3` (if unrelated background scheduler changes a collection outside the situational/learner invariants, document the discrepancy and re-check before treating it as verification failure; no live server calls should be needed as all API is mocked).

### Guardrails for post-approval verification

1. **No live submissions:** do not call `POST /api/situational/scenarios/:id/submit` or any mutating endpoint against the running backend. All browser API traffic is route-intercepted/guarded; fail on unmatched `/api/**`.
2. **No real login dependency preferred:** initialize session via mocked `/api/auth/me` + token; if any real server access is needed for static serving only, do not send state-changing requests.
3. **DB tests isolated:** if running backend vitest tests, enforce `NODE_ENV=test` and verify `TEST_MONGODB_URI`/test setup selects `lingrow_test` or `MongoMemoryServer`; never run against `lingrow_ai`. Preflight itself ran no tests and made no writes.
4. **Read-only queries only:** Mongoose `find`/`countDocuments`/`aggregate`/`lean` only; never update/delete/seed/sync.
5. **Evidence hygiene:** backups/evidence only under `phase-15/`; never modify prior evidence, learner records, catalog data, or source beyond the two approved files; no commits/resets/stashes/checkouts/cleanups; temp verification scripts outside repo deleted and verified.
6. **Failure rule:** any demo XP/attempt/progression/weak-word change, or any unmatched API request reaching the server, is an immediate verification failure requiring investigation; never "fix" it by mutating data back.

---

## 15. Recommendation and explicit approval checklist

### Recommendation

Proceed with **Phase 15 — `situational` / Conversation Village / Everyday conversations** as a **two-file frontend redesign**:

- `frontend/js/views-student.js` — ONLY lines 6764–7176 (16,942 bytes; prefix/suffix byte-identical).
- `frontend/css/dragon-stitch.css` — append-only `.da-situational` Phase 15 section after byte 219,265 (existing prefix byte-identical).

No shared-file blocker was found: `app.js` already calls `window.SituationalCleanup`, and `Api.submitSituational` already supports `AbortSignal`; TTS cleanup can be implemented inside the situational block. Backend defects (D1–D6/D15, especially listing locked content, double/repeat XP, idempotency, badge no-op, validation) remain deferred and will not be claimed fixed. Verification will be static/integrity + targeted test-DB tests + route-intercepted mocked Playwright + read-only before/after DB snapshots; no live learner mutations.

### Approval checklist (reply explicitly before implementation)

- [ ] **Target confirmed:** approve `situational` / “Conversation Village — Everyday conversations” as the next module after Phase 14 Read Aloud.
- [ ] **Visual direction approved:** approve the “Conversation Village — Everyday Conversations” direction based on existing Dragon Academy design-system tokens/patterns; acknowledge there is **no dedicated Stitch situational screen** and no new assets/design system will be invented.
- [ ] **Two-file scope approved:** `frontend/js/views-student.js` block lines 6764–7176 only (prefix/suffix byte-identical) + append-only `.da-situational` section at EOF of `frontend/css/dragon-stitch.css`; no other source/backend/CSS/HTML/asset/dependency/config changes.
- [ ] **Shared-file boundary acknowledged:** no `app.js`/`api.js`/`speech.js`/`mic-ui.js`/`practice-ui.js`/`turn-ui.js` changes; if one becomes necessary, stop for new approval. In-block TTS cleanup/stale-async guards/a11y fixes are included.
- [ ] **Backend defects deferred:** acknowledge D1–D6 and D15 (list tier leak, duplicate/repeat XP, no idempotency, badge no-op, 403 payload/duplicate check, weak validation, server-side abort semantics) will not be fixed or claimed fixed in Phase 15 implementation.
- [ ] **Verification plan approved:** static node/diff/boundary/CSS-scope checks, targeted test-DB tests if desired, read-only DB before/after snapshots, and fully route-intercepted mocked Playwright matrix (25 cases) with no live submissions/learner mutations.
- [ ] **Evidence/backups approved:** create timestamped backups and evidence only under `docs/stitch/dragon-academy/verification/phase-15/`; preserve all prior Phase 1–14 evidence; no commits/resets/stashes/checkout/cleanups.
- [ ] **Limitations acknowledged:** real microphone/STT/TTS and real backend persistence/XP behavior remain intentionally unexercised and unverified; mocked verification cannot prove server-side idempotency or acoustic scoring; mic capture stays practice-only.
- [ ] **Approval decision:** approve / approve with modifications / decline (specify any requested scope or design changes).

**PHASE 15 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL. NO IMPLEMENTATION CHANGES AUTHORIZED YET.**
