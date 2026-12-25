# Phase 10 — Weak Words Lab: Read-Only Preflight

## Status
**READ-ONLY PREFLIGHT — NO IMPLEMENTATION. No source/CSS/HTML/asset/config/dependency/backend/DB/test changes. No learner submissions. No XP/progress changes.**

---

## 1. Repository integrity and baseline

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
  - ` M frontend/js/views-world-stage.js`
  - `?? docs/stitch/`
  - `?? frontend/css/dragon-stitch.css`
  - `?? frontend/img/stitch/`
  - `?? opencode.jsonc`

All Phase 1–9 uncommitted work preserved; nothing reset/cleaned/stashed/committed by this preflight.

### Relevant current hashes/sizes (verified unchanged by this preflight)

| File | Bytes | SHA-256 |
|---|---:|---|
| `frontend/js/views-weakwords.js` | 42,407 | `8371796A894D011433F6A4634BC2F7DA97F6E671C867BB95890C5327876AA829` |
| `frontend/js/views-idioms.js` | 60,285 | `3F66F17C098AC681FAC13EA75E1F9435B5AF539DFC3517EFA9F403E8AAE60619` |
| `frontend/css/dragon-stitch.css` | 170,096 | `3361D23C8AA9906505E489662B29CD23D61C4B1A444B01CEDD11C81C3259BD91` |
| `frontend/js/views-student.js` | 323,246 | `E33D03031DE7B8D084E721713123EE12B66C0AFDB02136E60DB22F41D5F2FA0F` |
| `frontend/js/views-reading.js` | 42,365 | `F3C4CA481B0D176056A7611A727042456F5D679B0F9987685D8DEC6037A885A4` |
| `frontend/index.html` | 7,589 | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `frontend/js/map-home.js` | 59,153 | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` |
| `frontend/js/views-dragon-academy.js` | 172,135 | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` |
| `frontend/js/views-simulator.js` | 58,510 | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` |
| `frontend/js/views-world-stage.js` | 57,711 | `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` |
| `frontend/js/app.js` | 72,443 | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` |
| `frontend/js/api.js` | 33,461 | `E4FA09471593CB9DEC63AC1D5B14E25DAB0929C8BD88EF14892FF01956C1E0C8` |
| `frontend/css/idioms.css` | 29,377 | `EC65A7BA83D95F55F4DFE528F63CC23F0C49B1E899B90F3063B729537541E02B` |

Evidence dirs `phase-1…9` exist under `docs/stitch/dragon-academy/verification/`; Phase 9 backups/reports untouched. Phase statuses preserved: 1–4 verified; 5 conditionally verified (gap closure outstanding); 6 conditionally verified (Listening double-XP defect documented backend); 7 conditionally verified (empty catalogue + backend idempotency risk); 8 conditionally verified (mocked submits only, backend defects open); 9 conditionally verified (mocked submits only).

---

## 2. Actual next module identification

**Candidate confirmed correct: Weak Words.** Evidence:
- Build-region ordering in both registries: `shell.js:19` and `map-home.js:34` list `['grammar', 'vocabulary', 'idioms', 'weakwords', 'lessons']`. Grammar=Phase 3, Vocabulary=Phase 8, Idioms=Phase 9 → **Weak Words is next**, followed by Lessons.
- Route/renderer: `VIEW_RENDERERS['weakwords']` at `frontend/js/views-weakwords.js:49` (IIFE file, 1,015 lines). Loaded via index (module script).
- Labels: nav "Weak Words Lab" (`app.js:501`, Beginner, badge LAB), title "Weak Words Lab" (`app.js:543`), shell plain "Weak words — Drill the words you get wrong" (`shell.js:79`). Academy Map references it as an **activity** inside Vocabulary Forest (`views-dragon-academy.js:39` activities list; home cards `:274,433-442`) with progress fetched via `Api.getWeakWordsDaily()` (`:2414`, card logic `:1659`). There is no separate map realm node for Weak Words (unlike Idioms/Listening/Reading).
- Tier: **Beginner+** (`app.js:373,501`; backend mount gate `requireModuleAccess('weakwords')` at `backend/src/app.js:141`). Demo (Advanced) has access.
- Status: fully implemented (daily-5 pronunciation cards → post-5 MCQ assessment → complete/replay), backed by a separate weak-word SRS collection fed from other modules.

