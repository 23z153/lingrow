# Phase 13 — Story / Reading Grimoires & Stories
## Implementation + Verification Report

## Final status
**PHASE 13 CONDITIONALLY VERIFIED**

Implementation is complete within the approved 2-file scope. Real read-only browser verification passed for catalogue/narration/navigation/matrix/reduced-motion; all grading flows were verified with mocked intercepted responses only (no real submissions). Demo XP/attempts unchanged. Backend double-award defects remain open and documented — the frontend single-flight guard and honest XP display do not fix them.

---

## 1. Summary

Redesigned Story Continuation as a DA Reading Grimoires experience (hero with real position/theme/level, narration panel, task panel, suggested words, speak + type zones, scorecard result), removed the fabricated fallback story, added loading/error/empty states with retry, mount-currency race protection, grading single-flight across speech and text input, honest XP rendering from server fields, shared `SpeechOutput` narration with cancel-on-switch, and live announcements.

## 2. Exact modified files and boundaries

| File | Before | After |
|---|---|---|
| `frontend/js/views-student.js` | 328,799 B, `E65471F31C4F5CCCA4980308C8C2C760E30963B9E561B48E25D2B83027CDB953` | 335,705 B, `8348EF79DBF42E0366EDD03463429FE268E0D9AF33BCA4E63030C202C3EEEA6C` |
| `frontend/css/dragon-stitch.css` | 184,053 B, `018F9BD597E9E3B30BEF14AEB382B6D09401B45EF959E854000CB0B2283DF6CD` | 190,096 B, `F8D64B63EDBD85C1F8C9331D044D1AA53CB832428B762EFB51CAD4622D7676CD` |

Backups: `docs/stitch/dragon-academy/verification/phase-13/views-student.js.20261225-144150.bak`, `dragon-stitch.css.20261225-144150.bak`.
**Boundary proof (scripted vs backup):** content before the STORY CONTINUATION marker (incl. Phase 6 Listening) byte-identical; content from DEBATE marker onward byte-identical; story block 8,864 → 15,639 chars. CSS backup is an exact prefix of the new file (append-only `Phase 13 — Story / Reading Grimoires` block).

## 3. Visual changes

`.da-story` wrapper on the existing renderer root; cobalt hero with real position/theme/level stats; narration and task panels; suggested-word pills; speak row + typed-answer panel; scorecard result styling; skeleton/error/empty states. Light/dark DA tokens, Sora/Manrope/Red Hat Mono, responsive ≤720/≤420px, reduced-motion block. No invented titles/narratives/metrics — fallback story removed entirely (see §5).

## 4. Preserved functionality

Route/renderer, prompt ordering from API (level-sorted, unattempted-first server-side), prev/next sequential browsing bounds, opening narration display, suggested words, SpeechInput interim transcription, result scorecard fields (creativity/coherence/vocabulary/grammarFlow/overall + feedback), payload `{promptId, transcript}` unchanged for both speech and text, tier behavior server-side.

## 5. Loading/error/retry + fabricated-content removal

- Loading skeleton renders before the fetch (`role=status`).
- Load failure → distinct error card (`role=alert`) with **Try again** re-invoking the renderer; never rendered as empty.
- Successful empty array → genuine empty state.
- **Fabricated fallback deleted:** no hardcoded story is ever substituted; grading requires a server prompt (`!prompt._id` guard — `promptId: undefined` can no longer be sent). Verified: mocked `[]` → empty state with no fabricated text; mocked 500 → error state, retry → real catalogue.

## 6. Lifecycle, single-flight, narration

- **Race guard:** per-entry token on the shared mount + `.da-story` presence check; stale load/grade callbacks return without rendering (verified: 3s-delayed prompts + navigate to Listening → destination unchanged).
- **Single-flight:** `_grading` latch checked before any request, mic + text-submit disabled during grading, restored in `finally` (failure keeps retry possible; success keeps controls usable for a new attempt). Shared across speech `onEnd` and text submit; duplicate activations ignored.
- **Narration:** shared `SpeechOutput.speak(text,{rate:0.95,onEnd})` with Listen/Stop toggle (`aria-pressed`); cancelled on prompt switch (render start), mic start, and implicitly on nav-away (mount replaced). Raw `speechSynthesis` retained only as fallback when `SpeechOutput` unsupported. Fixture-verified toggle state in headless Chromium (acoustic output not verified).
- **Text fallback:** labeled textarea + submit; empty text blocked client-side with focus to the textarea; same `{promptId, transcript}` payload (no contract change) and same grading/result path; clearly labeled as typed, not speech.

## 7. Honest XP display

