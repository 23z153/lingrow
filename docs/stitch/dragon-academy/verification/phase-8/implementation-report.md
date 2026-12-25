# Phase 8 — Vocabulary Library / Vocabulary Forest Redesign
## Implementation + Verification Report

## Final status
**PHASE 8 CONDITIONALLY VERIFIED**

Implementation is complete within the approved 2-file scope. Real read-only browser verification passed for catalogue/flashcards, keyboard flip, responsive matrix, reduced motion, and both navigation races. Quiz/MCQ/spoken/summary flows were verified with **mocked** intercepted responses only (no real XP-awarding submission, per instructions) with single-flight guards proven (exactly 1 request per triple-click). Demo XP/progress unchanged. Backend defects below remain unfixed by design (out of scope).

---

## 1. Pre-edit integrity / protection

- Branch: `ui-redesign/dragon-map-shell`; HEAD: `16d6a922648cee2d8e1eaebb0df7be50e80e0da2` (unchanged).
- Pre-edit `git status --short`: pre-existing Phase 1–7 set (no `views-reading.js` surprise — already modified in Phase 7).
- Backups:
  - `docs/stitch/dragon-academy/verification/phase-8/views-student.js.20261225-114716.bak` (319,898 B)
  - `docs/stitch/dragon-academy/verification/phase-8/dragon-stitch.css.20261225-114716.bak` (158,738 B)
- Source matched preflight: vocabulary block at `views-student.js:549-1174`, peer renderer after; no material drift.
- **Boundary proof after edit:** text before the VOCABULARY marker and after the PEER marker is byte-identical to the backup; CSS is a strict append (backup is a prefix of the new file).

## 2. Exact scope