---

## 3. Frontend renderer architecture (`frontend/js/views-weakwords.js`, 1,015 lines)

- IIFE; module-level singleton `WWState` (`:22-44`) — persists across visits within the page session (unlike per-entry closures in Vocabulary/Idioms); `loadDailyWeakWords` resets most fields per entry (`:75-106`).
- `window.formatWeakWordSource` exported (`:20`) — used by other views; preserve.
- Entry (`:49-73`): spinner → `await Api.getWeakWordsDaily()` → render; catch renders error card with inline `onclick` Retry re-invoking the renderer.
- Views: top hero/milestone bar (`:108-177`, `role=progressbar`, +10 EXP/word segments, +20 five-word bonus copy driven by real state), question/pronunciation card (`:226-333`), assessment card (`:335-398`), complete/pending card (`:400-521`).
- Speech: `playWordAudio` (`:533-551`) prefers real `audioUrl` `<audio>` element, falls back to `SpeechOutput.speak`; mic flow (`:613-736`) with interim-match timer (350ms), `evaluated` latch, `isCurrentCardActive` guard, error classification with fallback **Confirm Pronunciation** self-attestation button when speech unsupported/denied (`:308-310,608-626,717-721`).
- Pass flow: `markCurrentWordPassed` (`:738-800`) → `Api.completeDailyWeakWord({word, spokenTranscript})`; on success updates XP/totals/assessment state; **on failure still shows ok:true "Pronunciation verified!" and sets solved state** (see §8).
- Assessment: option buttons re-render whole view per selection (`:857-864`, focus loss); submit (`:866-914`) guarded by `submittingAssessment` flag set before re-render + disabled button, all-questions-required validation, `syncStudentStats`/mascot celebrate on success.
- Replay mode, skip-for-now (advance without completing), jump-to-pending-word (`:400ff,917ff`).
- CSS: dedicated `frontend/css/weakwords.css` (`ww-*` classes); **no `prefers-reduced-motion` block** in weakwords.css (media queries at `:24,274,496,532,860` are layout only). No `.da-weakwords*` scope exists yet.

---

## 4. API/backend/database architecture

### Client (`frontend/js/api.js:510-519`)
`getWeakWords` (cached), `getWeakWordsDue`, `getWeakWordsDaily`, `completeDailyWeakWord(payload)`, `submitWeakWordsDailyAssessment(answers)`, `postWeakWordsBulk`, `submitWeakWordResult(id,payload)`, `deleteWeakWord(id)`, `weakWordsClassSummary`. Renderer uses daily trio only; bulk/result/due used by other modules (weak-word harvesting/SRS drills).

### Backend mount
`backend/src/app.js:141`: `/api/weakwords` behind `requireAuth + requireOnboarded + requireModuleAccess('weakwords')`.