Removed hardcoded `+20 XP`/`addStudentXP(20)`. Now: `xpDirect = res.xpEarned`, `xpProgression = res.progression?.xpAwarded`, total displayed as `+<total> XP earned` with a breakdown line when both components are non-zero (`Story XP +X · First-completion bonus +Y`); zero/omitted → `No XP awarded for this attempt` and **no** `addStudentXP` call. `addStudentXP(total)` only mirrors the server-awarded total into local topbar state (helper inspected: increments `S.user.xp` + renders; the DB award already happened server-side — no frontend invention). Mocked fixtures verified: 31+31 → `+62 XP earned` with breakdown; 0+0 → no fake award. (Two harness assertions initially failed on CSS-uppercase `innerText` casing — “+62 XP EARNED” / “OVERALL SCORE” — the rendered values themselves were correct; recorded in browser-results.json.)

## 8. Accessibility improvements

Mic button labeled (`aria-label` + `aria-pressed` synced), narration toggle labeled/`aria-pressed`, prev/next labeled, typed-answer labeled textarea + described submit, polite live region for loading/grading/results/errors, correct disabled states, focus moves to the result card after grading and back to the relevant control on failure, visible `:focus-visible` rings, heading hierarchy (h1 hero → h2 story title), narrative text `overflow-wrap:anywhere` for narrow screens.

## 9. Test results and counts

| Check | Result |
|---|---|
| `node --check frontend/js/views-student.js` | PASS |
| `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css` | PASS |
| `npx vitest run tests/story.test.js tests/gate3bModuleGates.test.js` | PASS (2 files, 19 tests) |
| Full backend suite | Not rerun (no backend changes) |

## 10. Browser verification

Playwright Chromium, local app (backend was restarted once during the phase after an environment restart; health 200 before verification). Evidence: `screenshots/browser-results.json`.
- **Real:** `.da-story` renders; position `1 of 2629 Stories`; prev/next advances position (verified `1 of 2629 → 2 of 2629` in a follow-up check — first two catalogue prompts have `title: null`, so both render the generic “Untitled Story” heading and the initial title-change assertion could not distinguish them; navigation itself confirmed working). Matrix 1440/768/390 × light/dark no overflow; reduced-motion matched; keyboard focus sample visible (textarea, solid outline); 0 page errors.
- **Mocked (intercepted):** fixture prompts render; empty text blocked (0 grading requests); triple-click+Enter → exactly 1 grading request (failure), controls restored with truthful status; retry → success (2nd request), scorecard + honest XP 62 (31+31) displayed, focus on result card; zero-XP fixture → “No XP awarded”, no fake +20; empty fixture → genuine empty (no fabricated story); error fixture → error+retry → real catalogue; delayed-load race → Listening unchanged; narration toggle pressed state flips Listen↔Stop (fixture, headless state only — no acoustic claim).
- No real prompt grading POSTs were made (all intercepted); microphone was not exercised acoustically (speech path heading into the same guarded `gradeStory` was code-verified and text path browser-verified).

## 11. XP/progress integrity

Read-only DB checks (demo): before `xp=2517, storyAttempts=0`; after — **identical**. No real submissions, attempts, or XP changes.

## 12. Backend defects remaining (out of scope, documented)

1. **Double award on first attempt per prompt:** direct `awardXP(xpEarned)` + progression-engine first-time award of the same amount (route `story.js` POST /attempts).
2. **Repeat farming:** every POST creates an attempt and pays direct XP (16–35) again; no atomic claim (contrast Weak Words/Discover-quiz patterns).
3. **Length-dominated heuristic scoring** (`llmService.scoreStory`): scores scale mainly with transcript length/unique words; optional local-Llama override varies.
4. **Catalogue skew:** 2,488 of 2,629 active prompts are Advanced; Beginner tier has exactly 1 prompt. Two catalogue prompts also have empty titles (rendered generically).
5. Frontend single-flight guard mitigates accidental UI duplicates only — **not** a backend idempotency fix (explicitly not claimed).

## 13. Phase 1–12 integrity

Unchanged spot-verified: `discover/discover.js 30B0CBD0…` (Phase 12A), `speech.js B301855D…`, `api.js E4FA0947…`, `app.js 3A6E5B0F…`, `routes/story.js A8A21A2F…`, `index.html C654900B…`, plus Phase 1–11 files from the preflight table (all match). Listening/Debate neighbours byte-identical (§2 proof). No backend/API/HTML/shared-speech/asset/dependency changes. No commit.

Rollback: restore both `*.20261225-144150.bak` backups; `node --check` + targeted vitest; confirm hashes.

## 14. Final Git status

```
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
(Pre-existing Phase 1–13 set; `views-student.js` already modified by earlier phases.)

**PHASE 13 CONDITIONALLY VERIFIED**