1. `frontend/js/views-student.js` — **only** the vocabulary block (≈548–1174 pre-edit numbering):
   - **Race protection:** renderer-local `_vocabGen` generation counter (`_nextVocabGen`/`_isVocabCurrent` checking both generation and that mount still contains `.da-vocabulary`). Initial load now renders a loading skeleton immediately and returns without rendering if stale. Step-2 quiz fetch (`generateVocabQuiz`) is generation-checked before rendering questions/empty state. Countdown auto-advance captures its generation, verifies currency on each tick, stores its timer in `_countdownTimer`, and is cleared on skip, on fire, and on `renderVocabMain`/restart.
   - **Single-flight guards:** MCQ per-question `_mcqInFlight` set (rapid clicks ignored; that question's buttons disabled during flight; restored on recoverable error; result re-render + announcement once). Spoken `_spokenInFlight` boolean (record button disabled during evaluation; restored in `finally`; duplicate `onEnd` ignored).
   - **Restart fix:** Review Deck now also resets `quizQuestions`, `sessionXPEarned`, `wrongWords` (client state only).
   - **Flashcard a11y:** card is `tabindex="0" role="button"` with `aria-pressed` kept in sync and an `aria-label` describing state/action; Enter/Space keydown flips (preventDefault on Space); hidden face gets `aria-hidden` to avoid duplicate SR content.
   - **Announcements:** polite live region `#vocab-live` (word changes, step changes, quiz/spoken outcomes); quiz feedback (`role=status`) and spoken status/result (`role=status`, `aria-live=polite`).
   - **Wrapper:** all vocabulary screens now render inside `.da-vocabulary`; initial loading/empty visuals added. All API methods/payloads, step semantics, XP values, and badge behavior preserved. The existing auto-advance behavior is preserved (still 1.5s) but now generation-guarded and cancellable.
2. `frontend/css/dragon-stitch.css` — appended only `PHASE 8 — VOCABULARY LIBRARY / VOCABULARY FOREST` `.da-vocabulary*` block (DA tokens, stepper/flashcard/modal styling, skeletons, sr-only live region, focus-visible, responsive, `prefers-reduced-motion` suppressing flip/shimmer/transitions). The local `region_vocab_library.jpg` was **not** referenced (gradient synthesis used instead; asset exists locally if a future phase wants it). No Phase 1–7 CSS altered.

Not changed: backend/**, `api.js`, `app.js`, `shell.js`, `speech.js`, `mic-ui.js`, `index.html`, `reading.css`, other renderers, deps/lockfiles.

## 3. Before/after hashes and sizes

| File | Before bytes | Before SHA-256 | After bytes | After SHA-256 |
|---|---:|---|---:|---|
| `frontend/js/views-student.js` | 319,898 | `E9756210A23A5C39E5DE420794F0B8FD1A2836DA2F13D12881EDB6A604FF5D87` | 323,246 | `E33D03031DE7B8D084E721713123EE12B66C0AFDB02136E60DB22F41D5F2FA0F` |
| `frontend/css/dragon-stitch.css` | 158,738 | `9E7C8A1974B88491370F6909E08F9F4156C9616C59F1EA41D351C75E29D74945` | 163,296 | `5A18603FA9ABA6BBBE042B6E3E90E09BDFBA442136DDDF0920F20A8985CE02B8` |

Vocabulary block grew 27,922 → 31,225 chars (guards/a11y/states); prefix/suffix outside the block byte-identical; CSS append +4,560 chars with backup as exact prefix.

## 4. Protected Phase 1–7 hashes (unchanged)

`index.html C654900B…`, `map-home.js F1294677…`, `views-dragon-academy.js F888BE2C…`, `views-simulator.js 5F077147…`, `views-world-stage.js 735CF05C…`, `views-reading.js F3C4CA48…`, `reading.css 14508577…`, `app.js 3A6E5B0F…`, `api.js E4FA0947…`, `speech.js B301855D…`, `mic-ui.js 8EEA74BA…`, `world-stage.css 077426AA…`, `backend/src/routes/vocabulary.js AFD3EBB1…` — all match pre-edit values.

## 5. Tests / static checks

| Check | Result |
|---|---|
| `node --check frontend/js/views-student.js` | PASS |
| `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css` | PASS |
| `npx vitest run tests/gate3bModuleGates.test.js` (backend) | PASS (1 file, 18 tests) |
| Full backend suite | Not rerun (no backend changes; last full pass Phase 5 gap closure 52/499) |

## 6. Browser verification (Playwright Chromium, local app)

### Real-API (read-only) evidence
- `#vocabulary` renders `.da-vocabulary`, real stepper + flashcard from real catalogue — PASS. Screenshots: `flashcards-1440-light-real.png`, flipped back (`flashcards-flipped-1440-light-real.png`).
- Flashcard keyboard: focusable (`tabindex=0`, `role=button`, `outline: solid`); Enter flips — PASS.
- Listen button responds (headless TTS state only; audio not acoustically verified) — PASS (limited).
- Countdown modal appears at deck end — PASS (`countdown-1440-light-real.png`).
- **Countdown race:** navigated to `#listening` during the 1.5s countdown; after 3.5s the Listening view remained and no vocabulary UI overwrote it — PASS (`race-countdown-after-navaway.png`).
- **Load race:** delayed (3s) mocked-delayed real vocabulary GETs + navigate away → Listening destination unchanged — PASS (`race-load-after-navaway.png`). Caveat: sync route-handler delay blocks the driver thread, so intermediate loading observation is timing-limited; the stale-overwrite assertions passed.
- Matrix 1440/768/390 × light/dark at flashcard/step: no horizontal overflow (diff=0) — PASS (6 screenshots).
- Reduced motion: media matched; flip `transition-duration` = `1e-05s` under reduce — PASS (`flashcards-1440-reduced-motion.png`).
- Critical page errors: 0.

### Mocked evidence (clearly labeled; no DB writes, no XP)
Intercepted `POST /vocabulary/quiz` and `POST /vocabulary/assessment` with delayed fixture responses; SpeechInput stubbed for Step 3:
- Mocked quiz renders Step 2 questions — PASS.
- **MCQ single-flight:** triple-click during delayed mocked assessment → exactly **1** request; feedback rendered — PASS.
- Second mocked MCQ → total mocked MCQ requests = 2 (one per question) — PASS.
- Mocked spoken (stubbed SpeechInput with delayed `onEnd`, triple mic activation) → exactly **1** spoken request; mocked result pill renders — PASS.
- Mocked summary renders; Review Deck restart returns to Step 1 flashcards — PASS.
- Mocked tests prove renderer handlers/guards only; they do **not** verify real backend persistence, scoring, or XP awards (intentionally not exercised).

Results: `docs/stitch/dragon-academy/verification/phase-8/screenshots/browser-results.json`.

## 7. Demo account impact (before/after, read-only DB check)

- Before: `xp=2517, VocabProgress=8, mastered=8`.
- After: `xp=2517, VocabProgress=8, mastered=8` (total `timesReviewed` sum 16, unchanged by verification since all submits were intercepted).
- **No real MCQ/spoken submission performed. No XP mutation.**

## 8. Backend defects — documented, NOT fixed (maintenance backlog)

1. Server trusts client-supplied `correctIndex` for MCQ correctness/XP (forgery risk).
2. No server idempotency on assessment/review: replayed requests re-award XP and increment `timesReviewed` (frontend guards mitigate accidental double-clicks only).
3. `GET /daily` and `POST /quiz` do not enforce level gates; no endpoint filters `active=false` words.
4. Failed spoken answers still award +5 XP; `mastered` latches true forever.
5. Daily set reshuffles on every uncached call.
(Compare: no Listening-style per-call double award exists in this route.)

## 9. Rollback

1. Restore `phase-8/views-student.js.20261225-114716.bak` → `frontend/js/views-student.js`.
2. Restore `phase-8/dragon-stitch.css.20261225-114716.bak` → `frontend/css/dragon-stitch.css`.
3. `node --check frontend/js/views-student.js`; `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css`.
4. Confirm protected hashes unchanged.

## 10. Final integrity

- Only the vocabulary block + appended CSS changed (byte-identical prefix/suffix proof in §1/§3).
- No backend/API/DB/HTML/assets/deps/lockfile changes. No unrelated uncommitted work overwritten. No real submission/XP mutation. No commit.
- Final `git status --short` unchanged from pre-edit (same Phase 1–8 modified/untracked set; `views-student.js` was already modified by Phases 3/6).

**PHASE 8 CONDITIONALLY VERIFIED** — gaps: real MCQ/spoken backend persistence not exercised (by instruction; mocked only), TTS/microphone not acoustically/real-mic verified, backend trust/idempotency defects remain open.
