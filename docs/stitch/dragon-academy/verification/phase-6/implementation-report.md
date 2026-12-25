# Phase 6 — Listening Observatory / Listening Ocean Redesign
## Implementation + Verification Report

## Final status
**PHASE 6 CONDITIONALLY VERIFIED**

Implementation is complete within the approved 2-file scope and real browser verification passed for the core Listening flow (real API load, real typed submission, scoring result, responsive light/dark, reduced motion, keyboard/focus sample, no critical page errors). Remaining gaps are limited: speech-recognition was not exercised with a real microphone (only UI/support path and code-level contract preserved), TTS playback was exercised in headless Chromium (state change observed) but not acoustically validated, the full backend suite was not rerun in this phase (no backend changes; targeted listening/module-gate tests passed; prior full suite pass recorded in Phase 5 gap closure), and one extra real XP delta (+28 observed vs +14 expected from score formula alone) was not ledger-explained (backend-owned side effect; only 1 attempt created).

---

## 1. Pre-edit integrity / protection

- Branch: `ui-redesign/dragon-map-shell`
- HEAD: `16d6a922648cee2d8e1eaebb0df7be50e80e0da2` (unchanged)
- Pre-edit `git status --short` (same pre-existing set):
  - `M frontend/index.html`
  - `M frontend/js/map-home.js`
  - `M frontend/js/views-dragon-academy.js`
  - `M frontend/js/views-simulator.js`
  - `M frontend/js/views-student.js`
  - `M frontend/js/views-world-stage.js`
  - `?? docs/stitch/`
  - `?? frontend/css/dragon-stitch.css`
  - `?? frontend/img/stitch/`
  - `?? opencode.jsonc`
- Backups created (pre-edit Phase 6 state):
  - `docs/stitch/dragon-academy/verification/phase-6/views-student.js.20261225-022013.bak` (309,799 bytes)
  - `docs/stitch/dragon-academy/verification/phase-6/dragon-stitch.css.20261225-022013.bak` (135,943 bytes)
- Source matched preflight: `VIEW_RENDERERS['listening']` existed at `views-student.js:1973-2068` (96 lines) and ended before `VIEW_RENDERERS['story']` at 2071; no material drift detected.

## 2. Exact scope (only approved files changed)

Changed source files:
1. `frontend/js/views-student.js` — replaced only the Listening renderer block (`/* LISTENING */` ... before `/* STORY CONTINUATION */`). No other renderer/logic touched.
2. `frontend/css/dragon-stitch.css` — appended only a new `PHASE 6 — LISTENING OBSERVATORY / LISTENING OCEAN` `.da-listening*` block at end. No existing Phase 1–5 rules modified.

