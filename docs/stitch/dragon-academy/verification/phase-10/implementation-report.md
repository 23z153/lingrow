# Phase 10 — Weak Words Lab Redesign
## Implementation + Verification Report

## Final status
**PHASE 10 CONDITIONALLY VERIFIED**

Implementation is complete within the approved 2-file scope, including the critical false-success fix, load-race guard, assessment single-flight guard, and focus preservation. Real read-only browser verification passed for the daily card/hero/matrix/reduced-motion. All completion/assessment flows were verified with **mocked** intercepted responses only (no real submissions). Demo XP/progress unchanged. Real backend persistence for completes/assessments was intentionally not exercised.

---

## 1. Summary

Redesigned Weak Words Lab to the Dragon Academy system (DA hero with real milestone state, pronunciation card, assessment options, complete states) in light/dark at 1440/768/390, and fixed the four confirmed frontend defects from preflight: false-success completion, initial-load race, assessment double-submit window, and option-click focus loss. Preserved daily-5 flow, real-audio/TTS, interim speech matching, fallback Confirm, replay/skip, all payloads and backend idempotency semantics.

## 2. Exact modified files and boundaries

| File | Before | After |
|---|---|---|
| `frontend/js/views-weakwords.js` | 42,407 B, `8371796A894D011433F6A4634BC2F7DA97F6E671C867BB95890C5327876AA829` | 44,403 B, `787261A1C4BE5E6FD2B4A77A323A35FAEC445E949C7A3B1CAE3B09859D3CA640` |
| `frontend/css/dragon-stitch.css` | 170,096 B, `3361D23C8AA9906505E489662B29CD23D61C4B1A444B01CEDD11C81C3259BD91` | 174,857 B, `EE51D08789C1090F053D7ADD07C2DD09441F23F8BF1CF47F2AB3CC6A6E576FC7` |

Backups: `docs/stitch/dragon-academy/verification/phase-10/views-weakwords.js.20261225-123445.bak`, `dragon-stitch.css.20261225-123445.bak`. CSS proof: backup is an exact prefix of the new file (append-only, +4,656 chars). JS edits are confined to the Weak Words IIFE (this file contains no other module); phonetic helpers at file end, `window.formatWeakWordSource`, and all payloads unchanged (verified by diff review + boundary check script output recorded during implementation).

## 3. Design implementation

- `.da-weakwords` root scope on loading/error/shell templates; DA hero (cobalt gradient) with real milestone bar state from API (`xpEarnedToday`, learnt/goal, date) — no hardcoded totals.
- Pronunciation card, syllable/phonetic pills (Red Hat Mono), meaning panel, mic zone, assessment option rows (selected state via class + `aria-pressed`), feedback badges, complete states — all restyled to DA tokens for light/dark; responsive ≤720/≤420px; `prefers-reduced-motion` suppresses transitions/animations under `.da-weakwords`. No dedicated Stitch screen/artwork exists for this module (synthesis, as preflight stated); no new artwork added.

## 4. Critical bug fixes

- **A. False-success (§5A):** `markCurrentWordPassed` no longer sets `wordSolvedInCard`/`sessionPassed` before the await. A `_completingWord` in-flight latch (reset in `finally`) blocks duplicate activations. On API failure: solved latch cleared, `sessionPassed` entry removed, truthful `ok:false` message `Could not save your pronunciation (<server error>). Please try again.`, polite announcement, card remains retryable (no Next button). Success (XP toasts, badges, solved state) only after server confirmation. Verified mocked: failure → ✗ truthful message, no Next; retry → success with Next. Exactly 1 request on triple-click in both attempts.
- **B. Load race (§5B):** `_wwGen` generation counter; entry captures generation, currency = generation match **and** `.da-weakwords` still present in root. Late daily-load success/error renders are dropped if the user navigated away. Verified with 3s-delayed daily GET + navigate to Listening (destination unchanged).
- **C. Assessment single-flight (§5C):** handler now returns immediately if `submittingAssessment` (checked before any request), options + submit disabled while pending, restored on failure. Verified: triple-click + Enter during delayed mocked failure → exactly 1 request; controls restored; retry succeeds (2nd request). Backend atomic claim/409 unchanged and still the authority — frontend guard does not replace it.
- **D. Focus preservation (§5D):** option click captures q/opt indices, re-renders, then refocuses the equivalent `[data-assess-q][data-assess-opt]` button. Verified: focus `0/1` before Enter → still `0/1` after rerender.

## 5. Preserved functionality

Daily-5 set/progress from real API, real `audioUrl` playback with TTS fallback, SpeechInput interim matching (350ms) + error classification, WX fallback Confirm (unsupported/denied), skip/replay/jump-to-pending, assessment gating (all answered), mascot celebrations, payloads `{word, spokenTranscript}` and `{answers}`, XP values (word +10, goal bonus +20, assessment `max(10, correct×10)` — server-side, untouched), Beginner+ gate, `formatWeakWordSource` export.

