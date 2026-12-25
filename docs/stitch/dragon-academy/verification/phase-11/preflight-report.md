# Phase 11 — Lessons (Curriculum Scrolls): Read-Only Preflight

## Status
**READ-ONLY PREFLIGHT — NO IMPLEMENTATION. No source/CSS/HTML/asset/config/dependency/backend/DB/test changes. No learner submissions. No XP/progress changes.**

Baseline record created at preflight start: `docs/stitch/dragon-academy/verification/phase-11/baseline-20261225-124135.txt` (branch/HEAD snapshot; no source files touched).

---

## 1. Repository integrity

- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`
- **`git status --short`:**
  - ` M frontend/index.html`
  - ` M frontend/js/map-home.js`
  - ` M frontend/js/views-dragon-academy.js`
  - ` M frontend/js/views-idioms.js`
  - ` M frontend/js/views-reading.js`
  - ` M frontend/js/views-simulator.js`
  - ` M frontend/js/views-student.js`
  - ` M frontend/js/views-weakwords.js`
  - ` M frontend/js/views-world-stage.js`
  - `?? docs/stitch/`
  - `?? frontend/css/dragon-stitch.css`
  - `?? frontend/img/stitch/`
  - `?? opencode.jsonc`

All Phase 1–10 uncommitted work/evidence preserved.

### Protected hashes (verified at preflight start)

| File | Bytes | SHA-256 |
|---|---:|---|
| `frontend/js/views-student.js` | 323,246 | `E33D03031DE7B8D084E721713123EE12B66C0AFDB02136E60DB22F41D5F2FA0F` |
| `frontend/js/views-weakwords.js` | 44,403 | `787261A1C4BE5E6FD2B4A77A323A35FAEC445E949C7A3B1CAE3B09859D3CA640` |
| `frontend/js/views-idioms.js` | 60,285 | `3F66F17C098AC681FAC13EA75E1F9435B5AF539DFC3517EFA9F403E8AAE60619` |
| `frontend/css/dragon-stitch.css` | 174,857 | `EE51D08789C1090F053D7ADD07C2DD09441F23F8BF1CF47F2AB3CC6A6E576FC7` |
| `frontend/js/views-reading.js` | 42,365 | `F3C4CA481B0D176056A7611A727042456F5D679B0F9987685D8DEC6037A885A4` |
| `frontend/index.html` | 7,589 | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `frontend/js/map-home.js` | 59,153 | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` |
| `frontend/js/views-dragon-academy.js` | 172,135 | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` |
| `frontend/js/views-simulator.js` | 58,510 | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` |
| `frontend/js/views-world-stage.js` | 57,711 | `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` |
| `frontend/js/app.js` | 72,443 | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` |
| `frontend/js/api.js` | 33,461 | `E4FA09471593CB9DEC63AC1D5B14E25DAB0929C8BD88EF14892FF01956C1E0C8` |

Evidence dirs `phase-1…10` exist and were not modified. Phase statuses preserved (1–4 verified; 5/6/7/8/9/10 conditionally verified with documented limitations).

---

## 2. Actual next-module identification

**Candidate confirmed correct: Lessons.** Build-region order in both registries — `shell.js:19` and `map-home.js:34`: `['grammar', 'vocabulary', 'idioms', 'weakwords', 'lessons']`. Completed: Grammar (Ph3), Vocabulary (Ph8), Idioms (Ph9), Weak Words (Ph10) → **Lessons is next** (last Build-region module).

- **Route:** `lessons`; **display:** "Curriculum Scrolls" (`app.js:516`), title "Curriculum Scrolls & Lessons" (`app.js:559`), shell "Lessons — Structured lessons from your syllabus" (`shell.js:80`), map progress module key `lessons` (`views-dragon-academy.js:1582,1677-1690,2415`).
- **Renderer:** `VIEW_RENDERERS['lessons']` in the **shared** `frontend/js/views-student.js:4733-4774` (block header `:4732`, next block PROGRESS at `:4776`). Neighbouring protected blocks: Tutor (ends `:4729`), Progress & Leaderboard (`:4776+`), Grammar (`:4942+`), and all Phase 3/6/8 blocks in the same file.
- **Tier gates (inconsistent layering):** nav entry has no `minLevel` (`app.js:516`) and `lessons` is absent from the level-config modules map (`app.js:372ff`) → effectively Beginner-visible; backend mount (`app.js:163`) uses only `requireAuth + requireOnboarded` (**no `requireModuleAccess('lessons')`**, unlike sibling modules); per-lesson level gate exists only on the complete POST (`canUserAccessLevel`, 403 `LEVEL_LOCKED`). Demo (Advanced) can access all current lessons.
- **Implementation status:** implemented but minimal (43-line renderer; no dedicated CSS file; generic `card`/`pill`/`progress-track` classes).

---

## 3. Renderer architecture and boundaries

- Single async renderer (`views-student.js:4733-4774`): `const lessons = await Api.lessons()` (**no loading UI** — previous view remains until resolve; no try/catch → failure propagates to shell/global handling with no local retry), then `mount.innerHTML = <div id="lesson-list">` (set twice: empty container first at `:4735`, replaced again by empty-state at `:4737` when no lessons), per-lesson card with level pill, title, `%` progress bar (`progressPct` from API), section rows (heading + content text + icon-only check button `data-complete`, `:4757-4771`).
- Complete action (`:4766-4769`): `await Api.completeLessonSection(l._id, idx)` → toast → `setView('lessons')` **full reload**; errors → `apiError(err)` toast. No disabled/in-flight state, no `aria-label` on icon-only button, completed sections are **not** visually distinguished or disabled (button stays active), locked lessons (`isLocked`) are rendered identically with full section content visible.
- Uses app-wide helpers `el()`, `esc()`, `levelColor()`, `ICONS.check`, global `$('#lesson-list')` lookup. No speech/TTS, no timers, no local state beyond DOM.
- **Editable boundary (proposed):** lines `4732–4774` exactly (from `/* LESSONS */` header to the closing `};` before PROGRESS header). Everything before `:4732` and from `:4776` must remain byte-identical (provable vs backup, as in Phase 8).

---

## 4. API/backend/database architecture

### Client (`frontend/js/api.js:292-294`)
- `lessons()` GET `/lessons` (uncached)
- `completeLessonSection(lessonId, index)` POST `/lessons/:id/sections/:index/complete`

### Backend (`backend/src/routes/lessons.js`, 67 lines; mount `app.js:163`)
- `GET /` (`:8-27`): returns **all** lessons (sorted by createdAt) merged with user progress: `progressPct`, `completed`, `isLocked` (per-lesson `canUserAccessLevel`). **Locked lessons' full section content is included in the payload.**
- `POST /:id/sections/:index/complete` (`:29-65`): 404 unknown lesson; student level gate 403 `LEVEL_LOCKED`; find-or-create `LessonProgress`; `idx=Number(index)` with **no range validation** — any integer (e.g. 99, −1) is pushed into `completedSections` if absent; `completed = completedSections.length >= sections.length`; save; **if completed: `awardXP(user,20)` + `recordActivityCompletion({activityType:'lesson', category:'curriculum', xp:20})`** (errors swallowed → null).

### Models
- `Lesson`: `title`, `level` (Beginner/Intermediate/Advanced enum), `sections[{heading, content}]`, timestamps. No active/status field.
- `LessonProgress`: user+lesson unique index; `completedSections:[Number]`; `completed:Boolean`.

---

## 5. Real learner data

Read-only DB counts (no writes by this preflight):
- Lessons total: **6** (Beginner 3, Intermediate 2, Advanced 1); sections per lesson: 4, 3, 3, 2, 2, 2 (**16 sections**).
- Demo: `LessonProgress=3` records, **3 lessons completed, 10 sections done**, XP **2517**, level Advanced.
- No write-on-read in lessons endpoints (GET is pure), so read-only browser verification is safe. Empty catalogue behaviour already handled by renderer empty-state (real catalogue is non-empty here).

---

## 6. Mutation and XP audit

| Endpoint | Payload | DB writes | XP | Duplicate/retry behavior |
|---|---|---|---|---|
| `GET /lessons` | — | none | 0 | Safe read (returns locked content too — see §8) |
| `POST /lessons/:id/sections/:idx/complete` (non-final section) | path params only | `LessonProgress` upsert, `completedSections` push-if-absent | **0** (award block only when `completed` true) | Repeat same section: no-op push-guard, still 0 XP; but bogus indexes count toward length |
| `POST .../complete` (**first time** reaching completed) | — | progress save | **+20 direct `awardXP` AND +20 `recordActivityCompletion` first-time = +40 observed-equivalent** | **Double award** (same pattern as Phase 6 Listening; progression engine awards again on first-time `lesson:<id>` key) |
| `POST .../complete` (**any repeat** on already-completed lesson) | — | progress save (no change) | **+20 direct every call** (progression returns xpAwarded 0 after first) | **Unbounded XP farming:** each repeat POST pays +20; frontend currently allows by leaving buttons active. Backend must be fixed in a backend phase — **do not demonstrate with real calls** (would mutate demo XP). |

No other mutations (no badges/history/daily hooks in this route besides progression engine's ChallengeProgress upsert on first completion).

---

## 7. Stitch reference availability

- Project `LinGrow AI: Dragon Academy` (`projects/17402599972656584044`); 8 exports only. **No dedicated Lessons/Curriculum Scrolls screen**, and Lessons has no Academy Map realm node (Build-region module metadata only: `shell.js:80`, map progress `:1677-1690`).
- No lessons-specific local artwork in `frontend/img/stitch/`.
- **Synthesis basis:** Vocabulary Forest card/stepper patterns (Phase 8), Grammar lesson patterns (Phase 3), existing `.da-*` hero/card/progress patterns (Phases 6–10). Real values only: level pill, `progressPct`, completed/locked flags from API — no invented percentages or counts.

---

## 8. Confirmed defects

1. **Backend double-award + repeat farming (high, backend):** `lessons.js:51-62` awards +20 directly whenever `completed` is true — including every repeat POST — plus +20 first-time via `recordActivityCompletion`. First final completion ≈ +40; each repeat +20. (Same family as Phase 6 Listening; frontend redesign must not "fix" by claiming idempotency — document, guard UI, mocked tests only.)
2. **No section-index validation (high, backend):** arbitrary indexes count toward completion length (`:45-47`); a lesson can be "completed" with bogus indexes.
3. **Locked-lesson exposure (medium):** GET returns full content for locked lessons; renderer ignores `isLocked`, shows content and active complete buttons that 403 on click. Frontend can honor `isLocked` (disable + label) without backend change; content secrecy itself is backend-side.
4. **No mount/module gate (medium):** mount lacks `requireModuleAccess('lessons')` and lessons is absent from the modules tier map — inconsistent with sibling modules (Beginner-effective access regardless).
5. **Frontend load race + no loading/error states (medium):** no skeleton/try-catch; late `Api.lessons()` resolution writes `mount.innerHTML` unconditionally (shared `#view-inner` mount overwritten after nav-away); global `$('#lesson-list')` lookup assumes currency.
6. **Complete-button UX/a11y (medium):** icon-only button without `aria-label`; completed sections indistinguishable and still clickable (enables repeat-POST farming path in UI); no in-flight disable (double-click → duplicate POSTs; final-section double-click can trigger the §8.1 awards twice); success does full `setView('lessons')` reload (focus/scroll lost, extra GET).
7. **Double `mount.innerHTML` set (low):** `:4735` then `:4737` on empty — harmless but sloppy; no empty-vs-error distinction (failure ≠ empty).

