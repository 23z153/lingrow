# Phase 13 — Story Continuation (Reading Grimoires & Stories): Read-Only Preflight

## Status
**READ-ONLY PREFLIGHT — NO IMPLEMENTATION. No source/CSS/HTML/asset/config/dependency/backend/DB/test changes. No learner submissions. No XP/progress changes.**

Baseline record: `docs/stitch/dragon-academy/verification/phase-13/baseline-20261225-143256.txt` (created at preflight start).

---

## 1. Repository integrity and baseline

- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`
- **`git status --short`:**
  - ` M frontend/index.html`
  - ` M frontend/js/discover/discover.js`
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

All Phase 1–12A work preserved (incl. `frontend/js/discover/discover.js` = Phase 12A entry, hash `30B0CBD0…` verified below; all other Discover subsystem files unchanged).

### Protected hashes (verified at preflight start)

| File | Bytes | SHA-256 |
|---|---:|---|
| `frontend/js/views-student.js` | 328,799 | `E65471F31C4F5CCCA4980308C8C2C760E30963B9E561B48E25D2B83027CDB953` |
| `frontend/js/discover/discover.js` | 5,975 | `30B0CBD09C3D9B1064ACD3E729A908852E8B84D75E5D8190EF8074757A127473` |
| `frontend/css/dragon-stitch.css` | 184,053 | `018F9BD597E9E3B30BEF14AEB382B6D09401B45EF959E854000CB0B2283DF6CD` |
| `frontend/js/views-weakwords.js` | 44,403 | `787261A1C4BE5E6FD2B4A77A323A35FAEC445E949C7A3B1CAE3B09859D3CA640` |
| `frontend/js/views-idioms.js` | 60,285 | `3F66F17C098AC681FAC13EA75E1F9435B5AF539DFC3517EFA9F403E8AAE60619` |
| `frontend/js/views-reading.js` | 42,365 | `F3C4CA481B0D176056A7611A727042456F5D679B0F9987685D8DEC6037A885A4` |
| `frontend/index.html` | 7,589 | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `frontend/js/map-home.js` | 59,153 | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` |
| `frontend/js/views-dragon-academy.js` | 172,135 | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` |
| `frontend/js/views-simulator.js` | 58,510 | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` |
| `frontend/js/views-world-stage.js` | 57,711 | `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` |
| `frontend/js/app.js` | 72,443 | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` |
| `frontend/js/api.js` | 33,461 | `E4FA09471593CB9DEC63AC1D5B14E25DAB0929C8BD88EF14892FF01956C1E0C8` |

Evidence dirs `phase-1…12` exist; Phase 12A report/backups intact (`discover-entry.js.20261225-142623.bak`).

---

## 2. Actual next module identification

**Selected: Story** (`story` / "Reading Grimoires & Stories" / Story Continuation). Verified from current registries:
- `shell.js:21-28` Listen region order: `listening` (Ph6 ✓), `reading` (Ph7 ✓), `discover` (Ph12A ✓ entry redesign), **`story` ← next**. Build region is complete (Ph3/6–11). Remaining after Story (for later phases): read-aloud, situational, peer, debate, exams, adventures, tutor.
- Labels: nav "Reading Grimoires & Stories" (`app.js:509`), title (`app.js:553`), shell "Stories — Read and continue stories" (`shell.js:84`).
- **Tier:** Beginner in config (`app.js:372` modules map `story:'Beginner'`, nav `minLevel:'Beginner'`); backend mount `requireModuleAccess('story')` (`app.js:163` backend) + per-prompt level gate on POST. Prompt catalogue is level-filtered per user (see §5).
- **Status:** implemented (single-story-at-a-time spoken continuation with TTS narration, prev/next browsing, server scoring, attempt history endpoint exists but renderer does not display history).

---

## 3. Renderer architecture and boundaries

- **File/boundary:** `frontend/js/views-student.js`, block `/* STORY CONTINUATION */` at **2300–2489** (`VIEW_RENDERERS['story']` `:2301-2489`). Neighbours that must stay byte-identical: Listening block ending `:2298` (Phase 6) before; Debate helpers + renderer from `:2491` after. Whole file also contains Phases 3/6/8/11 blocks — proof pattern = prefix/suffix byte-identical vs backup.
- **State:** closure-local `prompts[]`, `currentIndex` per entry; no module singleton. No resume: re-entry always starts at index 0 (server prompt ordering deprioritizes recent attempts).
- **Flow:** `Api.storyPrompts()` (catch → `prompts=[]`) → `renderStoryView` shows **hardcoded fallback story** ("The Lost Package", `:2315-2322`) when list empty/failed — fabricated content with `prompt._id === undefined`; header pill `Curated Bank`; opening narration panel + raw `speechSynthesis` TTS (`:2406-2416`, bypasses shared `SpeechOutput`); task panel (prompt text); suggested-word pills; mic button (`#story-rec`, icon-only, no aria-label); `SpeechInput.start` → interim transcript → `onEnd` auto-submits `{promptId, transcript}` (`:2442`); result card with 4 score pills + feedback; hardcoded `+20 XP Earned` pill and `addStudentXP(20)` regardless of server `xpEarned` (`:2448,2471`). Prev/Next buttons cycle `prompts` array only.
- **States:** no loading UI (previous view stays during await); load failure silently becomes fallback story (indistinguishable success); no empty state; submit errors → `apiError` toast + status text; no in-flight guard (mic can be re-tapped during grading → duplicate POSTs); no text fallback (speech-only; unsupported browser = toast only).
- **CSS:** generic `card`/`passage-box`/`pill`/`rec-btn` classes from shared stylesheets; no story-specific CSS file; no `.da-story*` scope. Glyph-decorated button strings (valid UTF-8 file; presentation glyphs).