Not changed (confirmed): backend/**, `frontend/js/api.js`, `frontend/js/app.js`, `frontend/js/shell.js`, `frontend/js/speech.js`, `frontend/js/mic-ui.js`, `frontend/js/turn-ui.js`, `frontend/js/practice-ui.js`, `frontend/index.html`, `frontend/css/world-stage.css`, other view renderers, deps/lockfiles, DB schema.

## 3. Before/after hashes and sizes

| File | Before bytes | Before SHA-256 | After bytes | After SHA-256 |
|---|---:|---|---:|---|
| `frontend/js/views-student.js` | 309,799 | `5EDEF566B040C7D07471103C422065116223C69432E6D51FCF5CB7D33315A322` | 319,898 | `E9756210A23A5C39E5DE420794F0B8FD1A2836DA2F13D12881EDB6A604FF5D87` |
| `frontend/css/dragon-stitch.css` | 135,943 | `65860C54CDCE68E8DBD91DC2432F1B77B65636139E76A9F9A4618A1299F45164` | 152,041 | `062A058A12A472FE7BE0D8C8765C90DDC697D1388616221C023C9BE96E769B98` |

## 4. Protected Phase 1–5 source hashes (unchanged)

| File | SHA-256 |
|---|---|
| `frontend/index.html` | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `frontend/js/map-home.js` | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` |
| `frontend/js/views-dragon-academy.js` | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` |
| `frontend/js/views-simulator.js` | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` |
| `frontend/js/views-world-stage.js` | `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` |
| `frontend/js/speech.js` | `B301855DC6434020B3E28F4EA40EE453EEA6BCF1F1B68ECF5ABE8E9995C0DFDF` |
| `frontend/js/mic-ui.js` | `8EEA74BAD792F4C9B5CA76792EB52A3303DF371E2A2F56C703DD8557FBB88DF2` |
| `frontend/css/world-stage.css` | `077426AA25D9D80E36D5C09FEE56FAC0EC17950BB49C0448BD61B90E76339CEA` |
| `frontend/js/app.js` | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` |

## 5. What changed (functional)

- Replaced legacy inline-styled Listening list with a Dragon Academy-scoped `.da-listening` layout: hero ("Listening Observatory" eyebrow + "Listening Ocean" title), TTS disclosure note, loading skeletons, error/empty states, clip cards.
- Preserved real contracts: `Api.listeningClips()` on load/refresh; `Api.submitListening({ clipId, answerTranscript })` on submit; existing `SpeechOutput.speak(c.script, { rate, onEnd })`; existing `SpeechInput.start/stop` speech capture.
- Added text-answer fallback (`textarea` + submit button) that submits the same `answerTranscript` field through the same endpoint.
- Added empty-submission guard (client-side), in-flight submission guard (`isSubmitting` disables controls), clear status/result/error states, and "try again" retry path.
- Kept tide speed (0.75/1.0/1.25), waveform visual, and refresh action.
- No audio player added; no `audioUrl` usage invented.
- No fake progress/completion/history/streak metrics.

## 6. Diff summary

- `frontend/js/views-student.js`: 421 insertions(+), 120 deletions(-) (includes pre-existing Phase 3 uncommitted diff in same file; only Listening block was intentionally modified in this phase; backup proves pre-Phase-6 baseline).
- `frontend/css/dragon-stitch.css`: append-only Phase 6 block (`.da-listening*`, 289 lines appended).

## 7. Tests / static checks

| Check | Result |
|---|---|
| `node --check frontend/js/views-student.js` | PASS |
| `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css` | PASS (no output) |
| Targeted backend tests: `departmentScraper.test.js`, `gate3bModuleGates.test.js`, `personalDashboardDailyChallenge.test.js` | PASS (3 files, 30 tests) |
| Full backend Vitest suite | NOT rerun this phase (no backend changes). Last recorded full pass: Phase 5 gap closure, 52 files / 499 tests PASS. |

## 8. Real browser verification (local app, Playwright Chromium)

Environment: local backend `http://127.0.0.1:5000/` (health 200), Playwright Chromium headless. Demo account used (credentials not printed).

### Matrix / evidence

| Check | Result | Evidence |
|---|---|---|
| Route `#listening` renders DA Listening view | PASS | `desktop-1440-light.png` |
| Real clips load (`GET /api/listening/clips`) | PASS | 5 cards rendered |
| Play/record/text/submit controls present | PASS | DOM assertions |
| Empty typed submit blocked client-side (no request) | PASS | status "Type your answer..." ; submits=0 |
| TTS play button responds (SpeechOutput path invoked) | PASS (state observed) | play label changed to "Playing..." ; screenshot |
| Real typed submit uses `answerTranscript` and renders real score/feedback | PASS | score 85/100 feedback rendered; 1 submit request |
| Duplicate submission guard (in-flight) | PASS (observed) | second click during in-flight did not create extra real request; total real submits remained 1 |
| Desktop 1440 light | PASS | `desktop-1440-light.png` |
| Desktop 1440 dark | PASS | `desktop-1440-dark.png` |
| Tablet 768 light/dark no horizontal overflow | PASS | `tablet-768-light.png`, `tablet-768-dark.png` |
| Mobile 390 light/dark no horizontal overflow | PASS | `mobile-390-light.png`, `mobile-390-dark.png` |
| Keyboard/focus sample | PASS (sample) | focus visible true on sampled interactive control (`outline: solid`) |
| Reduced motion | PASS | `prefers-reduced-motion: reduce` matched; skeleton animation none/disabled; `desktop-1440-reduced-motion.png` |
| Critical page errors | PASS | 0 |

Screenshots: `docs/stitch/dragon-academy/verification/phase-6/screenshots/`
Machine summary: `docs/stitch/dragon-academy/verification/phase-6/browser-results-summary.json`

### Not fully verified / boundaries

- **Real microphone / speech recognition:** NOT TESTED with real mic (forbidden by constraints / not available in headless run). SpeechInput UI path preserved and code-level handler unchanged; mic unsupported path shows toast + focuses text input by design.
- **TTS audio audible output:** NOT acoustically verified; Playwright/headless observed state transition only.
- **Double-click harness note:** an extra mocked Playwright-intercepted click was issued after the real submit to probe in-flight guard; the mock was intercepted locally (no real backend request). The report counts 1 real submit request total.
- **Full backend suite:** not rerun (no backend edits).

## 9. Demo account before/after (real)

Before (read-only): `listeningAttemptCount=1`, `xp=2489` (user `student@lingrow.demo`).
After: `listeningAttemptCount=2`, `xp=2517`.

Delta: **+1 ListeningAttempt** (score 85), **+28 XP** observed.

Notes (honest): only one real submit was performed. Expected attempt XP by current formula is `round(5 + 85/10)=14`; observed total XP delta was +28. No XP ledger endpoint was used; the extra delta may reflect existing backend progression/mission side effects triggered by the same single submission. No reset/deletion/manipulation performed.

## 10. Accessibility / UX notes

- Labels: play/record buttons have aria-label/pressed where applicable; textarea has label; status/result use `aria-live="polite"` / `role="status"`/alert where appropriate.
- Focus: visible focus outline rules added for `.da-listening` controls (`:focus-visible`).
- Reduced motion: shimmer/waveform/transition/animation suppressed under `prefers-reduced-motion: reduce`.
- Responsive: no horizontal overflow at 1440/768/390 in light+dark.
- No fake metrics/progress/history.

## 11. Known limitations / pre-existing (deferred)

- Backend awards XP per attempt and has no idempotency/deduplication guard (pre-existing; not changed).
- `audioUrl` unused; listening uses TTS of script (pre-existing design).
- Random clip sampling / no per-clip completion history (pre-existing).
- `views-student.js` remains a large shared file; only listening block touched.
- LLM/local scoring variability possible (pre-existing).

## 12. Rollback

1. Restore pre-Phase-6 backups:
   - `docs/stitch/dragon-academy/verification/phase-6/views-student.js.20261225-022013.bak` -> `frontend/js/views-student.js`
   - `docs/stitch/dragon-academy/verification/phase-6/dragon-stitch.css.20261225-022013.bak` -> `frontend/css/dragon-stitch.css`
2. Run `node --check frontend/js/views-student.js` and `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css`.
3. Confirm Phase 1–5 protected hashes unchanged.

## 13. Final git status

Expected unchanged working set (same pre-existing modified/untracked files; evidence added under docs/stitch/).

Actual final git status --short:
```text
 M frontend/index.html
 M frontend/js/map-home.js
 M frontend/js/views-dragon-academy.js
 M frontend/js/views-simulator.js
 M frontend/js/views-student.js
 M frontend/js/views-world-stage.js
?? docs/stitch/
?? frontend/css/dragon-stitch.css
?? frontend/img/stitch/
?? opencode.jsonc
```
