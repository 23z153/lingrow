# Phase 8 — Vocabulary Library / Vocabulary Forest Redesign Preflight

## Status
**READ-ONLY PREFLIGHT — NO IMPLEMENTATION. No source/CSS/HTML/asset/config/dependency/backend/DB/test-state changes made.**

---

## 1. Executive summary

- Actual module: route `vocabulary` ("Vocabulary Forest" in app/shell; "Vocabulary Library" on Academy Map/Stitch), rendered by `VIEW_RENDERERS['vocabulary']` inside `frontend/js/views-student.js:549-1174` (626 lines, closure state per entry). This is the same shared file touched in Phase 6 (Listening block) — Phase 8 must touch **only** the vocabulary block.
- Real 3-step flow exists: (1) flashcards with TTS listen, (2) varied MCQ assessment generated server-side, (3) spoken sentence challenge, (4) summary. Persistence is `VocabProgress` (unique user+word, `timesReviewed`, latched `mastered`); XP awarded per correct MCQ (+10), per spoken attempt (+15 pass / +5 fail), plus `vocab_master` badge at ≥20 mastered.
- Content exists locally: **8 VocabWords** (Beginner 2 / Intermediate 4 / Advanced 2); demo account has 8 progress records, 8 mastered, XP 2517. Unlike Reading (0 passages), a real (minimal) verification submit is possible — but it **will** award XP/increment review counters and needs explicit approval.
- No dedicated Vocabulary Library Stitch screen export exists, but the Academy Map includes the Vocabulary Library realm and — unlike Listening/Reading — the local asset `region_vocab_library.jpg` **does exist** (`docs/stitch/dragon-academy/assets/`, also `frontend/img/stitch/`). Design synthesis still required (no invented metrics).
- Key risks: nav-away races (initial load-to-render, auto-transition countdown timer that force-renders Step 2), no in-flight guard on MCQ/spoken submits (double-click/restart XP farming), server trusting client-supplied `correctIndex`, spoken awards XP even on fail, garbled-looking decorative glyphs, keyboard-inoperable flashcard, no reduced-motion handling for the 3D flip.
- **No Listening-style double award found:** the vocabulary route does not call `recordActivityCompletion`; XP is awarded once per assessment call (plus possible badge bonus). Repeatability is the integrity issue, not double-award per call.
- Recommended smallest safe scope: `frontend/js/views-student.js` **vocabulary block only** + append-only `.da-vocabulary*` block in `frontend/css/dragon-stitch.css`.

**PHASE 8 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL.**

---

## 2. Repository integrity and working-tree protection

- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`
- **`git status --short`:**
  - ` M frontend/index.html`
  - ` M frontend/js/map-home.js`
  - ` M frontend/js/views-dragon-academy.js`
  - ` M frontend/js/views-reading.js`
  - ` M frontend/js/views-simulator.js`
  - ` M frontend/js/views-student.js`
  - ` M frontend/js/views-world-stage.js`
  - `?? docs/stitch/`
  - `?? frontend/css/dragon-stitch.css`
  - `?? frontend/img/stitch/`
  - `?? opencode.jsonc`

All pre-existing Phase 1–7 uncommitted work/evidence. Nothing reset/cleaned/stashed/checked out/committed by this preflight.

### Relevant current hashes/sizes (read-only)

| File | Bytes | SHA-256 |
|---|---:|---|
| `frontend/js/views-student.js` | 319,898 | `E9756210A23A5C39E5DE420794F0B8FD1A2836DA2F13D12881EDB6A604FF5D87` |
| `frontend/css/dragon-stitch.css` | 158,738 | `9E7C8A1974B88491370F6909E08F9F4156C9616C59F1EA41D351C75E29D74945` |
| `frontend/js/views-reading.js` | 42,365 | `F3C4CA481B0D176056A7611A727042456F5D679B0F9987685D8DEC6037A885A4` |
| `frontend/css/reading.css` | 9,383 | `1450857762AD1DA290F5E804A325FA802C6F61E9AB59B6CDC98F1190BF1C1717` |
| `frontend/index.html` | 7,589 | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `frontend/js/map-home.js` | 59,153 | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` |
| `frontend/js/views-dragon-academy.js` | 172,135 | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` |
| `frontend/js/views-simulator.js` | 58,510 | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` |
| `frontend/js/views-world-stage.js` | 57,711 | `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` |
| `frontend/js/app.js` | 72,443 | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` |
| `frontend/js/api.js` | 33,461 | `E4FA09471593CB9DEC63AC1D5B14E25DAB0929C8BD88EF14892FF01956C1E0C8` |
| `backend/src/routes/vocabulary.js` | 7,671 | `AFD3EBB1E49107E5AD36AB423929A22E622689B2096B9400ED10244F60E52E1C` |
| `backend/src/models/VocabWord.js` | 546 | `83033C39ACEE98157048A774A5DDD56F6194FC249CB75189760A4F5EAF4B1763` |
| `backend/src/models/VocabProgress.js` | 554 | `D44F78C08DE5F0BF3FEF3FBF9C3EAB3EE5227ABF27859BEE8377D934367B0671` |

### Evidence/backups preserved
- Verification dirs `phase-2`…`phase-7` exist under `docs/stitch/dragon-academy/verification/`; Phase 6/7 backups present (`views-student.js.20261225-022013.bak`, `dragon-stitch.css.*.bak`, `views-reading.js.20261225-112109.bak`). None modified/moved by this preflight.

### Local content availability (read-only DB counts)
- `VocabWord` active count: **8** (Beginner 2, Intermediate 4, Advanced 2).
- Demo account (`student@lingrow.demo`, credentials never printed): `VocabProgress=8`, `mastered=8`, `xp=2517`.

---

## 3. Actual Vocabulary module architecture

### Identity / naming
- Route/module id: `vocabulary`
- App label: "Vocabulary Forest" (`frontend/js/app.js:504,549`); shell plain "Vocabulary" (`shell.js:77`), learn region (`shell.js:19`).
- Academy Map realm: "Vocabulary Library" (Stitch map `academy-map-desktop.html:310-321,520-526`); in-app map data region `vocab-forest` "Vocabulary Forest" → destination `vocabulary` (`views-dragon-academy.js:30-42`), progress card from `Api.vocab()` mastered counts (`:1619-1633,2413`).
- Level gate: Beginner module (`app.js:372` `vocabulary: 'Beginner'`).

### Renderer
- `frontend/js/views-student.js:548-1174` — `VIEW_RENDERERS['vocabulary'] = async (mount) => { ... }` (closure-local state: `currentStep`, `vocabData`, `allWords`, `dailyWords`, `wrongWords`, `sessionXPEarned`, `quizQuestions`, `assessmentResults`; next renderer `peer` starts ~1177).
- Sub-renderers: `renderStepperHTML` (`:578-601`), `renderVocabMain` (`:603-634`), `renderStep1Flashcards` (`:637-828`) incl. `renderFlashcardContent` (`:753-779`) and `showAutoAssessmentTransition` (`:781-825`), `renderStep2Assessment` (`:831-1010`), `renderStep3Spoken` (`:1013-1118`), `renderStep4Summary` (`:1121-1171`).

### CSS / assets
- `frontend/css/style.css:686-689` `.flashcard`; `:1694-1768` `.vocab-stepper-*`; `:1930+` `.vocab-transition-*`.
- `frontend/css/dragon-academy.css:2327-2367` `.flashcard-3d-*`, `.mastered-leaf-glow`.
- No `.da-vocabulary*` scope in `dragon-stitch.css`.
- Asset exists: `region_vocab_library.jpg` (1,309,892 B, verified in Stitch asset report; present in `docs/.../assets/` and `frontend/img/stitch/`).

---

## 4. Complete frontend learning flow (actual)

Classification key: **V**=implemented (prior/manual evidence), **NV**=implemented not browser-verified this preflight, **P**=partial, **M**=missing.

| Stage | Status | Evidence |
|---|---|---|
| Entry/load | NV | Renderer awaits `Api.vocab()` (180s cache) + `Api.dailyVocab()` (60s cache) with per-call `.catch` fallbacks (`views-student.js:559-572`); daily words from `/daily` else `allWords.slice(0,5)` (`:566-568`). **No loading UI** — previous mount content remains until first render. |
| Stepper | NV | 3 badges (Flashcards/Assessment/Speak It) + lines (`:578-601`); `aria-label` on wrapper div only, not a nav/list. |
| Flashcards (Step 1) | NV | Deck with prev/next, programmatic progress (`Word x of y`, `Read` count, % bar), flip via card click or Flip button, Listen = `SpeechOutput.speak(word + meaning)` (`:689,721-723`). Viewing all cards auto-triggers a 1.5s countdown modal then force-advances to Step 2 (`:661-665,781-825`); also explicit "Proceed to Assessment (+10 XP)" button when all read (`:691-694` — note: +10 XP text is UI copy; flashcard viewing itself awards no XP). |
| Word details | NV | Front: partOfSpeech pill, word, mastered pill. Back: POS + level pills, definition (`meaning`), example sentence (`example`), mastered glow (`:753-779`). No synonyms/antonyms/phonetics in this renderer (quiz builder knowledge bank may use them server-side). |
| Assessment (Step 2) | NV | `POST /vocabulary/quiz {wordIds}` generates varied questions (`:839-847`); loading text only (`:832-837`); empty-questions state with Back button (`:849-858`). MCQ options as buttons; click → `POST /vocabulary/assessment {wordId, selectedIndex, correctIndex, selectedOption, explanation}` (`:963-969`); correct/wrong styling + explanation; buttons disabled **after** answer recorded (`:921-934`); all-answered banner with score + session XP and Continue button (`:883-899`). |
| Speak It (Step 3) | NV | Targets wrong words else last 2 daily words (`:1014-1022`); mic button → `SpeechInput.start`; `onEnd` transcript → `POST /vocabulary/assessment {wordId, answerType:'spoken', spokenSentence}` (`:1095`); shows pass/needs-practice pill with score/XP + feedback (`:1101-1107`). No text fallback. Stop = tap mic again (`:1112`). |
| Summary (Step 4) | NV | Session XP (client-accumulated), mastered count from loaded `allWords`, words-to-revise pills, Review Deck / Go to Dashboard (`:1121-1171`). |
| Restart/resume | P (bug) | "Review Deck" resets only `currentStep` + `assessmentResults` (`:1162-1166`); `quizQuestions`, `sessionXPEarned`, `wrongWords` are **not** reset — re-answering the same quiz can re-award XP (see §8). No cross-visit resume (closure state recreated per entry). |
| Saved words/history | P | Persistence is server `VocabProgress.mastered/timesReviewed`; UI shows mastered pill + map progress. No dedicated history list in this renderer. `Api.reviewVocab` exists (`api.js:220`) but is not called by this block. Weak Words Lab is a separate module linked from header (`:612-627`). |
| Errors | P | Load failures silently degrade to empty lists; quiz-generation failure → empty state; assessment failure → `apiError(err)` toast (`:994-996,1108`). No retry buttons except empty-flashcard Refresh (full `setView` reload) and Back-to-Flashcards. |

Not present in this module: search, category/topic filters, difficulty selector (level gate is server-side), word list/browser, phonetic pronunciation guide (TTS only), synonym/antonym display cards, spaced-repetition scheduling.

---

## 5. API, backend and data contracts

### Client (`frontend/js/api.js:215-220`)
- `vocab(level?)` GET `/vocabulary` (cached 180s)
- `dailyVocab()` GET `/vocabulary/daily` (cached 60s)
- `generateVocabQuiz(wordIds)` POST `/vocabulary/quiz`
- `submitVocabAssessment(payload)` POST `/vocabulary/assessment` (invalidates vocab cache)
- `reviewVocab(id, known)` POST `/vocabulary/:id/review` (invalidates cache; unused by this renderer)

### Backend mount
`backend/src/app.js:137`: `/api/vocabulary` behind `requireAuth + requireOnboarded + requireModuleAccess('vocabulary')`.

### Routes (`backend/src/routes/vocabulary.js`, 197 lines)
- `GET /` (`:10-34`): students restricted to unlocked levels (`getUnlockedLevelsForLevel`); locked level → 403 `LEVEL_LOCKED`. Returns words merged with user progress (`mastered`, `timesReviewed`). **No `active` filter** — inactive words are included.
- `GET /daily` (`:37-58`): **no level gate**; samples 6 random words from **all** VocabWords (any level, incl. inactive) + builds quiz via `buildVocabQuiz`. Random shuffle on every uncached call (frontend 60s cache mitigates).
- `POST /quiz` (`:61-79`): auth only; loads requested ids else random 5; returns `{quizQuestions}` from `vocabQuizBuilder` (10 question types, knowledge bank for synonyms/antonyms/forms/misspellings/scenarios).
- `POST /assessment` (`:82-168`):
  - Spoken: contains-word (+20) + no-grammar-tip (+10) over base 70; pass ≥75 → XP **15**, fail → XP **5**; `timesReviewed++`, pass latches `mastered=true`; `awardXP` always; badge check ≥20 mastered (`:101-131`).
  - MCQ: correctness = client-supplied `selectedIndex === correctIndex` (or option match); correct → XP **10**, wrong → 0; `timesReviewed++`, correct latches mastered; `awardXP` only if correct (`:133-164`).
  - Level gate via `canAccess(user, word.level)` → 403 (`:90-96`).
- `POST /:id/review` (`:170-195`): `timesReviewed++`, known latches mastered, XP **5/2**, badge check. (Not used by vocabulary renderer.)

### Models
- `VocabWord`: `word`, `partOfSpeech` (default adjective), `meaning`, `example`, `level` enum required, `active` indexed.
- `VocabProgress`: `user+word` **unique index**, `timesReviewed`, `mastered` (latched true, never unset anywhere).
- `DailyWordAnswer`/`DailyWord` belong to the separate daily-challenge feature, **not** used by this renderer (despite the similar "daily" naming).

### XP / progression trace (vs Listening/Reading defects)
- **No double-award per call:** route calls `awardXP` once (assessment) and does **not** call `recordActivityCompletion`. The Listening double-award pattern is **absent** here.
- **Repeat-award risk (present):** every assessment/review call awards again. Frontend guards are partial: MCQ buttons disable only after the result returns (double-click during flight can double-submit); spoken has no in-flight lock; Step-4 restart does not clear the quiz, enabling re-answer farming. Backend has no attempt/idempotency record for vocabulary (only counters), so replay always pays.
- **Trust defect:** MCQ correctness trusts client-sent `correctIndex` — a forged correct index always earns XP/mastery. Fix requires backend change (out of frontend scope).
- Badge: `vocab_master` via `maybeAwardBadge` at mastered ≥20 (idempotent via UserBadge unique handling in progressService).

---

## 6. Stitch references and design direction

- Project: `LinGrow AI: Dragon Academy` (`projects/17402599972656584044`). 8 screen exports: dashboard/map/grammar/speaking-simulator (desktop+mobile). **No dedicated Vocabulary Library screen export.**
- Academy Map includes Vocabulary Library realm node (desktop `:310-321`, mobile equivalent) titled "Vocabulary Library", sidebar link `:183-185`, spine Grammar → Vocabulary → Speaking (`:280-282`).
- Asset: `region_vocab_library.jpg` exists locally (1200×896, passed checks) and in `frontend/img/stitch/` — unlike Listening/Reading missing artwork. A redesign *may* reference the existing local asset path already used by the map, but must not fetch remote artwork.
- Best synthesis references: Academy Map (realm cards), Grammar lesson (question structure), Listening/Reading Phase 6–7 DA patterns (hero + cards + states), flashcard deck as the signature interactive element.
- Do not copy prototype metrics/sample counts. Real counts available: 8 words, demo mastered 8/8 (report only actual API values in UI).

### Proposed visual direction (synthesis)
"Vocabulary Library / Forest" hero (emerald/teal DA-styled, existing local artwork optional), stepper as DA progress rail, flashcard as elevated 3D card with DA tokens, quiz options as DA selectable rows, Speak-It panel reusing mic patterns, summary stats from real response values only.

---

## 7. Functional and accessibility findings

| Severity | Finding | Evidence |
|---|---|---|
| High | Nav-away race: initial `await Promise.all` has no stale guard and no loading UI (previous view stays visible, then vocabulary overwrites mount even if user left). | `views-student.js:559-573` |
| High | Auto-transition countdown `setInterval` force-calls `currentStep=2; renderVocabMain()` after 1.5s with no nav-away check — can overwrite a different active route; interval also not cleared on unmount. | `:781-825` |
| High | Step 2 quiz fetch (`await generateVocabQuiz`) has no stale guard; late response writes into `area` of a non-current view. | `:839-848` |
| High | No in-flight guard on MCQ submit (buttons disable only post-response) → double-click double XP; spoken submit similarly unguarded. | `:953-997`, `:1090-1109` |
| Medium | Restart ("Review Deck") doesn't reset `quizQuestions`/`sessionXPEarned`/`wrongWords` → re-answer farming + wrong summary tallies. | `:1162-1166` |
| Medium | Flashcard flip is mouse/touch click on a `<div>` (no tabindex/keyboard handler, no role/button semantics despite Flip button existing as alternative). | `:681-683,715-719` |
| Medium | Auto-advance after 1.5s countdown gives users little time; modal has no `role=dialog`/focus management; Skip exists but focus isn't moved. | `:781-825` |
| Medium | No `aria-live` for quiz feedback, spoken status/result, stepper state; stepper wrapper is a plain div with `aria-label`. | `:578-601,938-944,1048-1052` |
| Medium | Decorative glyph strings render as mojibake-like symbols in some environments (file is valid UTF-8, 0 replacement chars — glyphs are intentional emoji/symbols that may not render everywhere). | throughout block (e.g. `:586,688,693,761,788,834`) |
| Medium | No reduced-motion handling for 3D card flip (`0.6s rotateY`) or stepper/progress transitions. | `dragon-academy.css:2336` |
| Low | Load errors silently fall back to empty (`.catch(() => [])`) — user can't distinguish "no words" from "API failed"; no retry except full reload. | `:560-572` |
| Low | Spoken step has no text fallback (speech-only, like legacy Listening). | `:1081-1114` |
| Low | Heavy inline styles; legacy pill/card classes mixed with DA-unaware markup. | throughout |

Responsive: stepper has a 600px rule (`style.css:1757-1768`); flashcard/quiz max-width 680px centered — needs 390px browser verification (button rows wrap; mastered pill + Weak Words button in header row may squeeze).

---

## 8. Existing bugs and risks

### Pre-existing (source-confirmed)
1. **XP farming:** repeatable assessment calls (no idempotency), in-flight double-click window, restart-doesn't-clear-quiz replay, spoken fail still pays +5.
2. **Client-trusted grading:** `correctIndex` from client decides correctness/XP server-side.
3. **Level-gate inconsistencies:** `GET /daily` and `POST /quiz` ignore level locks; `active=false` words still served by all endpoints.
4. **Races:** initial load, countdown auto-advance, quiz generation (above).
5. **Mastery latch:** `mastered` can never become false; `timesReviewed` inflates on every replay.
6. **Random daily set:** reshuffles per uncached call (words change under the user on refresh).

### Redesign risks
- `views-student.js` is a 6,389-line shared file containing Phases 3 (grammar) and 6 (listening is in student file? Listening block is in views-student.js) — edits must be confined to lines ~548–1174 with byte-level preservation elsewhere (verify via backup diff).
- Must preserve payloads exactly, incl. the (flawed) `correctIndex` field — fixing trust requires backend scope.
- SpeechInput lifecycle + countdown interval cleanup on nav-away.
- Cached `Api.vocab/daily` (60–180s) can mask fresh data during verification (note in test plan: reload/invalidate).

---

## 9. Recommended exact implementation scope

### Recommended (smallest safe, pending approval)
1. **`frontend/js/views-student.js` — vocabulary block only (~548–1174)**
   - Why: sole Vocabulary renderer.
   - Changes: add `da-vocabulary` wrapper/hooks; loading state for initial load + quiz generation; generation/stale guard for initial load, quiz fetch, and the countdown auto-advance (clear interval on nav/step change; require explicit user action or guard the advance); single-flight guards for MCQ and spoken submits (disable during flight); fix restart to reset quiz/session state **client-side** (clears `quizQuestions`, `sessionXPEarned`, `wrongWords`, `assessmentResults`); keyboard-operable flashcard (button semantics/Enter-Space alongside existing Flip button); `aria-live` status/feedback regions; remove/neutralize garbled decorative glyphs in touched strings; preserve every API call/payload and step semantics.
   - Must remain untouched: all other renderers/blocks in the file (incl. Phase 6 Listening), route key `vocabulary`, API contracts.
2. **`frontend/css/dragon-stitch.css` — append-only Phase 8 block**
   - `.da-vocabulary*` scoped styles (hero, stepper, flashcard, quiz options, spoken panel, summary, skeletons/states, focus-visible, responsive, reduced-motion). No Phase 1–7 edits.

### Must remain untouched
- `backend/**` (incl. vocabulary route/quiz builder/models) — trust/idempotency/level-gate defects documented, not fixed here.
- `frontend/js/api.js`, `app.js`, `shell.js`, `index.html`, `speech.js`, `mic-ui.js`, `turn-ui.js`, other view files, `style.css`/`dragon-academy.css` (legacy vocab/flashcard/stepper classes stay; DA block overrides under scope), tests/deps/lockfiles.

### Cannot safely fix within this scope
- Server trusting `correctIndex`; backend replay/idempotency; `/daily`+`/quiz` level-gate gaps; `active` filtering; mastery-unlatch semantics; daily-set reshuffle semantics. All backend changes.

---

## 10. Browser and automated verification plan

### Static/automated
- `node --check frontend/js/views-student.js`; `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css`.
- Existing tests: `gate3bModuleGates.test.js` (vocabulary gates), plus full backend suite if practical (no backend changes).

### Real data availability
- Local DB has 8 words / demo progress exists — real feed/flashcard/quiz-generation verification is possible with **read-only GETs**. A real MCQ submit awards +10 XP (if correct chosen) and increments `timesReviewed`; a spoken submit awards +15/+5. **Request explicit approval for at most one real MCQ submit** (expected: +10 XP if answered correctly as rendered), with before/after XP + VocabProgress counts/delta reported. Spoken step: verify UI/unsupported-mic path only (no real mic), or one mocked-speech submit clearly labeled.

### Browser matrix
- 1440/768/390 × light/dark screenshots (flashcards, quiz, spoken, summary states as reachable).
- Keyboard: flashcard flip via keyboard, option selection, focus-visible; reduced-motion (flip transition suppressed).
- Loading/empty/error states (controlled mocks for error; real empty not available since words exist — label mocks).
- Nav-away race: delayed initial load + countdown auto-advance, then navigate away and assert destination unchanged.
- Duplicate-submit: rapid double-click MCQ during delayed (mocked) assessment → exactly 1 request; restart-state reset check.
- No console/page errors; no unintended XP beyond the single approved real submit (if approved).

---

## 11. Backup and rollback plan

- Before edits: copy `views-student.js` + `dragon-stitch.css` to `docs/stitch/dragon-academy/verification/phase-8/` with timestamp suffix (whole-file backups because views-student.js is shared).
- Rollback: restore both backups; rerun `node --check` + targeted tests; confirm Phase 1–7 hashes unchanged.
- Do not touch unrelated uncommitted files.

---

## 12. Outstanding decisions requiring user approval

1. Approve scope: **`frontend/js/views-student.js` vocabulary block (548–1174) only** + **append-only `.da-vocabulary*` in `dragon-stitch.css`**.
2. Approve frontend fixes within scope: stale-render guards (incl. countdown), single-flight MCQ/spoken guards, restart state reset, keyboard-operable flashcard, aria-live regions, loading/error states.
3. Confirm **backend defects stay out of scope** (client-trusted `correctIndex`, replay XP farming at API level, `/daily`+`/quiz` gate gaps, inactive-word serving) — documented as known limitations.
4. Approve verification impact: prefer **zero** real submits; if one real MCQ submit is approved, expected delta (+10 XP on correct answer, `timesReviewed+1` on that word) will be reported before/after. Spoken verified via UI/mocked paths only.
5. Approve design synthesis (no dedicated Stitch Vocabulary screen; local `region_vocab_library.jpg` may be referenced via existing local path or omitted — no remote artwork, no fake counts/metrics; UI shows only real API values).
6. Approve replacing garbled decorative glyphs in the vocabulary block with clean text/icons as part of the redesign (text-only).

**PHASE 8 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL.**