---

## 4. API/backend/database architecture

### Client (`frontend/js/api.js:283-286`)
`storyPrompts()` GET `/story/prompts`; `submitStory(payload)` POST `/story/attempts`; `myStoryAttempts()` GET `/story/attempts/me` (unused by renderer). (`adminAddStoryPrompt` exists for admin.)

### Backend (`backend/src/routes/story.js`, 107 lines; mount `app.js:163` auth+onboarded+`requireModuleAccess('story')`)
- `GET /prompts` (`:9-52`): `requireMinXP(0)`; active prompts filtered to student's unlocked levels (or `?level=` with 403 `LEVEL_LOCKED`); sorted by level/createdAt then stable-partitioned unattempted-first (last 30 attempts). Read-only.
- `POST /attempts` (`:55-92`): requires `promptId`+`transcript` (400 otherwise — includes the frontend fallback's `undefined` promptId path → 400); 404 unknown prompt; student level gate 403; `scoreStory` (heuristic length/vocab formula with optional local-Llama JSON override, `llmService.js:492-534`); creates `StoryAttempt`; `xpEarned = round(15 + overall/5)` (**16–35**); `awardXP` direct; then `recordActivityCompletion({activityType:'story', activityId:promptId, xp:xpEarned})` (**first-time per prompt awards again** — see §6).
- `GET /attempts/me` (`:95-104`): last 50 attempts with prompt populated. Read-only.

### Models
- `StoryPrompt`: title, theme, level enum, `openingNarration`+`prompt` required, `suggestedWords[]`, `active` (legacy `department` pre-save hook deactivates department stories), source.
- `StoryAttempt`: user, prompt ref, transcript, `scores{creativity,coherence,vocabulary,grammarFlow,overall}`, feedback, timestamps. No unique constraint → every POST creates a new attempt.

---

## 5. Real learner data

Read-only DB counts (no writes by this preflight):
- Active prompts: **2,629** (Advanced 2,488 / Intermediate 140 / Beginner **1**). Level distribution is heavily Advanced-skewed — a Beginner student would see exactly 1 story (empty-state exploration is trivial); demo (Advanced) sees all, ordered Advanced-first alphabetically by level sort.
- Demo: XP **2517**, story attempts **0** (no completions yet — any first real submit would be a first-completion double-award, §6).
- No write-on-read in story endpoints (GETs pure). Empty-data behavior: renderer fabricates fallback story (see §8) — real empty only occurs for locked-out tier filters, not the demo.

## 6. Mutation and XP audit

| Endpoint | Payload | DB writes | XP | Duplicate/retry behavior |
|---|---|---|---|---|
| `GET /prompts`, `GET /attempts/me` | — | none | 0 | Safe |
| `POST /attempts` (per submission) | `{promptId, transcript}` | `StoryAttempt` create (always); `awardXP` direct | **+16..35 every attempt** (`round(15+overall/5)`) | **Repeat farming:** every POST creates attempt + pays direct XP again |
| ↳ same POST, first completion per prompt | — | `ChallengeProgress` upsert via progression engine | **+same amount again** (progression first-time award, `xp:xpEarned`) | **Double award on first attempt per prompt** (≈+32..70 total), same pattern as Listening (Ph6) and Lessons (Ph11). Subsequent attempts: progression 0, direct still pays |
| Frontend display | — | — | Shows hardcoded **+20** and `addStudentXP(20)` regardless of `res.xpEarned`/progression (display/local-state desync both directions) | Fixable in frontend scope: display/sync actual `xpEarned + progression.xpAwarded` |

No other mutations (no badges/daily hooks in this route; `awardXP` records learning activity). **Do not test repeats with real POSTs** (each pays XP); mocked only.

---

## 7. Stitch references and assets

- Project `LinGrow AI: Dragon Academy`; 8 exports (dashboard/map/grammar/simulator). **No dedicated Story/Grimoires screen** and no Story realm node in the Academy Map (Listen-region module metadata only).
- No story-specific local artwork in `frontend/img/stitch/`.
- **Synthesis basis:** Reading Sanctuary (Ph7) card/reader patterns + Vocabulary flashcard patterns + DA tokens/components; story-as-scroll presentation with narration panel, task panel, mic zone, score cards. Real data only (prompt title/theme/level/narration/suggested words, attempt scores/feedback from API).

---

## 8. Confirmed defects

1. **Backend double-award + repeat farming (high):** first attempt per prompt pays twice (`awardXP` + progression first-time, both `xpEarned`=16–35); every repeat POST pays direct XP again, unbounded, each creating an attempt. Same family as Ph6/Ph11 — document, guard UI, mocked tests only.
2. **Frontend XP desync (high):** hardcoded `+20 XP Earned` pill + `addStudentXP(20)` (`:2448,2471`) ignores server `res.xpEarned`/`progression.xpAwarded` — display and local XP state are wrong on every result.
3. **Fabricated fallback story (high):** on API failure/empty, renderer invents "The Lost Package" prompt (`:2315-2322`) presented as real (`Curated Bank` pill); submitting it sends `promptId: undefined` → guaranteed 400. Failure and emptiness are indistinguishable from success.
4. **No loading/error states (medium):** blank/previous view during load; load errors swallowed to fallback (see 3); no retry affordance.
5. **Load race (medium):** no generation/currency check — late `storyPrompts()` resolution + `renderStoryView()` writes `mount.innerHTML` unconditionally, overwriting a newer route (shared mount).
6. **No submission single-flight (medium):** mic remains tappable during grading (`onEnd` async POST); rapid re-record can double-POST (each pays backend XP per §8.1). No disable/restore semantics.
7. **Speech-only, raw TTS bypass (medium):** no text fallback when SpeechInput unsupported; narration uses raw `speechSynthesis.cancel/speak` instead of shared `SpeechOutput` (inconsistent lifecycle; navigating away doesn't stop narration — next/prev re-render also doesn't cancel).
8. **A11y gaps (medium):** mic button icon-only without `aria-label`/`aria-pressed`; status/feedback not live regions; prev/next disabled states exist but no position announcement beyond pill text; glyph-decorated labels (`Previous Story` etc. valid UTF-8, presentation glyphs may render inconsistently).

## 9. Suspected risks

- Overall score is length-dominated heuristic (creativity/coherence/grammarFlow scale with word count, `llmService:496-500`) — long repeated text games scores/XP; optional Llama override varies availability. Pre-existing scoring quirk (backend, out of scope).
- 2,629-prompt catalogue with prev/next-only browsing (no search/random/topics) — UX dead-end for demo tier ordering (Advanced-first alphabetical sort puts Beginner's single story mid-list for Advanced users; fine).
- Concurrent double-POST race on first attempt could stack direct+progression awards beyond the designed double (frontend guard mitigates UI path; backend atomicity absent — untested, would require real POSTs).

---

## 10. Proposed visual direction

"Reading Grimoires" DA presentation: hero with real prompt position (`x of y` from payload) + level/theme pills, narration panel as a parchment-style reader card with Listen control, task panel, suggested-word chips, mic zone with polite status + transcript, scorecard result (4 real dimensions + feedback + **actual** XP from response). Distinct from Reading (Ph7) by focusing on single-story performance capture. Responsive 1440/768/390, light/dark, reduced-motion.

---

## 11. Exact implementation scope (proposed, pending approval)

1. **`frontend/js/views-student.js` — Story block only (2300–2489)**
   - `.da-story` wrapper; loading skeleton; truthful error state with Try again; genuine empty state (remove fabricated fallback prompt — never render content the API didn't return).
   - Mount-currency/generation guard for initial load and post-submit renders.
   - Single-flight grading guard: disable mic during grading, latch per attempt, restore on failure; ignore duplicate `onEnd` while pending.
   - Honest XP: display/sync `res.xpEarned + (res.progression?.xpAwarded||0)` instead of hardcoded 20 (no client XP invention; server totals unchanged by frontend).
   - Text fallback textarea submitting the same `{promptId, transcript}` payload when speech unsupported/unavailable (mirrors Ph6 pattern; same endpoint).
   - Narration via shared `SpeechOutput` when available (fallback to existing raw synthesis), cancel on story switch/unmount render.
   - A11y: mic `aria-label`/`aria-pressed`, live announcements (story change, grading, result, errors), labeled prev/next, focus management after submit.
   - Preserve: prev/next sequential browsing, prompt ordering from API, payloads, scorecard fields, tier gates.
2. **`frontend/css/dragon-stitch.css`** — append `.da-story*` block (light/dark, focus-visible, responsive, reduced-motion).

**Untouchable:** everything in `views-student.js` outside 2300–2489 (Listening Ph6 before, Debate helpers/renderer after — byte-identical proof vs backup), backend/**, `api.js`, speech infra files, other CSS, tests/deps.
**Cannot fix in scope:** backend double-award/repeat farming, heuristic scoring, catalogue ordering/skew.

---

## 12. Verification plan

- Static: `node --check frontend/js/views-student.js`; `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css`; prefix/suffix byte-identical proof vs backup.
- Automated: `tests/story.test.js`, `gate3bModuleGates.test.js` (story entries); full suite if practical (no backend changes).
- Real read-only browser: catalogue loads (demo Advanced sees prompts), narration panel/TTS button present, prev/next navigation, suggested words, 1440/768/390 × light/dark, keyboard (mic labeled, prev/next), reduced motion. No mic recording needed for read-only pass (TTS click is local-only; headless state check only).
- Mocked (intercepted): grading success (scorecard + honest XP from mocked response incl. progression component), grading failure + retry, triple mic activation → 1 POST, delayed-load nav-away race, empty catalogue (mocked `[]` → genuine empty, no fabricated story), load error → retry → real catalogue.
- Real submits: **none by default** — any real attempt pays 16–35 XP (×2 first time) and creates history; needs separate explicit approval with before/after XP+attempt counts.

---

## 13. Protected files and rollback strategy

- Backups before edits: `views-student.js` + `dragon-stitch.css` → `..verification/phase-13/` timestamped.
- Rollback: restore both backups; `node --check` + targeted tests; confirm Phase 1–12 hashes (§1 + Phase 12A entry) unchanged.
- Protected: backend story routes/models/services, neighbouring `views-student.js` blocks, Phase 1–12 evidence. No commits.

---

## 14. Explicit approval checklist

- [ ] Confirm next module is **Story** (`story` / Reading Grimoires & Stories), block `views-student.js:2300-2489`.
- [ ] Approve scope: story block only + append-only `.da-story*` CSS; Listening/Debate neighbours byte-identical.
- [ ] Approve frontend fixes: loading/error/empty (remove fabricated fallback), load generation guard, grading single-flight, honest XP display/sync from response, text fallback (same payload), shared `SpeechOutput` narration with cancel, live announcements + labeled controls.
- [ ] Acknowledge backend defects out of scope: double-award on first attempt per prompt, +16–35 XP per repeat POST, length-dominated heuristic scoring.
- [ ] Approve verification stance: zero real submissions (mocked grading only); real GETs + narration/TTS state checks only.

**PHASE 13 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL**
