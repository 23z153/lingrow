# Phase 11 — Lessons (Curriculum Scrolls) Redesign
## Implementation + Verification Report

## Final status
**PHASE 11 CONDITIONALLY VERIFIED**

Implementation is complete within the approved 2-file scope. Real read-only browser verification passed for the catalogue (6 lessons / 16 sections), completed/disabled states, error+retry, empty/locked fixtures, load race, responsive matrix, keyboard and reduced motion. All completion POSTs were **mocked** (no real completions, per instructions), with per-section single-flight and independent-section behavior proven. Demo XP/progress unchanged. The backend double-award/repeat-XP defects remain open and documented — the frontend guard does not fix them.

---

## 1. Summary

Redesigned Lessons as Curriculum Scrolls (DA hero with real totals, level pills, progress rails, section rows with done/current/locked states) and fixed the frontend defects from preflight: loading/error states distinguished from empty, mount-currency race guard, per-section single-flight completion, completed/locked rendering honoring API flags, in-place refresh preserving scroll/focus (no full `setView` reload), live announcements and labeled controls.

## 2. Exact modified files and boundaries

| File | Before | After |
|---|---|---|
| `frontend/js/views-student.js` | 323,246 B, `E33D03031DE7B8D084E721713123EE12B66C0AFDB02136E60DB22F41D5F2FA0F` | 328,799 B, `E65471F31C4F5CCCA4980308C8C2C760E30963B9E561B48E25D2B83027CDB953` |
| `frontend/css/dragon-stitch.css` | 174,857 B, `EE51D08789C1090F053D7ADD07C2DD09441F23F8BF1CF47F2AB3CC6A6E576FC7` | 180,469 B, `70E76EEA5C327581F0FB44D0A2CE8BEC6C1750497E4D3FB21567BFA848E99D83` |

Backups: `docs/stitch/dragon-academy/verification/phase-11/views-student.js.20261225-125129.bak`, `dragon-stitch.css.20261225-125129.bak`.
**Boundary proof (scripted vs backup):** content before the LESSONS marker (Tutor block etc.) byte-identical; content from PROGRESS marker onward (Progress/Grammar etc.) byte-identical; lessons block 2,143 → 7,582 chars. CSS backup is an exact prefix of the new file (append-only, +5,504 chars).

## 3. Visual changes

- `.da-lessons` scope: cobalt-gradient hero ("Curriculum Scrolls") with real totals (lessons/completed computed from payload), lesson cards with level pills + Completed/Locked pills, DA progress rails (`role=progressbar` with aria values), section rows (done dimmed/green heading), locked note cards, skeleton shimmer.
- Light/dark token sets, Sora/Instrument Sans headings, Manrope controls, Red Hat Mono percentages; responsive ≤720/≤420px; reduced-motion block. No invented lessons/metrics (values come from `GET /lessons` payload).

## 4. Preserved learner functionality

Route/renderer registration, all 6 lessons / 16 sections and content order, level pills, `progressPct` from API, empty-state copy, complete payload (`POST /lessons/:id/sections/:idx/complete` via unchanged `Api.completeLessonSection`), response handling (`res.progress.completedSections/completed`), tier behavior (server `isLocked` honored in UI; backend authz unchanged). No fake content.

## 5. Loading/error/retry improvements

- Loading skeleton renders immediately (before await).
- API failure → truthful error card (`role=alert`) with **Try again** (re-invokes renderer); failure is **not** shown as empty.
- Genuine empty catalogue (successful `[]`) keeps the original empty-state copy.
- Verified: mocked 500 → error+retry, retry against real API loads 6 lessons; mocked `[]` → empty state.

## 6. Lifecycle and single-flight fixes

- **Race guard:** per-entry token stored on mount + `.da-lessons` presence check (`_isCurrent`); stale load success/error and stale complete callbacks cannot render into a newer route. Verified with 3s-delayed GET + navigate to Listening (destination unchanged).
- **Single-flight:** per-section in-flight `Set` (`lessonId:idx`); guard checked before the API call, that section's button disabled during flight, restored on failure. Different sections keep independent state (verified: two sections in different lessons clicked together → 1 request each). Frontend guard only — backend duplicate-award defect remains (§11).
- **In-place refresh:** success merges `res.progress.completedSections` into local state, re-renders without `setView`, restores `window.scrollY`, moves focus to the next pending section button in the same lesson (or the lesson title if none), polite announcement. Verified mocked.
- **Completed/locked:** `completed` lessons render all sections done+disabled; session-completed sections (from POST responses) become done+disabled immediately; partial-progress per-section identity is not exposed by `GET /lessons` (only `progressPct`), so initial-load per-section done inference is limited to fully-completed lessons — documented in §11. Locked lessons (`isLocked`) render a lock note **without** section content text and no complete buttons (fixture-verified: secret content absent).