### Routes (`backend/src/routes/weakwords.js`, 266 lines) → `weakWordService.js`
- `GET /daily` (`:17-24`) → `getDailyWeakWordsForUser` (`service:827-901`). **Write-on-read:** creates/updates `WeakWordDailyProgress` (generates+persist assessment questions) and ensures today's `DailyWeakWordSet` (scraped/curated set creation upstream). No XP change.
- `POST /daily/complete` (`:30-41`) → `completeDailyWeakWord` (`service:906-1006`).
- `POST /daily/assessment` (`:47-58`) → `submitDailyWeakWordsAssessment` (`service:1011-1135`).
- `POST /bulk` (`:80-144`): upsert harvested words (sanitized, ≤50), missCount++/stage reset or enrich+create. No XP.
- `GET /due` (`:150-168`), `GET /` (`:174-206`): read-only lists/counts.
- `POST /:id/result` (`:212-242`): ownership-checked (403 if not owner's word) → `recordReviewResult` SRS.
- `DELETE /:id` (`:248-263`): owner-scoped delete.
- `GET /class-summary` (`:64-74`): teacher/admin only (403 for students).

### Models
- `WeakWord`: user+word unique; phonetic/example; missCount, correctStreak, stage (`new|learning|almost|mastered`), nextReviewAt, lastResult, source enum.
- `WeakWordDailyProgress`: user+dateStr unique; `completedWords[]`, `xpEarnedToday`, `assessmentCompleted`, stored `assessmentQuestions[]` (incl. correctIndex server-side), `assessmentResult`.
- `DailyWeakWordSet`: dateStr unique; 5 scraped/curated word items (displayWord, syllabification, pronunciationGuide, phonetic, audioUrl, POS, meaning, example, source).

### Gates/pricing of XP (server-side, detail in §6)
Daily set fetched/generated per user-local date; assessment questions generated once and persisted per user/day; questions sanitized for students (answers stripped until completed).

---

## 5. Real learner data and progression

Read-only DB counts (no writes by this preflight; demo credentials never printed):
- Demo: XP **2517**, level Advanced.
- `WeakWord` records for demo: **8**.
- `WeakWordDailyProgress` (demo, recent): 2026-12-25 / 24 / 23 each exist with `completed=0, xpToday=0, assessed=false` (created by prior loads — write-on-read already happened before this preflight).
- `DailyWeakWordSet` total: **7 sets**; latest dated today (2026-12-25, scraped).

Progression model: daily goal = today's set size (≤5). Completing a word (pronunciation match client-side, or fallback confirm) marks it in `completedWords`; assessment unlocks at goal; assessment completion is terminal for the day. Separate SRS track (`WeakWord` stages) progresses via `/result` correct streaks (1→learning/1d, 2→almost/2d, ≥3→mastered/4–7d).

---

## 6. Mutation and XP audit

| Endpoint | Payload | DB writes | XP logic | Duplicate/replay behavior |
|---|---|---|---|---|
| `GET /daily` | — | Upserts today's `WeakWordDailyProgress` + assessment questions; may create daily set | none | Idempotent creates (unique indexes); safe to repeat |
| `POST /daily/complete` | `{word, spokenTranscript}` (transcript ignored server-side) | Atomic `$addToSet completedWords` guarded by `completedWords:{$ne:word}` + `$inc xpEarnedToday:10`; goal bonus `$inc +20` when reaching goal; optional Word Smith badge (≥10 learnt, +50 via maybeAwardBadge) | **+10/word; +20 bonus at goal (so 5th word = +30 that call)** via `awardXP` only when atomic add succeeds | **Strongly idempotent:** repeats return `newlyCompleted:false, xpAwarded:0`. Concurrent duplicates: only one atomic update wins. No Listening/Reading-style double award. |
| `POST /daily/assessment` | `{answers:number[5]}` | Atomic claim `assessmentCompleted:{$ne:true}` → sets result, `$inc xpEarnedToday`; deduped learning-activity log (`weakwords_assessment:<date>`) | **`max(10, correctCount*10)`** (10–50) once via `awardXP(skipActivityLog)` + separate deduped activity record | **Strongly idempotent:** pre-check + atomic claim; losers get **409 ALREADY_COMPLETED**, no second award. Requires all daily words completed first (400 `WORDS_INCOMPLETE`), exact answer count/range validation. Grading uses **server-stored** correctIndex (no client trust — contrast Phase 8 Vocabulary). |
| `POST /bulk` | `{words[], source}` | Upserts `WeakWord` (missCount++, streak reset, stage=learning) or enrich+create | none | Repeat calls inflate missCount/reset streak (by design harvesting); ≤50/call |
| `POST /:id/result` | `{correct:boolean}` | SRS fields (streak/stage/nextReviewAt/lastResult) | correct: **+5**, +10 bonus on transition to mastered (currentStreak<3); wrong: 0 | Repeat correct calls keep paying +5 (streak grows; interval caps 7d) — farming possible at API level; ownership enforced |
| `DELETE /:id` | — | Deletes own word | none | Owner-scoped; repeat → 404 |
| `GET /due`, `GET /`, `GET /class-summary` | — | none (class-summary teacher/admin only) | none | — |

Frontend mutation notes: pronunciation pass is client-judged (`isPronunciationMatch`, Levenshtein-based `:968ff`) and the unsupported-browser **Confirm button self-attests** — server accepts any `word` in today's set without verifying speech (`spokenTranscript` ignored). This is a trust weakness by design for accessibility fallback; the atomic once-per-day guards still cap XP at 10/word +20 bonus + assessment max(10, correct×10).

---

## 7. Stitch reference availability

- Project `LinGrow AI: Dragon Academy` (`projects/17402599972656584044`); 8 exports (dashboard/map/grammar/simulator ×2). **No dedicated Weak Words screen and no Weak Words map realm node** (it appears as a Vocabulary Forest activity/home card only).
- No module-specific local artwork for Weak Words in `frontend/img/stitch/` (region images + Ignis hero only). Do not invent/download artwork.
- **Design would be synthesized** from established DA patterns: Vocabulary Forest flashcard/stepper language (Phase 8), hero/stat patterns (Phases 6–9), DA tokens/components in `dragon-stitch.css`, and the existing `ww-*` semantics (milestone bar, question card, assessment options, complete card) restyled under a `.da-weakwords` scope. Real values only (today's XP, learnt count, goal from API) — hero copy constants like "+70 EXP" must be derived from actual `xpEarnedToday`/goal state, not hardcoded into new UI (existing markup already computes from state at `:145-160`).

---

## 8. Confirmed defects and suspected risks

### Confirmed (source-evidenced)
1. **False-success on complete failure (frontend, high):** `markCurrentWordPassed` catch (`:792-797`) sets `ok:true` "Pronunciation verified!" and keeps `wordSolvedInCard=true` (set before the await, `:740`) — user sees success, card locks solved, **no retry path in-card**; server progress/XP silently missing until reload. Fix is frontend-scope (renderer file).
2. **Initial-load navigation race (high):** entry awaits `loadDailyWeakWords()` then unconditionally `renderWeakWordsView(root)` (`:59-61`); `root` is the shared `#view-inner` mount — navigating away mid-load lets the late render overwrite the destination view. Error branch has the same flaw. (Idioms' detached-root pattern does not apply here.)
3. **Assessment submit guard is render-only (medium):** handler checks completeness but not `submittingAssessment` at entry (`:868-874`); rapid double-click before re-render can invoke twice — backend 409/atomic claim prevents double XP and the second call will error-toast. Frontend should add entry guard + disabled restore.
4. **Assessment option clicks destroy focus (medium):** each selection calls `renderWeakWordsView(root)` full re-render (`:857-864`); keyboard focus is lost to body on every answer.
5. **No reduced-motion support in `weakwords.css`** (no `prefers-reduced-motion` block; layout media queries only) — DA block must add it.
6. **Write-on-read GET /daily (medium, backend behavior):** loading the page creates today's progress/questions (and possibly the daily set). Verification must treat first load as a (benign, pre-existing) DB write; XP/progress completion unaffected.
7. **Self-attested pronunciation fallback (medium, trust):** Confirm button (unsupported/denied mic) completes words with no speech evidence; server ignores `spokenTranscript`. XP still capped by atomic once-per-day guards.
8. **Decorative glyph strings** render inconsistently (file is valid UTF-8; symbols are emoji/presentation chars) — same class as prior phases; clean up touched strings only.

### Suspected / needs browser verification
- Mobile overflow of hero milestone bar + mic card at 390px; `ww-segbar` track with bonus connector at 768px.
- Speech interim-match timer + `SpeechInput` restart interplay (`maxRestarts:2`, `shouldContinue`) causing double `markCurrentWordPassed` — mitigated by `wordSolvedInCard` latch + `evaluated` flags; verify with mocked SpeechInput.
- `activeAudio` real-audio playback (`audioUrl`) availability in local sets (may be empty → TTS fallback always).

### Positive findings (preserve)
- Backend idempotency is the strongest of any phase so far (atomic word completion, atomic assessment claim, server-side grading, sanitized questions pre-completion).
- Pronunciation card already has interim transcript, error classification, fallback confirm, skip, replay mode; assessment requires all answers; progress bar already uses `role=progressbar` with aria values.

---

## 9. Proposed design direction

"Weak Words Lab" DA hero (target iconography, milestone segments as DA progress rail with real learnt/goal/bonus state), focused pronunciation card (word display, syllable/phonetic pills, Listen normal/slow, mic zone with live status, meaning+example panel), assessment as DA selectable option rows with progress header, complete card with real XP/streak summary. Calm, premium, consistent with Vocabulary Forest (Phase 8) since Weak Words is its satellite lab. No invented counts/metrics; no new artwork.

---

## 10. Exact implementation scope (proposed, pending approval)

1. **`frontend/js/views-weakwords.js` (dedicated file, 1–1015)** — only file needing JS edits:
   - Add `.da-weakwords` scope class to `ww-shell`/container templates.
   - Generation/mount-currency guard for entry load (capture token + verify root still shows weakwords shell before render; same for error branch).
   - Fix `markCurrentWordPassed` failure path: surface error, unlock solved latch, allow retry (restore mic/confirm controls); keep success path identical.
   - Assessment: entry guard on `submittingAssessment`, disable options while submitting, restore on error; preserve focus after option selection (restore focus to re-rendered selected option or move to next question).
   - Live announcements (word change, pass/fail, assessment submit/result) via polite region; label mic status; keep interim transcript out of live region (too chatty).
   - Preserve: daily flow, payloads (`{word, spokenTranscript}`, `{answers}`), SpeechInput/TTS/audioUrl behavior, fallback confirm, replay/skip/jump behaviors, `window.formatWeakWordSource`.
2. **`frontend/css/dragon-stitch.css`** — append `.da-weakwords*` block (light/dark vars, hero/milestones, cards, mic zone, assessment options, complete state, focus-visible, responsive, reduced-motion). `frontend/css/weakwords.css` untouched.

**Untouchable:** `weakwords.css`, `backend/**` (incl. `weakwords.js` route + `weakWordService.js`), `api.js`, `app.js`, `shell.js`, `index.html`, `speech.js`/`mic-ui.js`, `views-student.js` (Vocabulary block references weakwords only by navigation), tests/deps/lockfiles.
**Cannot fix in frontend scope:** write-on-read GET /daily semantics, self-attested fallback trust, `/result` repeat-XP farming at API level, daily-set generation/scraping.

---

## 11. Verification plan

- Static: `node --check frontend/js/views-weakwords.js`; `git diff --check -- frontend/js/views-weakwords.js frontend/css/dragon-stitch.css`; boundary proof vs backup (helpers outside renderer… note file is one IIFE — proof = diff confined to renderer + no other file changed).
- Automated: `backend/tests/weakwords.test.js` (+ `gate3bModuleGates` weakwords entries if present); full suite if practical (no backend changes).
- Real read-only browser: library/card render with today's real 5-word set (note GET /daily write-on-read creates today's progress doc if absent — record before/after counts; today a doc already exists with 0 completed), hero stats vs API, Listen TTS (headless), search-free navigation, replay/skip UI (skip advances card state only — verify no completion call), 1440/768/390 × light/dark, keyboard (mic button, fallback confirm, options), reduced motion.
- Mocked (intercepted, default): `completeDailyWeakWord` success + failure-retry (the §8.1 fix), assessment double-submit → 1 request, delayed-daily nav-away race, SpeechInput stub pass/fail/denied paths. Clearly label mocked vs real.
- Real submissions only with explicit approval, with expected deltas stated upfront (word complete +10, 5th word +30 incl. bonus, assessment `max(10, correct*10)` once) and before/after XP + daily-progress counts reported. Default plan: **zero real submits**.
- Confirm demo XP/progress unchanged if no real submit approved.

---

## 12. Protected files and rollback strategy

- Backups before edits: `views-weakwords.js` + `dragon-stitch.css` → `docs/stitch/dragon-academy/verification/phase-10/` (timestamped).
- Rollback: restore both backups; `node --check` + targeted tests; confirm Phase 1–9 hashes (table §1) unchanged.
- Protected: all Phase 1–9 source/evidence; `weakwords.css`; backend; shared infra. No commits.

---

## 13. Explicit approval checklist

- [ ] Confirm next module is **Weak Words** (`weakwords` / Weak Words Lab) per Build-region order.
- [ ] Approve scope: `frontend/js/views-weakwords.js` + append-only `.da-weakwords*` in `dragon-stitch.css`; `weakwords.css` untouched.
- [ ] Approve frontend fixes: load race guard, failed-complete retry (remove false-success), assessment submit/focus guards, live announcements, reduced-motion via DA CSS.
- [ ] Acknowledge backend items stay out of scope: write-on-read `/daily`, self-attested fallback confirm, `/result` repeat XP, bulk missCount inflation.
- [ ] Approve verification stance: zero real submits by default (mocked complete/assessment/speech); any real complete/assessment submit requires separate explicit approval with stated XP deltas.
- [ ] Approve synthesized design (no dedicated Stitch Weak Words screen/artwork; real API values only).

**PHASE 10 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL**
