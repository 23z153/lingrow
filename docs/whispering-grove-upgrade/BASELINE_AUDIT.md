# BASELINE AUDIT — Whispering Grove (Idioms & Phrasal Grove)

Date: 2026-12-21
Branch: `security/phase9-staging-operational-readiness`
HEAD at start: `36b1942` (working tree clean)
Workspace: `C:\Users\HP\Downloads\lingrow-ai-updated (1)`

## 1. Files inspected

| Area | File |
|---|---|
| Frontend view | `frontend/js/views-idioms.js` (997 lines) |
| Styles | `frontend/css/style.css` (shared tokens only; no idiom-specific CSS existed) |
| API client | `frontend/js/api.js` (idioms methods, cache helpers) |
| Shell / routing | `frontend/index.html`, `frontend/js/app.js` |
| Speech | `frontend/js/speech.js` (`SpeechInput` / `SpeechOutput`) |
| Routes | `backend/src/routes/idioms.js` |
| Models | `backend/src/models/IdiomPhrase.js`, `backend/src/models/IdiomProgress.js` |
| Seed content | `backend/src/seedIdioms.js` (16 expressions) |
| Access control | `backend/src/config/levelAccess.js`, `backend/src/app.js` (mount) |
| AI infrastructure | `backend/src/services/twoModelPipeline.js`, `backend/src/services/ollamaService` / `ollamaClient.js`, `backend/src/services/llmService.js` |
| Tests | `backend/tests/idioms.test.js` (7 tests), `backend/tests/setup.js`, `backend/vitest.config.mjs` |

## 2. Baseline architecture (preserved)

- Node.js + Express, MongoDB + Mongoose, vanilla JS frontend (no framework).
- Module mounted behind `requireAuth`, `requireOnboarded`, `requireModuleAccess('idioms')` (`backend/src/app.js:147`).
- `IdiomPhrase`: expression metadata + three stage payloads (`stage1_discover`, `stage2_understand`, `stage3_use`).
- `IdiomProgress`: unique `(user, expression)` index, legacy `mastery` (new/familiar/mastered), attempts, stage flags, `nextReviewDate`, per-attempt `history`.
- Endpoints: `GET /stats`, `GET /grouped-verbs`, `GET /`, `GET /:id`, `POST /:id/stage2-understand`, `POST /:id/stage3-use`.
- XP: stage 2 +10 on a correct MCQ; stage 3 `20 + score*10` on a pass. `awardXP` + `maybeAwardBadge` reused.
- Stage 3 composite scoring preserved: fill 30% / rewrite 40% / speech 30%, pass at 60.
- 16 seeded expressions (7 idioms, 9 phrasal verbs), no `Daily Life & Social` entries.

## 3. Defects and gaps found in the baseline

| # | Finding | Severity | Resolution |
|---|---|---|---|
| 1 | Empty fill-in answer was graded **correct** (`normalizeText('')` is included in every string) | High (false XP) | Fixed: empty answers are never correct; fully-empty submissions are rejected with 400 |
| 2 | Stage 2 XP awarded on **every** repeated correct answer (XP farming) | High | Fixed: XP only on the first pass (idempotent); verified live (10 XP then 0) |
| 3 | `SpeechInput.start(onResult, onError)` used the **old positional API**; current API is `start({ onResult, onEnd, onError })` | High (mic broken) | Fixed in the rewrite |
| 4 | `GET /api/idioms/:id` returned the full document including **answer keys** and distractor rationales | Medium | Fixed: grading keys stripped; returned only by grading endpoints |
| 5 | Any stage could be opened from the stepper without completing earlier stages | Medium | Fixed: compact tracker with locked states |
| 6 | Search re-rendered the **entire view** (and refocused) on every keystroke | Medium | Fixed: debounced (180 ms) local filtering that updates only the grid |
| 7 | No request cancellation; rapid expression switching could render a stale response | Medium | Fixed: AbortController per detail/conversation request |
| 8 | No mastery states beyond 3 legacy values and no review exercise (Stage 4 was a static summary) | Medium | Fixed: 5-state SRS + server-graded recall challenge |
| 9 | Seed inserted content only when the collection was empty, so new expressions never reached existing databases | Medium | Fixed: idempotent insert-missing seeding |
| 10 | UI used many one-off inline styles, no dedicated stylesheet, no reduced-motion support | Low | Fixed: scoped `frontend/css/idioms.css` design system |

## 4. Baseline test inventory

- Idioms suite: 7 tests, all passing.
- Whole backend suite (before this upgrade, derived by subtracting the 39 tests added here from the final run): **49 files / 447 tests**.
- Known flake: `tests/discover.test.js > Duplicate (sourceType, externalId) video creation is rejected with 409` (passes in isolation; unrelated to the Grove).

## 5. Backup

- File: `C:\Users\HP\Downloads\lingrow-workspace-backup-20261221-134931.tar.gz`
- Size: 9.8 MB, 1,835 entries (whole workspace incl. `.git`, excluding `node_modules`)
- SHA256: `23DA44A50607867CC38160B987660952AA4DC99B6CBD95E9C1ADDFB9CD806D4A`
- Integrity: archive listing read back successfully (`tar -tzf`).
