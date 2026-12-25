# Phase 7 — Reading Sanctuary (Scholar's Citadel) Redesign Preflight

## Status
**READ-ONLY PREFLIGHT — NO IMPLEMENTATION. No source/CSS/HTML/asset/config/dependency/backend/DB/test-state changes made.**

---

## 1. Executive summary

- The actual Reading module is the live `reading` route (`Scholar's Citadel`) rendered by `VIEW_RENDERERS['reading']` in `frontend/js/views-reading.js` (814 lines, IIFE, module-level `readingState`).
- Backend is a real, richer-than-listening flow: personalized feed (`/api/reading/feed`), passage start/abandon lifecycle, server-side grading/submission, word lookup + Vocabulary Forge, history/progress, flag/feedback, and teacher/admin generation/review endpoints (`backend/src/routes/reading.js`, `backend/src/services/readingService.js`, `recommendationService.js`).
- No dedicated Reading Sanctuary Stitch screen export exists. Academy Map desktop/mobile include a Reading Sanctuary realm node; the local `region_reading_sanctuary.jpg` asset is missing (external-only in map HTML). Design must be synthesized from existing Dragon Academy tokens/components.
- Key pre-existing risks: async nav-away race in feed/open/progress rendering (still present), no double-submit/idempotency guard on reading submit (frontend and backend), XP awarded on every submit (no completed-attempt guard), and reading.css/inline styles are legacy.
- Recommended smallest safe implementation scope: `frontend/js/views-reading.js` (Reading renderer only) + append-only `.da-reading*` block in `frontend/css/dragon-stitch.css`; keep `frontend/css/reading.css` untouched unless a blocking override is proven necessary during implementation approval.

**PHASE 7 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL.**

---

## 2. Repository integrity and working-tree protection

- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`
- **`git status --short`:**
  - ` M frontend/index.html`
  - ` M frontend/js/map-home.js`
  - ` M frontend/js/views-dragon-academy.js`
  - ` M frontend/js/views-simulator.js`
  - ` M frontend/js/views-student.js`
  - ` M frontend/js/views-world-stage.js`
  - `?? docs/stitch/`
  - `?? frontend/css/dragon-stitch.css`
  - `?? frontend/img/stitch/`
  - `?? opencode.jsonc`

All are pre-existing Phase 1–6 uncommitted work/evidence. No reset/clean/stash/checkout/restore/rebase/commit performed.

### Relevant current file hashes/sizes (read-only)

| File | Bytes | SHA-256 |
|---|---:|---|
| `frontend/js/views-reading.js` | 39,491 | `44E774F5E71B2AECE480857CB1BDFBA79CCB0E27BEE06A33CD25B62D7E9BEB2B` |
| `frontend/js/views-student.js` | 319,898 | `E9756210A23A5C39E5DE420794F0B8FD1A2836DA2F13D12881EDB6A604FF5D87` |
| `frontend/css/dragon-stitch.css` | 152,041 | `062A058A12A472FE7BE0D8C8765C90DDC697D1388616221C023C9BE96E769B98` |
| `frontend/css/reading.css` | 453 lines / existing file | (see repo; not hashed into Phase evidence before) |
| `frontend/index.html` | 7,589 | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `frontend/js/app.js` | 72,443 | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` |
| `frontend/js/shell.js` | 17,001 | `AECC4D22C4A7C21B60DE5FED594DDB661ECC72AFC2DB70DB6DA477BFD9812D52` |
| `frontend/js/api.js` | 33,461 | `E4FA09471593CB9DEC63AC1D5B14E25DAB0929C8BD88EF14892FF01956C1E0C8` |
| `frontend/js/views-dragon-academy.js` | 172,135 | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` |
| `backend/src/routes/reading.js` | 18,706 | `196FB3B785A18204261A5371E3B7942F8BEB2F7B90E19F4029CDF7C84A8C5296` |
| `backend/src/services/readingService.js` | 1,280 lines | (service file; see repo) |
| `backend/src/models/ReadingPassage.js` | 4,635 | `48F950D542574FB9AE22376A7F20B8A3D03D06A378AD5824782716FEBCF02210` |
| `backend/src/models/ReadingAttempt.js` | 2,526 | `EEAAE5FE40DB627D374AE22A5BA086674E00A39C8F1E958196571EB6AB71BA0B` |

### Phase 1–6 protection status
- Phase 1–4: implemented/verified (per prior evidence).
- Phase 5: conditionally verified; gap-closure outstanding items remain (voice-state matrix, processing responsive captures) — no Phase 5 evidence modified.
- Phase 6: conditionally verified; duplicate Listening XP award documented as backend defect (see `docs/stitch/dragon-academy/verification/phase-6/xp-discrepancy-audit.md`) — no Phase 6 evidence modified.
- Phase 1–5 protected source hashes for index/map-home/views-dragon-academy/views-simulator/views-world-stage/speech/mic-ui/world-stage.css remain unchanged. `views-student.js` and `dragon-stitch.css` now reflect Phase 6 state (hashes above).

---

## 3. Actual Reading module architecture

### Identity / naming
- Route/module id: `reading`
- App label: `Scholar's Citadel` (`frontend/js/app.js:507,554`)
- Shell: Listen region includes `reading` (`frontend/js/shell.js:27`), label "Reading" / "Passages matched to your interests" (`:82`), destination `:108`.
- Map: region `reading-sanctuary` / `Reading Sanctuary` destination `reading` (`frontend/js/views-dragon-academy.js:79-91`, `:1708-1729`, `:2416-2425`).
- Stitch map references: "Reading Sanctuary" node exists in `docs/stitch/dragon-academy/screens/academy-map-desktop.html:377-388,570-576` and mobile `:300-314` (approx). No dedicated Reading screen export.