## 7. Accessibility improvements

- Completion buttons: `aria-label` (`Mark <heading> complete` / `<heading> completed`), disabled states for done/locked, visible `:focus-visible` rings.
- Polite live region (`#da-lessons-live`) for section/lesson completion and failures; progress bars expose `role=progressbar` + `aria-valuenow/label`.
- Lesson titles are focus targets (`tabindex=-1`) for post-completion focus landing; error state uses `role=alert`; loading uses `role=status`.

## 8. Test results and counts

| Check | Result |
|---|---|
| `node --check frontend/js/views-student.js` | PASS |
| `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css` | PASS |
| `npx vitest run tests/phase11Integration.test.js tests/gate3bModuleGates.test.js` | PASS (2 files, 27 tests) |
| Full backend suite | Not rerun (no backend changes) |

## 9. Browser verification and screenshots

Playwright Chromium, local app (credentials never printed). Evidence: `screenshots/browser-results.json` + PNGs.
- **Real:** 6 cards, 16 sections; demo's 10 completed sections render disabled; hero stats real (`6 lessons`); matrix 1440/768/390 × light/dark no overflow; keyboard focus sample visible (complete button with aria-label text); reduced-motion media matched; 0 page errors.
- **Mocked (intercepted POSTs):** triple-click on one section → exactly 1 request (failure path), control restored; retry → success, section done+disabled, focus moves to next pending (`focused=1`); two independent sections → 1 request each; fixture locked lesson (content hidden, distinct), fixture done lesson disabled, fixture empty state; mocked 500 → error+retry → real catalogue; delayed-load race → Listening unchanged.
- Screenshots: `library-{1440,768,390}-{light,dark}.png`, `library-1440-light-real.png`, `complete-failure/success-1440-light-mocked.png`, `locked-fixture-1440-light-mocked.png`, `empty-1440-light-mocked.png`, `error-1440-light-mocked.png`, `race-load-after-navaway.png`, `library-1440-reduced-motion.png`.
- Mocked tests prove renderer behavior only — **not** backend persistence/XP (intentionally unexercised).

## 10. XP/progress integrity

Read-only DB checks (demo): before `xp=2517, records=3, completedLessons=3, sectionsDone=10`; after — **identical**. **No real completion POST occurred** (all completes intercepted; a crashed first harness run also made no real completes — DB equality confirmed).

## 11. Backend defects that remain (out of scope, not fixed)

1. **Double award on first completion:** `lessons.js:51-62` — direct `awardXP(+20)` plus `recordActivityCompletion` first-time +20 (≈+40 total).
2. **Repeat farming:** every repeat complete POST on an already-completed lesson pays +20 direct again (no newly-completed guard). Frontend now disables completed sections, but API replay still pays.
3. **No section-index validation:** arbitrary indexes count toward completion length.
4. **Locked content in payload:** `GET /lessons` returns full sections for locked lessons (UI now hides them, payload still exposes them).
5. **Missing mount gate:** `/api/lessons` has no `requireModuleAccess('lessons')`; lessons absent from tier modules map.
6. **API gap (newly noted):** `GET /lessons` does not return `completedSections`, limiting initial-load per-section done rendering for partially completed lessons.

## 12. Phase 1–10 integrity

Unchanged spot-verified: `weakwords.css A686A4EA…`, `views-idioms.js 3F66F17C…`, `views-weakwords.js 787261A1…`, `views-reading.js F3C4CA48…`, `index.html C654900B…`, `map-home.js F1294677…`, `views-dragon-academy.js F888BE2C…`, `views-simulator.js 5F077147…`, `views-world-stage.js 735CF05C…`, `app.js 3A6E5B0F…`, `api.js E4FA0947…`, `routes/lessons.js 44322128…`, `Lesson.js 14D5B155…`, `LessonProgress.js 6060E80F…`. No backend/API/HTML/shared-speech/asset/dependency changes. No commit.

Rollback: restore both `*.20261225-125129.bak` backups; `node --check` + targeted vitest; confirm hashes.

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
(Pre-existing Phase 1–11 set; `views-student.js` already modified by earlier phases.)

**PHASE 11 CONDITIONALLY VERIFIED**
