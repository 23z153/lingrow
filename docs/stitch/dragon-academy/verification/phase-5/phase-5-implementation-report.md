# Phase 5 — World Stage Redesign Implementation Report

## Scope (approved, honored)
- Modified only: `frontend/js/views-world-stage.js`
- Appended only: `.da-world-stage` styles to `frontend/css/dragon-stitch.css`
- No backend, no shared infrastructure, no `world-stage.css`, no `speech.js`/`mic-ui.js`/`turn-ui.js`/`practice-ui.js`/`api.js`/`app.js`/`shell.js`/`index.html` changes.
- No microphone access requested. No DB writes performed by this agent.

## What changed

### 1) `frontend/js/views-world-stage.js` (presentation + approved micro-fixes)
- Added `.da-world-stage` root class to all 6 screen wrappers (hub, setup, prepare, live, processing, report + report-error state) so scoped CSS applies without touching `ws-*` base classes.
- **Mic-check cleanup (approved):** `MicUI.stopWaveform()` is called at session start (`startStageSession`) and when opening setup (`openSetup`), in addition to existing `cleanupPrepare()` (which already stops waveform) and setup back/cancel paths. This prevents the setup mic-check stream from leaking through prepare.
- **Retry transcript deduplication (approved):** `sendSpeechSegment` now detects a retry of the same pending segment (`text` + `audioDurationSeconds`) and does not append the text again to the live transcript; it still scrolls and retries the send.
- **Accessible audience-question announcement (approved):** question container now has `role="region"`/`aria-label="Audience question"`; question meta is `aria-live="polite"` and is updated with "Question from {name}: {text}"; answer input gets `aria-describedby="ws-question-text"` and receives focus (deferred, try/catch) when a question appears.
- **Factual audio/transcript disclosure (approved):** setup mic-check card shows: "When you use voice, your browser may process audio for speech recognition. LinGrow saves your transcript and speech report, not raw audio recordings." Live podium mic area shows: "Transcript and report are saved; raw audio is not stored." (No invented consent/retention guarantees; no backend changes.)
- **Report subtitle corrected (approved):** "8 dimensions, 100 points" -> "8 dimensions, 95 points total (8 weighted categories)". No backend scoring changed.

### 2) `frontend/css/dragon-stitch.css` (append-only)
- Appended a `.da-world-stage`-scoped Phase 5 block (hub stats/stage cards/history, setup grid/rules/mic-check/disclosure, prepare countdown, live amphitheater podium/audience/mic dock/question panel, processing, report/score/dimensions/metrics/corrections, responsive breakpoints, reduced-motion). No earlier Phase 1-4 blocks modified.

## Integrity / scope proof
- Branch: `ui-redesign/dragon-map-shell` @ `16d6a922648cee2d8e1eaebb0df7be50e80e0da2` (unchanged).
- `backup/pre-dragon-phase1` unchanged.
- `git diff --stat` shows only the 6 pre-existing modified Phase 1-4 files plus `frontend/js/views-world-stage.js`; `frontend/css/dragon-stitch.css` remains untracked (as before) with appended Phase 5 block.
- Unchanged (hash-verified against baseline): `frontend/css/world-stage.css`, `frontend/index.html`, `frontend/js/map-home.js`, `frontend/js/views-dragon-academy.js`, `frontend/js/views-student.js`, `frontend/js/views-simulator.js`, `frontend/js/speech.js`, `frontend/js/mic-ui.js`, `frontend/js/turn-ui.js`.
- Final hashes:
  - `views-world-stage.js` = `39C036E7BB3A737D04D19C118AD307678AB5422A2029C4A96123986EBA318922` (57217 bytes)
  - `dragon-stitch.css` = `65860C54CDCE68E8DBD91DC2432F1B77B65636139E76A9F9A4618A1299F45164` (135943 bytes)
  - Baseline before edit: `views-world-stage.js` `E317C5E4...689D` (55808 bytes), `dragon-stitch.css` `EECA3A8...3B13` (111609 bytes)

## Verification (real evidence)

### Static / syntax
- `node --check frontend/js/views-world-stage.js` -> exit 0 (**PASS**).
- `git diff --check -- frontend/js/views-world-stage.js frontend/css/dragon-stitch.css` -> LF/CRLF warning only, no whitespace/error markers (**PASS**).
- Scoped-class presence: `da-world-stage` count = 7 in `views-world-stage.js` (all screen wrappers). (**PASS**)
- Report subtitle: "95 points total (8 weighted categories)" present; "100 points" absent. (**PASS**)
- Disclosure strings present in setup (`ws-privacy-note`) and live (`ws-privacy-note--live`) markup. (**PASS**)
- Dedupe guard present (`pendingSame`). (**PASS**)
- Question aria/focus present (`role="region"`, `aria-live="polite"`, focus + describedby). (**PASS**)

### Automated tests (Vitest, backend)
Command: `cd backend && npx vitest run tests/worldStage.test.js tests/gate3bModuleGates.test.js tests/levelAccess.test.js tests/gate4FrontendIntegration.test.js`

Result: **4 test files passed, 62 tests passed** (18.10s).
- Includes `worldStage.test.js` (9 tests, including sequential duplicate-end XP regression) and module/level/gate4 integration suites.
- Pre-existing Mongoose `findOneAndUpdate` deprecation warnings observed (unchanged).

### Real text-mode demo-account verification
**Not executed by this agent in this turn.** Reason: no browser automation harness attached in this run and no confirmed running backend+Mongo demo session to drive an end-to-end browser flow without guessing credentials/state. No fake screenshots or fake session IDs are claimed.

What is evidenced instead: `worldStage.test.js` (passing) exercises real route handlers with in-memory Mongo for create/speech/question/answer/end/report/history/stats, including the sequential duplicate-end XP guard. A manual/automated browser pass should be run in the prepared environment per the Phase 5 matrix (Advanced demo account, text mode, hub->setup->prepare->live->finish->report, confirm report values and XP delta; Intermediate/Beginner gate rejection; simulated voice-state rendering only; no real microphone).

### Simulated voice-state verification
**Not executed as live browser interaction (no mic, by instruction).** Code-level confirmation: mic states still driven by existing `setMicState`/`MicUI`/`SpeechInput` handlers; setup mic-check uses existing `MicUI.startWaveform` result states (ready/denied/unsupported/retry). No `SpeechInput`/`MicUI`/`speech.js` behavior changed.

### Not run / not claimed
- No Playwright/visual browser screenshots captured in this turn.
- No real microphone used/requested.
- No real demo-account end-to-end browser session executed in this turn.
- No full regression of all Phase 1-4 Vitest suites beyond the targeted 4 files above.
- No backend tests added/modified.

## Known limitations / separate maintenance (unchanged, out of scope)
- `POST /question` and `/answer` lack active-session gates; unknown questionId returns 500; out-of-enum session create returns 500.
- XP claim sequential-safe but not atomic; save-before-award loss window; empty-session XP farming possible.
- No session expiry/abandon/TTL; transcripts persist indefinitely; no deletion endpoint.
- LLM question generation passes no model (fallback path).
- Evaluation heuristic-only; dimension maxima sum 95 (report label now matches); estimated-WPM labeling mismatch.
- `@xenova/transformers` missing from `backend/package.json` (local Whisper fallback broken on clean install).
- `speech.js` `_cleanupLocalRecorder` leak and double mic-stream behavior unchanged.
- No consent/retention product policy beyond the new factual UI disclosure.

## Files changed
- `frontend/js/views-world-stage.js`
- `frontend/css/dragon-stitch.css` (append-only)