### Entry / registration
- **Renderer:** `frontend/js/views-reading.js:811-813` registers `VIEW_RENDERERS['reading'] = async (mount) => { renderCurrentState(mount); }`.
- **Script load:** `frontend/index.html:107` (`js/views-reading.js?v=10.11`).
- **CSS load:** `frontend/index.html:18` (`css/reading.css?v=10.9`).
- **API client:** `frontend/js/api.js:594-642` (`readingFeed`, `readingPassage`, `readingStart`, `readingAbandon`, `readingSubmit`, `readingFlag`, `readingFeedback`, `readingHistory`, `readingProgress`, `readingWordLookup`, `readingAddWordToForge`, admin/analytics methods).
- **Backend mount:** `backend/src/app.js` mounts `/api/reading` (behind auth/onboarded/module access as per app pattern; confirmed route file exists and assumes `req.user`).

### Frontend structure (actual)
- `views-reading.js:1-814` IIFE.
- Constants/labels: `LETTERS`, `SKILL_NAMES` (`:9-17`).
- Module-level state singleton: `readingState` (`:19-39`) — tab, feed filters/mode, feedData, activePassage, attemptId, timer, fontSize, ttsRate, qIndex, answers, lookedUpWords, forgedWords, lastResult, feedbackThumb.
- Lifecycle/helpers: `closeWordModal` (`:41`), `stopTimer` (`:51`), `closeActivePassage` (`:60`, calls `Api.readingAbandon` fire-and-forget), `formatDuration` (`:77`).
- UI: `renderTabs`/`bindTabs` (`:84-109`), `renderFeed` (`:111-218`), `openPassage` (`:220-242`), `tokenizePassageToButtons` (`:244-257`), question panel (`:259-303`), `renderReader` (`:305-373`), `updateQuestionPanel` (`:375-380`), word modal (`:382-435`), event binding (`:437-564`), `renderResults` (`:566-703`), `renderProgress` (`:705-802`), `renderCurrentState` (`:804-809`).

### Existing CSS
- `frontend/css/reading.css` (453 lines): `.reading-shell`, hero/topbar/tabs/chips/feed-grid/cards/toolbar/paper/prose/question/word modal/stats/review styles; responsive rules around `:234,316`; focus-visible around `:291,304`; no `prefers-reduced-motion` rule found.
- No `.da-reading*` styles in `dragon-stitch.css`.