## 9. Suspected risks

- Concurrent double-click on final section: both POSTs may read pre-completion progress and both enter the award block (amplifies §8.1) — **suspected, not tested** (testing requires real mutations).
- `progressPct` can exceed 100% if bogus indexes inflated `completedSections` (frontend renders raw `%` width) — follows from §8.2.
- No dedicated CSS: lesson cards inherit generic styles; 390px layout (120px progress column + rows) needs browser verification.
- Historical test file name collision: `backend/tests/phase11Integration.test.js` (old numbering) contains a lessons empty-state GET regression (`:133-136`) — relevant existing test, unrelated to current Phase 11.

---

## 10. Proposed design direction

"Curriculum Scrolls" DA library: hero with real totals (lessons available/completed from payload), lesson cards grouped by level with DA progress rails, section rows with distinct done/current/locked states, completion check buttons with labels, assessment-free reading comfort (content typography), skeleton/empty/error states with retry. Consistent with Vocabulary Forest/Grammar patterns; no fake metrics.

---

## 11. Exact implementation scope (proposed, pending approval)

1. **`frontend/js/views-student.js` — Lessons block only (`4732–4774`)**
   - Wrap in `.da-lessons`; loading skeleton + error state with Try again (re-call renderer); generation/mount-currency guard for the initial load (and for the post-complete refresh render).
   - Honor API flags in UI: `isLocked` → locked card state (disabled buttons + lock label; content rendering decision: keep payload rendering but clearly locked/disabled — full content hiding is a backend smell, note it); completed sections → done state, button disabled with "Completed" label.
   - Single-flight per section button (disable all complete buttons during a POST, restore on error); **replace full `setView('lessons')` reload with in-place re-render** from a fresh `Api.lessons()` (or response merge) preserving scroll and restoring focus to the equivalent control/next pending section.
   - `aria-label`s on check buttons (`Mark <heading> complete`), polite live announcements for complete/error, progressbar semantics already present via classes — add proper `role=progressbar` aria values.
   - Preserve: endpoint/payloads, XP-gating semantics (no client XP math), empty state copy meaning, `progressPct` display from API.
