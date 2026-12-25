# LinGrow AI — Dragon Academy Phase 4 (Speaking Simulator) — Implementation Report

- **Option implemented:** A — Speaking Simulator only (per approved preflight).
- **Branch / HEAD:** `ui-redesign/dragon-map-shell` @ `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`; rollback tag `backup/pre-dragon-phase1` unmoved; **no commit made**.
- **Verification:** local server (stopped afterwards), Chrome via `playwright-core`, 2026-12-25.

## 1. Exact files changed

| File | Change |
| --- | --- |
| `frontend/js/views-simulator.js` | Simulator presentation only (hub hero, scenario tier indicators, live partner banner, dock status text) + End-submission guard + two pre-existing race fixes in the same file (below). +79 / −54 lines vs HEAD. |
| `frontend/css/dragon-stitch.css` | Append-only `.da-speaking` styles (+16,578 bytes). Existing prefix byte-identical to backup (`cssPrefixSame: true`). |

Backups/hashes: `backups/baseline-hashes.json`, `backups/views-simulator.js.20261225-001831.bak` (`F8C151BC…7D2`), `backups/dragon-stitch.css.20261225-001831.bak` (`90AE9F47…68BF`).
Final: `views-simulator.js` 58,510 bytes `5F077147…747F0`; `dragon-stitch.css` 111,609 bytes `EECA3A86…AD3B13`.

## 2. Screens and interactions redesigned