---

## 4. Complete frontend learning flow (actual)

### A. Entry
- User navigates to `#reading`; app/shell renders `VIEW_RENDERERS['reading']` into mount (`views-reading.js:811-813`).
- `renderCurrentState` selects feed/reader/results/progress based on `readingState` (`:804-809`). State persists across navigations (module singleton).

### B. Feed discovery
- `renderFeed` sets loading HTML (`:112`) then awaits `Api.readingFeed({limit:12, interest, mode, lastInterestKey})` (`:116-123`).
- On success stores `feedData`, renders controls/chips/feed cards with "Read Passage" CTA (`:138-213`).
- Handles empty feed (`:147-153`).
- Error shows red text only; no retry button (`:214-217`).
- **Race:** after await, no guard that user is still on reading view; sets `mount.innerHTML` directly (`:138`).

### C. Passage selection/open
- "Read Passage" calls `openPassage(mount, passageId)` (`:211-213`, `:220-242`).
- `openPassage` stops timer, then `Promise.all([Api.readingPassage(id), Api.readingStart(id)])` (`:223-226`).
- On success resets session state, stores activePassage/attemptId/startedAtMs, sets tab reader, renders reader (`:227-238`).
- On failure toasts error (`:240`).
- **Race:** no nav-away guard after await.

### D. Reader
- Renders toolbar (back, tier/CEFR, timer, font +/- , TTS listen with rate 0.8/1/1.2, report), passage paper with glossary-word buttons, question panel (`:313-358`).
- Timer updates every 1s; if timer element missing it calls `closeActivePassage()` (`:364-372`).
- Word tap: records lookedUpWords locally, calls `Api.readingWordLookup`, opens modal (`:486-497`). Modal supports Esc/backdrop/close/pronounce (`:382-435`).
- TTS: uses `SpeechOutput.speak(passage.body, {rate})` and toggles label (`:456-474`).
- Font size local only (`:443-452`).
- Flag: `window.prompt` then `Api.readingFlag` (`:475-484`).

### E. Questions / answer selection
- MCQ buttons per question, dot navigation, prev/next, submit on last question, "Submit All" when all answered (`:259-303`, `:500-564`).
- Partial submit asks `window.confirm` (`:527-531`).

### F. Submission / scoring
- Builds `answers` array from local `readingState.answers`, computes elapsed seconds, calls `Api.readingSubmit(p.id, {attemptId, answers, readingTimeSeconds, lookedUpWords})` (`:532-543`).
- On success: stops timer, updates `S.user.xp/streak` from response, stores `lastResult`, clears active passage state, renders results (`:544-557`).
- On error: toast only (`:558`).
- **No double-submit guard / in-flight lock / button disable.**

### G. Results
- Shows score, WPM, XP breakdown, streak, badges unlocked, per-skill breakdown, review with explanations, next-mode buttons, thumbs feedback (`:566-703`).
- "More Like This / Different Topic / Try Harder / Try Easier" sets feed mode/filter and reloads feed (`:695-702`).
- Thumbs feedback calls `Api.readingFeedback` and re-renders (`:682-694`).

### H. Progress/history
- `renderProgress` fetches `Api.readingProgress()` and `Api.readingHistory(20)` in parallel (`:710-711`), renders stats, by-question-type, by-interest, history table (`:714-796`).
- Error shows red text only; no retry (`:798-801`).
- **Race:** no nav-away guard after await.

### I. Abandon/navigation away
- Tab switch away from reader calls `closeActivePassage()` (`:102-104`), which stops timer/modal/TTS, clears active state, and fire-and-forget calls `Api.readingAbandon(passageId, attemptId)` (`:60-75`).
- Back to feed button also closes active passage (`:438-442`).
- No SPA route-leave hook was seen in renderer; if user navigates by shell route change without tab/button inside module, closeActivePassage depends on mount replacement/timer missing check (timer checks element existence and calls closeActivePassage). This is partial/racy.

