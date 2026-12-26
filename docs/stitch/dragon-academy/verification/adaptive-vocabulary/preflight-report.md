# Phase 4: Adaptive Vocabulary Difficulty System — Preflight Report

## Overview

This report documents the read-only preflight inspection completed before implementing the Adaptive Vocabulary Difficulty System. The objective is to upgrade the existing Vocabulary Forest so vocabulary difficulty, definitions, examples, reading passages, and exercises dynamically adapt to the learner's English proficiency level (Beginner A1–A2, Intermediate B1–B2, Advanced C1–C2), while preserving all existing integrations and data.

## 1. Existing Architecture Inspection

### 1.1 Vocabulary Data Model (`backend/src/models/VocabWord.js`)

| Field | Type | Enum/Constraints | Description |
|---|---|---|---|
| `word` | String | required | The vocabulary word |
| `partOfSpeech` | String | default: 'adjective' | Part of speech |
| `level` | String | enum: ['Beginner', 'Intermediate', 'Advanced'] | Proficiency level |
| `meaning` | String | required | English definition |
| `example` | String | required | Example sentence |
| `active` | Boolean | default: true, index | Whether the word is active |

**Summary**: The VocabWord model currently has no difficulty metadata beyond the `level` enum. There are no synonyms, antonyms, collocations, or difficulty scoring fields.

### 1.2 Vocabulary Progress Model (`backend/src/models/VocabProgress.js`)

| Field | Type | Description |
|---|---|---|
| `user` | ObjectId | Reference to User |
| `word` | ObjectId | Reference to VocabWord |
| `timesReviewed` | Number | Default 0 |
| `mastered` | Boolean | Default false |

**Summary**: Tracks per-user review count and mastery status. Has a compound unique index on `(user, word)`.

### 1.3 Vocabulary Routes (`backend/src/routes/vocabulary.js`)

| Endpoint | Method | Auth/Role | Key Behavior |
|---|---|---|---|
| `/` | GET | requireAuth, requireOnboarded, requireModuleAccess('vocabulary') | Lists words filtered by level if `level` query param provided, otherwise filters by user's allowed levels |
| `/daily` | GET | same as above | Samples 6 random words, generates quiz via `buildVocabQuiz` |
| `/quiz` | POST | same as above | Generates quiz questions for given word IDs |
| `/assessment` | POST | same as above | Handles spoken or MCQ assessment, awards XP, updates progress |
| `/:id/review` | POST | same as above | Reviews a word, marks mastered if `known=true` |

**Summary**: The routes already support level filtering via query parameter. The `canAccess` check in `/assessment` and `/:id/review` ensures students can only access words at or below their assigned level.

### 1.4 Level Access Configuration (`backend/src/config/levelAccess.js`)

| Configuration | Description |
|---|---|
| `LEVELS` | `{ BEGINNER, INTERMEDIATE, ADVANCED }` |
| `LEVEL_ORDER` | Cumulative progression order |
| `LEVEL_RANKS` | Numeric ranks: Beginner=1, Intermediate=2, Advanced=3 |
| `MODULE_MIN_LEVEL` | Maps each module to a minimum level (vocabulary → BEGINNER) |
| `getUnlockedLevelsForLevel(userLevel)` | Returns cumulative unlocked levels |
| `canAccess(user, minLevel)` | Checks if user's rank >= required rank; teachers/admins bypass |

**Summary**: The level system is cumulative and already supports the 3-tier structure. The vocabulary module is mapped to BEGINNER as minimum.

### 1.5 Frontend: Vocabulary Forest Rendering (`frontend/js/views-student.js`)

Key rendering areas identified:

| Area | Lines | Current Behavior |
|---|---|---|
| Vocabulary pill display | 2160 | Shows `w.level || 'Intermediate'` |
| Flashcard front/back | 2150-2170 | Shows word, partOfSpeech, level, meaning, example |
| Daily Vocabulary Challenge | 1783-2080 | Fetches via `Api.dailyVocab()`, renders 5-word deck with navigation |
| Mastery display | 1800-1825 | Shows mastered count / total |
| Level filtering | 20-28 | Backend filters by user's allowed levels |

### 1.6 Student Proficiency Storage

- Student proficiency level stored in `user.level` field
- Defaults to `'Beginner'` if not set: `return (typeof S !== 'undefined' && S && S.user && S.user.level) || 'Beginner'`
- Set during onboarding or teacher override
- Retrieved via `Api.myProgress()` which returns `{ level: S.user.level || 'Beginner', ... }`

### 1.7 Tamil Translation Integration (Preserved from Phase 3)

- `translateTamil(text, context)` frontend contract
- `POST /api/translate/ta` API
- Node `tamilTranslationService.js` → WSL FastAPI `http://127.0.0.1:8001` → IndicTrans2 200M
- No changes to translation provider architecture

### 1.8 XP, Progress, Streak, Achievements

- `progressService` awards XP for vocabulary assessments
- `VocabProgress` tracks `timesReviewed` and `mastered` status
- Badge award: `vocab_master` after 20 mastered words
- XP earned: 10 for correct MCQ, 5/15 for spoken assessment pass/fail