## 6. Accessibility improvements

- Polite live region (`#ww-live`) for pronunciation save success/failure and assessment outcomes; mic instruction `role=status`; interim transcript `aria-hidden` (avoid chatter); card feedback `role=status`.
- Assessment options expose `aria-pressed` selected state and `disabled` while submitting; mic button keeps its aria-label; visible `:focus-visible` rings via DA CSS; focus restored after rerenders (§4D).

## 7. Test results and counts

| Check | Result |
|---|---|
| `node --check frontend/js/views-weakwords.js` | PASS |
| `git diff --check -- frontend/js/views-weakwords.js frontend/css/dragon-stitch.css` | PASS |
| `npx vitest run tests/weakwords.test.js tests/gate3bModuleGates.test.js` (backend) | PASS (2 files, 30 tests) |
| Full backend suite | Not rerun (no backend changes) |

## 8. Browser verification

Playwright Chromium, local app (demo credentials never printed). Results JSON: `screenshots/browser-results.json`.
- **Real (read-only):** `.da-weakwords` + pronunciation card render; hero shows real state (2026-12-25, 0 EXP today, 0/5 learnt — harness assertion `Words Learnt` failed only on CSS-uppercase `innerText` casing; values present, not a product defect); 1440/768/390 × light/dark screenshots, no horizontal overflow (diff=0); keyboard focus sample visible (mic button, outline+shadow); reduced-motion matched with seg transition `1e-05s`; 0 page errors.
- **Mocked (intercepted POSTs):** complete failure → truthful error + retryable (1 req triple-click); retry success (2nd req, Next appears); 5 mocked completions unlock assessment; focus preservation `0/1`; assessment triple-click/Enter → 1 req, failure restores controls, retry succeeds; delayed-load race → Listening unchanged; screenshots: `complete-failure/success`, `assessment*`, `race-load-after-navaway`, matrix `card-*`.
- Audio/TTS: Listen controls exist in real card; acoustic output not verified headlessly. Microphone: not used (SpeechInput stubbed unsupported in mock flows to reach fallback deterministically; real SR paths exercised only as handlers in code, not acoustically).

## 9. Screenshots and evidence

`docs/stitch/dragon-academy/verification/phase-10/screenshots/` (matrix `card-{1440,768,390}-{light,dark}.png`, real card, mocked failure/success/assessment, race, reduced-motion) + `browser-results.json`. Preflight: `../preflight-report.md`. Backups in this directory (`*.20261225-123445.bak`).

## 10. XP/progress integrity

Read-only DB checks before/after (demo):
- Before: `xp=2517, WeakWord=8, today(2026-12-25) completed=0, xpToday=0, assessed=false`.
- After: identical (`xp=2517, WeakWord=8, todayCompleted=0, todayXp=0, assessed=false`).
- **No real word completion or assessment submitted. No XP/progress/history mutation.** (Note: `GET /daily` write-on-read had already created today's progress doc before this phase; verification loads did not change completion/XP fields.)

## 11. Remaining defects and limitations

- Real complete/assessment persistence and XP under real traffic: **unverified** (mocked only, per instructions).
- Backend (pre-existing, untouched): `GET /daily` write-on-read; fallback Confirm self-attestation (server ignores transcript); `/result` repeat-correct +5 XP farming at API level; bulk harvesting inflates missCount by design.
- Real microphone/TTS acoustics not verified in headless environment.
- Decorative glyph strings in hero/buttons remain (valid UTF-8; touched strings only minimally changed).
- Full backend suite not rerun (no backend changes).

## 12. Phase 1–9 integrity verification

Unchanged hashes spot-verified after implementation: `weakwords.css A686A4EA…`, `views-idioms.js 3F66F17C…`, `views-student.js E33D0303…`, `views-reading.js F3C4CA48…`, `index.html C654900B…`, `map-home.js F1294677…`, `views-dragon-academy.js F888BE2C…`, `views-simulator.js 5F077147…`, `views-world-stage.js 735CF05C…`, `app.js 3A6E5B0F…`, `api.js E4FA0947…`, `speech.js B301855D…`, `mic-ui.js 8EEA74BA…`, `routes/weakwords.js 1E5A229E…`, `weakWordService.js E557FA94…`. No backend/API/HTML/shared-speech/asset/dependency changes. No commit.

Rollback: restore both `*.20261225-123445.bak` backups; `node --check` + targeted vitest; confirm hashes above.

## 13. Final Git status

```
 M frontend/index.html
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
(Pre-existing Phase 1–9 set + expected `views-weakwords.js` modification.)

**PHASE 10 CONDITIONALLY VERIFIED**