---

## 5. API/backend/data contracts

### Routes (`backend/src/routes/reading.js`)
- `GET /feed` (`:48-78`) — auth/onboarded/module gate by app mount; returns feed + taxonomy.
- `GET /history` (`:81-89`).
- `GET /progress` (`:92-112`) — also returns adaptation/tier/CEFR/linGrowLevel/recentScores/userInterests/taxonomy.
- `GET /words/:word` (`:115-141`) — optional `passageId`, `attemptId`.
- `POST /words/:word/forge` (`:144-162`).
- `GET /passages/:id` (`:165-181`) — students only approved passages; returns sanitized student passage.
- `POST /passages/:id/start` (`:184-203`) — creates in-progress attempt.
- `POST /passages/:id/abandon` (`:206-223`).
- `POST /passages/:id/submit` (`:226-254`) — requires `answers[]`; grades server-side.
- `POST /passages/:id/flag` (`:257-277`).
- `POST /attempts/:attemptId/feedback` (`:280-303`).
- Teacher/admin: analytics/admin passages CRUD/generate (`:310-511`).

### Models
- `ReadingPassage` (`backend/src/models/ReadingPassage.js`): slug, title, body, interestKeys, subtopic, tier 1-5, CEFR, wordCount, readability, glossary, questions (4-6, 4 options, `correctIndex` required, types `main_idea|detail|inference|vocab_in_context|tf_ng|tone_purpose`), source/verified/needsReview/status, qualityStats, flags.
- `ReadingAttempt` (`backend/src/models/ReadingAttempt.js`): userId, passageId, status `in_progress|completed`, startedAt/finishedAt, readingTimeSeconds/wpm, tierAtAttempt, interestKeys, answers, score/correctCount/totalQuestions, perQuestionResult, lookedUpWords, feedbackThumb, xpAwarded.

### Service behavior (key)
- `startPassageAttempt` (`readingService.js:631-647`): deletes existing in-progress attempts for same user+passage, creates new in-progress attempt.
- `abandonPassageAttempt` (`:649-658`): deletes matching in-progress attempts.
- `submitPassageAttempt` (`:776-1000`): finds attempt by attemptId or latest in-progress; if missing creates new attempt object; grades answers server-side; computes WPM/score/XP (`base 20 + score bonus + speed bonus`); marks completed; saves attempt; updates passage qualityStats; awards XP via `awardXP`; updates streak manually; may award `curious_mind`/`deep_reader` badges; logs weak words/TutorMemory; returns detailed review including correct answers/explanations.
- `lookupWord` (`:660-713`): glossary/dictionary lookup, records lookedUp word on attempt, upserts reading weak word.
- `getStudentReadingProgress/History` (`:1048-`): aggregate completed attempts.

### Data integrity / idempotency observations
- **No submit idempotency/completed guard:** submit does not reject already-completed attempts. Re-submitting same attemptId can regrade/re-save and re-award XP / re-increment passage stats.
- **No frontend in-flight guard:** duplicate clicks can issue concurrent submits.
- **XP/progression side effects:** submit awards XP (`awardXP`) and may award badge bonus XP (`maybeAwardBadge`, which also awards XP internally per progressService). This is server-side and real.
- **Streak handling:** submit updates streak manually and also awardXP records learning activity which recalculates streaks — possible redundant logic (pre-existing).
- **Abandon is delete-many for in-progress:** safe for cleanup but means no abandoned history.

---

## 6. Stitch references and design direction

- Stitch project: `LinGrow AI: Dragon Academy` (`projects/17402599972656584044`).
- Exported screen set (8): dashboard/map/grammar/speaking-simulator desktop+mobile only. **No dedicated Reading Sanctuary screen export.**
- Academy Map contains Reading Sanctuary realm node (desktop `:377-388`, mobile `:300-314` approx) with title "Reading Sanctuary", subtitle "Scrolls & archives", CTA "Start Reading". Map HTML references external `region_reading_sanctuary.jpg`; local embedded copy is missing (known Phase 0 limitation). Do not invent/download remote replacement.
- Best visual references for synthesis: `academy-map-desktop/mobile` (realm language, cards, dark obsidian/cobalt styling), `student-dashboard-*` (premium cards/stats), `grammar-lesson-*` (lesson/question structure), existing Phase 6 Listening/Phase 5 World Stage DA patterns.