- **Hub:** always-dark Speaking Arena hero (local `region_speaking_arena.jpg`, Ignis mascot) with real stats chips (sessions/average/streak from `/simulation/stats`); environment cards restyled (tokens, hover, 44px buttons); history card retained with real sessions/scores.
- **Scenario selection:** responsive cards with level/duration/best-score pill presentation; tier-locked scenarios (level above the student's) show “Requires {level}” pill, dashed muted card, “Reach {level} to unlock” instead of Configure, and a toast on card activation. Backend creation gate remains authoritative.
- **Configuration modal:** `.da-speaking`-scoped card/character-option/segmented-control styling; existing fields, enum values (duration 5/10/15, modes), defaults, and Begin handler untouched.
- **Live conversation:** dark AI-partner banner (avatar, character name/role, scenario, Learning/Challenge pill, countdown, Finish) inside the app shell; restyled turn card, AI/student bubbles (student bubble forced to readable primary-container against the legacy `!important` gradient), Learning-feedback card, hint drawer, and the TurnUI voice/text dock (sticky within the scroll view, in-shell on mobile, genuine MicUI waveform/states only; dock status line now reflects recording/processing). No fabricated live metrics, teammate names, transcripts, or scores.
- **Final report:** gauge, weighted category breakdown with correct scales (Grammar /20, Vocabulary /15, Sentence Formation /15, Communication Clarity /15, Response Relevance /15, Fluency & Delivery /20 — Clarity is **not** relabeled pronunciation), delivery-metrics section preserving server “Verified vs Estimated” labelling, mistakes/recommendations/replay restyled; genuine `xpAwarded` toast/flow unchanged.
- Two pre-existing simulator-file defects fixed as part of presentation wiring (documented, in-scope file): (1) env/scenario cards were double-bound (button + card), firing `openEnvironment` twice and racing its loader; now bound once on the card. (2) `openEnvironment` never hid its delayed `Loader.show` handle, so fast responses were wiped by the loader mounting at 300ms; the handle is now hidden on settle.

## 3. Functionality preserved

Renderer registration/navigation, env/scenario selection, config modal + durations, Learning/Challenge modes, session creation/IDs, AI greeting/turns, voice+text input, `SpeechInput`/`MicUI` integration (no media requests during render), TTS/listen buttons, hints, pending-turn recovery + `AbortController`, `SimulatorCleanup` registration and `app.js` dispatch, end-session processing, heuristic final evaluation with original labels/scales, XP/streak/progression/history, retry paths, Intermediate+ restriction. All API calls, payloads, response-field consumption, and session-state transitions are unchanged. **End/Submit guard added:** `SimState.finishing` + immediate Finish-button disable — double activation fires exactly one `/end` request (verified). Backend idempotency was **not** claimed or fixed.

## 4. Test commands and genuine results

- `node --check frontend/js/views-simulator.js` — **OK** (final code).
- `git diff --check` — **exit 0** (pre-existing CRLF warnings only).
- Vitest (from `backend/`, final code): `simulation, situational, worldStage, speakingVolcano, gate3bModuleGates, gate4FrontendIntegration, levelAccess, progress, frontendRace10D, personalDashboardDailyChallenge, grammar, grammarCheck, adminGrammarImport` → **Test Files 13 passed (13), Tests 110 passed (110)**. Log: `vitest-phase4.log`.

## 5. Browser matrix and screenshots

`browser-verification.json`: `checksFailed: 0`, 0 page errors, 0 failed requests except the 1 deliberate aborted turn (pending-recovery simulation); 3 console errors all attributed (aborted-turn simulation, deliberate Intermediate 403 probe, deliberate Beginner 403 probe). Server log: `browser-server.log`; harness: `verify-phase4.js`.

- **Advanced 1440×1000 light:** entry via Phase 2 map Speak→Simulator; hub (5 envs, stats chips match `/stats`); scenario select; config (no session created on open, exactly one on Begin); real text conversation incl. aborted-first-turn → retry block → retried turn persisted **exactly once**; second turn persisted; hint from server; double-activation Finish → exactly one `/end` (response `xpAwarded:36, overallScore:81` matched the on-screen gauge and `/20`,`/15` scales); completed session present in history.
- **Tablet 768 light / Mobile 390 light / Desktop dark:** hub, scenario select, config render without horizontal overflow; themes applied.
- **Intermediate (real `reelqa1`, in-memory interests bypass only):** Advanced scenario card shows tier-locked state with no Configure button; direct creation probe → backend 403 `{locked:true, requiredLevel:"Advanced"}` (no session created).
- **Beginner (real `student.c@…`):** lands on onboarding; `/api/simulation/environments` → 403 `ONBOARDING_REQUIRED` (screenshot `actual-beginner-onboarding-gate-1440-light.png`).
- **Reduced motion:** transitions collapsed.
- Situational and World Stage UIs were not modified (protected hashes below); their suites pass (110-test run includes `situational` + `worldStage`).

Screenshots (18 PNGs in this directory): `hub-advanced-1440-light.png`, `hub-envs-…`, `scenarios-…`, `config-…` (1440/768/390/dark), `live-text-advanced-1440-light.png`, `live-pending-retry-advanced-1440-light.png`, `live-voice-SIMULATED-{recording,result}-mobile-390-dark.png`, `report-advanced-1440-light.png`, matrix hub/config shots, `scenarios-intermediate-tierlocked-1440-light.png`, `actual-beginner-onboarding-gate-1440-light.png`, `reduced-motion-hub-1440-light.png`. Key screenshots were visually inspected (this caught and fixed a student-bubble contrast defect and a `[hidden]` voice/text overlap before final verification).

## 6. Genuine versus simulated microphone verification

- **Genuine (real account, real backend):** hub/select/config, text-mode conversation end-to-end (real LLM/heuristic replies, persistence, hint, recovery, end/report/history), tier gates, reduced motion.
- **Simulated (explicitly labeled, no microphone):** voice-mode recording/processing/result *state rendering* on mobile-dark, by stubbing `SpeechInput.start/stop`, `MicUI.startWaveform`, and `SpeechOutput` methods in the test page only; the stub transcript was submitted as a real turn (server 200, persisted). **No real microphone permission was requested, no real recording or transcription occurred, and no production speech code was modified.** Real-mic verification (Chrome SR interim/final, permission-denied UX, local Whisper fallback, TTS audibility) remains a manual checklist item.

## 7. Before/after integrity hashes

| File | Before | After | Status |
| --- | --- | --- | --- |
| `frontend/js/views-simulator.js` | `F8C151BC…7D2` | `5F077147…747F0` | Changed (approved target) |
| `frontend/css/dragon-stitch.css` | `90AE9F47…68BF` | `EECA3A86…AD3B13` | Changed (append-only; prefix byte-identical) |
| `views-student.js` (Phase 3) | `5EDEF566…A322` | same | Unchanged |
| `views-world-stage.js`, `views-dragon-academy.js` (Phase 2), `map-home.js` + `index.html` (Phase 1) | baseline | same | Unchanged |
| `speech.js`, `mic-ui.js`, `turn-ui.js`, `practice-ui.js` (in baseline list where recorded), `api.js`, `app.js`, `shell.js` | baseline | same | Unchanged |
| Phase 1/2/3 evidence JSON + reports | baseline | same | Unchanged |

Full machine comparison: `checks.integrity.protectedNow` (all `unchanged: true`) and `cssPrefixSame: true` in `browser-verification.json`.

## 8. Known limitations and outstanding issues

1. **Backend `/end` is not idempotent** (repeat calls re-award XP) — mitigated client-side only (single-flight guard); backend fix is a separate ticket. Related documented XP issues remain untouched: first-completion ≈2× nominal XP on read-aloud/situational/simulator, and the previously flagged possible double-XP path — no backend changes were made.
2. **Audio/speech debts left untouched per scope:** `_cleanupLocalRecorder` stream leak (`speech.js:109-111`), structural double mic streams (waveform + recorder), deprecated `ScriptProcessor`, no client duration/size guardrails, no transcription fetch timeout, and `@xenova/transformers` missing from `backend/package.json` (local Whisper fallback likely broken on clean installs; Firefox/cloud-blocked users affected). No `MediaRecorder` exists or was introduced.
3. **Privacy disclosure gap:** no consent prompt and no disclosure of vendor-cloud SR, PCM-to-backend fallback uploads, or indefinite transcript retention (no TTL/deletion path). Preserved as-is per decision; needs separate product review — no claims invented.
4. **No onboarded Beginner account** in DB; Beginner gate verified via real-account onboarding 403 probe. Intermediate used the labeled in-memory interests bypass.
5. **No live metrics or pronunciation scoring** in the simulator (by design): delivery metrics appear only in the final report with server Verified/Estimated labelling; score scales are weighted points, not percentages.
6. Simulator sessions never expire server-side (`abandoned` is never set); “retry” always creates a new session — preserved.
7. Verification created real completed simulator sessions/attempts on demo accounts through normal app use (text turns, one simulated-voice turn, report completions).

## 9. Confirmation of no unauthorized changes

Only `frontend/js/views-simulator.js` and `frontend/css/dragon-stitch.css` were modified for Phase 4 (plus new evidence files under `docs/stitch/dragon-academy/verification/phase-4/`). Backend, API contracts, database/schema/data, shared speech files (`speech.js`, `mic-ui.js`, `turn-ui.js`), `practice-ui.js`, `views-student.js`, `views-world-stage.js`, Phase 1 Home, Phase 2 Map, Phase 3 Grammar, shell/navigation, and Stitch exports are unchanged (hash-verified above).

## 10. Uncommitted confirmation

All Phase 4 changes remain **uncommitted** in the working tree on `ui-redesign/dragon-map-shell`; the rollback tag `backup/pre-dragon-phase1` is unchanged; the local verification server was stopped.