2. **`frontend/css/dragon-stitch.css`** — append `.da-lessons*` block (hero, cards, section rows, states, focus-visible, responsive, reduced-motion).

**Untouchable:** all of `views-student.js` outside `4732–4774` (Tutor/Progress/Grammar/Vocab/Listening blocks byte-identical — prove vs backup), `backend/**`, `api.js`, `app.js`/`shell.js`/`map-home.js`/`index.html`, speech files, tests/deps. No `lessons.css` exists to touch (that is fine — do not create one).

**Cannot fix in frontend scope:** backend double-award/repeat farming (§8.1), index validation (§8.2), locked-content payload exposure (§8.3, beyond UI disabling), missing mount gate (§8.4).

---

## 12. Verification plan

- Static: `node --check frontend/js/views-student.js`; `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css`; byte-identical prefix/suffix proof vs backup (outside `4732–4774`).
- Automated: `phase11Integration.test.js` (lessons regression), `gate3bModuleGates.test.js` (lessons entries); full suite if practical (no backend changes).
- Real read-only browser: library render (6 lessons, demo 3 completed/10 sections), locked-state rendering for a Beginner-view check is **not** possible with Advanced demo (all unlocked) — verify locked UI via mocked payload, labeled. Matrix 1440/768/390 × light/dark, keyboard focus, reduced motion.
- Mocked (intercepted): complete success (in-place update, focus restore, no full reload), complete failure (truthful error, controls restored, retryable), double-click → 1 request, delayed-load nav-away race, empty/error states. **No real complete POSTs** (a real final-section complete on an uncompleted demo lesson would trigger the backend double-award; a non-final complete still writes progress).
- Before/after demo XP (2517) + LessonProgress counts must remain identical.

---

## 13. Protected files and rollback strategy

- Backups before edits: `views-student.js` + `dragon-stitch.css` → `..verification/phase-11/` timestamped (whole-file for views-student.js because shared).
- Rollback: restore both backups; `node --check` + targeted tests; confirm Phase 1–10 hashes (§1) unchanged.
- Protected: backend lessons route/models, all other `views-student.js` blocks, Phase 1–10 evidence. No commits.

---

## 14. Explicit approval checklist

- [ ] Confirm next module is **Lessons** (`lessons` / Curriculum Scrolls), renderer block `views-student.js:4732-4774`.
- [ ] Approve scope: lessons block only + append-only `.da-lessons*` CSS; byte-identical proof for the rest of `views-student.js`.
- [ ] Approve frontend fixes: loading/error/retry, load generation guard, locked/completed UI states, per-section single-flight, in-place refresh with focus restore, live announcements.
- [ ] Acknowledge backend defects stay out of scope and documented: double-award/repeat farming on completed lessons, missing index validation, locked-content payload, missing mount gate.
- [ ] Approve verification stance: **zero real complete POSTs** (mocked only) since real final-section completion triggers the backend double-award (+40 first time, +20/repeat); real GETs only.

**PHASE 11 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL**