### Design direction (synthesis, no fake metrics)
- Reuse DA tokens/components (`dragon-stitch.css` variables, Sora/DM Sans/JetBrains Mono, cobalt/midnight/coral/amber, card/button/pill patterns).
- Reading Sanctuary feel: calm "archive/library/observatory" atmosphere with readable parchment-like reading surface on dark/light themes; no cartoon clutter.
- Keep real data only (actual feed items, scores, WPM, XP, history). No prototype percentages.

---

## 7. Functional and accessibility findings

| Severity | Finding | Evidence |
|---|---|---|
| High | Async nav-away race: `renderFeed`/`openPassage`/`renderProgress` await API then mutate `mount.innerHTML` without checking active view. | `views-reading.js:111-218`, `:220-242`, `:705-802` |
| High | No double-submit guard on quiz submit; duplicate requests possible. | `views-reading.js:526-564` |
| High | Backend submit has no completed/idempotency guard; same attempt can be regraded/rewarded and passage stats incremented again. | `readingService.js:776-915` (no status==completed early return) |
| Medium | `openPassage` has no loading state/disable while fetching. | `:220-242` |
| Medium | Feed/progress errors render plain red text with no retry action. | `:214-217`, `:798-801` |
| Medium | TTS/Listen button label uses garbled text (`dY"S Listen`, `�?1 Stop`) indicating encoding corruption in source strings. | `:326,463,465,470` |
| Medium | Some UI strings show encoding corruption (`Summoning...`, `Loading...`, ellipses, badge text). | `:112,706,628,706` |
| Medium | Timer cleanup on route-away relies on missing timer element check; no explicit shell lifecycle hook. | `:364-372` |
| Medium | `reading.css` has no `prefers-reduced-motion` handling. | `frontend/css/reading.css` (no match) |
| Low | Word modal focus trap not implemented (Esc/close exists). | `:382-435` |
| Low | Inline styles heavy; mixed legacy classes and card/btn system. | throughout renderer |
| Low | `closeActivePassage` sends abandon fire-and-forget; failures silently ignored. | `:72-75` |

### Responsive/theming
- `reading.css` contains responsive rules at 640px etc., but 390px-specific layout for toolbar/question panel/word modal needs browser verification.
- Uses CSS variables (`--color-*`) and should inherit theme; dark/light contrast needs real verification.

---

## 8. Existing bugs and risks

### Pre-existing (confirmed by source)
- Nav-away async render race (Phase 2 note) still present.
- Duplicate submit/XPs/data inflation risk on reading submit (frontend no guard; backend no idempotency/completed guard).
- Encoding-corrupted UI strings in reading renderer.
- No explicit retry UI for feed/progress errors.
- No reduced-motion CSS in reading.css.

### Redesign risks
- `views-reading.js` is a stateful module singleton; refactor can break tab state/resume.
- Must not change API payloads (`answers`, `readingTimeSeconds`, `lookedUpWords`, `attemptId`).
- Must preserve server-side scoring trust (do not compute score client-side).
- TTS/SpeechOutput integration is global; cleanup must remain safe.
- Word modal is appended to `document.body`; styling changes must not break positioning/z-index.
- Shared 453-line `reading.css` still loaded; da-reading overrides must be specific and avoid regressions.

---

## 9. Recommended exact implementation scope