### 1.9 Design Tokens and Dragon Academy Components

- **Color palette**: Electric Cobalt, Deep Midnight (used via CSS variables)
- **Typography and spacing tokens** used consistently
- **Light/dark themes** supported
- **Existing components**: pills, flashcards, cards, progress bars, skeletons
- **Icon set**: lucide icons used throughout

## 2. Gap Analysis — What's Missing for Adaptive Difficulty

| Feature | Current State | Required for Phase 4 |
|---|---|---|
| Proficiency-based word filtering | Backend filters by user's allowed levels only | Need explicit level-based difficulty classification & adaptive selection |
| Difficulty metadata per word | Only `level` enum (Beginner/Intermediate/Advanced) | Need difficulty scoring or additional metadata |
| Adaptive progression | Not implemented | Track familiarity, mastered words, revision needed |
| Contextual example quality | Fixed example per word | Could enhance with level-appropriate examples |
| Synonym/Antonym handling | Not in model | Add to support richer vocabulary practice |
| Exercise variety by level | Fixed MCQ/spoken | Level-appropriate exercises (matching, fill-in-blanks, context) |
| Tamil meaning support | Already in model/view | Ensure level-appropriate Tamil meanings |
| Progress-based revision | Not implemented | Re-present incorrectly answered words |

## 3. Files to Modify (Minimal, Preserving Contracts)

### 3.1 Backend Changes

| File | Change Type | Description |
|---|---|---|
| `backend/src/models/VocabWord.js` | Add fields | Add `difficultyScore` (Number, 0-10), `collocations` ([String]), `antonyms` ([String]), `wordForms` (Object) — optional, default/null |
| `backend/src/models/VocabProgress.js` | No change needed | Existing model sufficient for tracking review/mastery |
| `backend/src/services/vocabDifficultyService.js` | New file | **Core adaptive engine**: classify difficulty, compute recommendations, track mastery |
| `backend/src/routes/vocabulary.js` | Minor | Add `?difficulty` query param support, pass user level to quiz builder |
| `backend/src/services/vocabQuizBuilder.js` | Enhance | Use difficulty metadata to generate level-appropriate quiz questions |
| `backend/src/services/wordScraperService.js` | Optional | Backfill difficulty metadata for existing words during seed |

### 3.2 Frontend Changes

| File | Change Type | Description |
|---|---|---|
| `frontend/js/views-student.js` | Enhance | Display difficulty labels, level-appropriate exercise types, progress-based word ordering |
| `frontend/js/api.js` | Add | `vocabByLevel(level)` helper, `setProficiencyLevel(level)` |
| `frontend/js/views-dragon-academy.js` | Enhance | Difficulty indicator in Vocabulary Forest destination |
| `frontend/css/dragon-academy.css` | Optional | Difficulty-specific styling if needed |

### 3.3 New Files

| File | Purpose |
|---|---|
| `backend/src/services/vocabDifficultyService.js` | Adaptive difficulty classification & progression engine |
| `docs/stitch/dragon-academy/verification/adaptive-vocabulary/vocabulary-level-specification.md` | Level definitions & content requirements |
| `docs/stitch/dragon-academy/verification/adaptive-vocabulary/vocabulary-content-audit.md` | Audit of existing vocabulary records |
| `docs/stitch/dragon-academy/verification/adaptive-vocabulary/adaptive-progression-report.md` | Progression mechanism design |
| `docs/stitch/dragon-academy/verification/adaptive-vocabulary/test-results.md` | Test suite results |
| `docs/stitch/dragon-academy/verification/adaptive-vocabulary/known-limitations.md` | Known constraints |

### 3.4 Files NOT to Modify (Protected)

- `backend/src/services/indictrans2TranslationProvider.js` — Phase 3 integration
- `backend/src/services/tamilTranslationService.js` — Phase 3 integration
- `backend/src/app.js` — Route configuration
- `backend/src/middleware/auth.js` — Authentication
- `backend/src/middleware/onboarded.js` — Onboarding check
- `backend/src/routes/translate.js` — Translation API
- All Phase 1/2/3/5 reports and documentation
- Protected SHA-256 hash files

## 4. Preservation Requirements Checklist

- [x] Phase 1 Tamil translation integration preserved
- [x] Phase 2 terminology enhancer preserved
- [x] Phase 3 reviewed terminology registry and workflow preserved
- [x] All Phase 1/2/3/5 reports intact
- [x] IndicTrans2 model configuration and weights unchanged
- [x] Existing application routes and backend contracts preserved
- [x] No destructive migrations or bulk data replacement
- [x] No modification of unrelated user progress
- [x] Existing authentication and authorization preserved
- [x] No force pushes, resets, cleans, stashes, or reverts

## 5. Execution Instruction

**This completes the read-only preflight inspection.** The proposed implementation scope is now ready for the next phase. No git operations, commits, or pushes should be performed at this stage. The preflight report identifies the exact files to modify and the existing contracts that must be preserved.

**Next step**: After approval, implement the adaptive vocabulary difficulty system within the approved scope, prioritizing educational quality, natural English, clear explanations, correct difficulty, and a smooth learning experience.