### Recommended (smallest safe, pending approval)
1. **`frontend/js/views-reading.js`** (only file for JS changes)
   - Why: sole Reading renderer/flow.
   - Change sections: add `da-reading*` root/hooks and accessible states; add loading/error/empty/retry UI; add nav-away guard (e.g. active-view token/mount check) for async renders; add submit in-flight guard/disabled state; fix visible garbled UI strings; preserve all API calls/payloads/state semantics.
   - Must remain untouched: route key `reading`, API method names/payloads, scoring semantics, tab/state model (except safe guards), non-reading files.

2. **`frontend/css/dragon-stitch.css`** (append-only)
   - Why: DA visual system home.
   - Change: append only `/* PHASE 7 — READING SANCTUARY */` `.da-reading*` scoped block.
   - Must remain untouched: all Phase 1–6 blocks.

### Files that must remain untouched
- `backend/**` (including reading route/service/models) — especially no XP/idempotency fix in this phase unless scope explicitly expanded.
- `frontend/css/reading.css` (preferred untouched; if blocking, request approval).
- `frontend/index.html`, `frontend/js/app.js`, `frontend/js/shell.js`, `frontend/js/api.js`, `frontend/js/speech.js`, `frontend/js/mic-ui.js`, `frontend/js/views-dragon-academy.js`, `frontend/js/map-home.js`, `frontend/js/views-student.js`, `frontend/js/views-world-stage.js`, `frontend/js/views-simulator.js`.
- tests, deps, lockfiles.

### Not safely fixable in recommended scope
- Backend submit idempotency/duplicate XP/stat inflation (requires backend/service change + tests).
- Missing XP ledger / existing double-award patterns elsewhere.
- Missing local `region_reading_sanctuary.jpg` asset.
- Any cross-module shell lifecycle refactor.

---

## 10. Browser and automated verification plan

### Pre-implementation
- Capture before hashes/sizes/backups for `views-reading.js` and `dragon-stitch.css`.
- Record demo account reading attempt count/XP before any real submit.

### Static
- `node --check frontend/js/views-reading.js`
- `git diff --check -- frontend/js/views-reading.js frontend/css/dragon-stitch.css`

### Automated
- Search/run existing reading-related backend tests (if present).
- Run focused backend tests touching reading/progress/module gates.
- Full backend vitest suite if practical (no backend changes).

### Browser (real local app)
- Desktop 1440 / tablet 768 / mobile 390, light + dark.
- Feed load, empty/error states (controlled), open passage, word lookup modal, TTS play/stop, font size, question answer/select, partial submit confirm, full submit.
- Keyboard nav/focus-visible, reduced motion.
- Nav-away during feed/progress load to confirm no stale overwrite.
- Verify no console/page errors.

### Data/XP caution
- Real submit creates/updates ReadingAttempt and awards XP/badges/streak side effects. **Use minimum 1 real submit max only if explicitly approved; otherwise use mocked submit for UI verification and report no real submit performed.**
- Do not call mutating endpoints unnecessarily.

---

## 11. Backup and rollback plan

- Before edits: copy `views-reading.js` and `dragon-stitch.css` to `docs/stitch/dragon-academy/verification/phase-7/` with timestamp suffix.
- Rollback: restore backups over the two files only; remove Phase 7 appended CSS block if needed; rerun `node --check` and targeted tests.
- Do not touch unrelated uncommitted files.

---

## 12. Outstanding decisions requiring user approval

1. Approve Phase 7 scope as **`frontend/js/views-reading.js` + append-only `.da-reading*` in `frontend/css/dragon-stitch.css` only**.
2. Approve keeping `frontend/css/reading.css` untouched (override via scoped DA CSS) unless a blocking issue is found.
3. Approve frontend-only nav-away race guard and submit in-flight guard; **no backend idempotency/XP fix** in this phase (document as known risk).
4. Approve real verification strategy: prefer zero real submits; if one real submit is needed, approve expected XP/attempt side effect and before/after reporting.
5. Approve design synthesis (no dedicated Reading Stitch screen; missing `region_reading_sanctuary.jpg` local asset; no fake metrics).
6. Approve fixing visible garbled UI strings in the Reading renderer as part of redesign (text-only, no behavior change).

**PHASE 7 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL.**
