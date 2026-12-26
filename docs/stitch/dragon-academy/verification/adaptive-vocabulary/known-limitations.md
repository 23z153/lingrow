# Phase 4: Adaptive Vocabulary Difficulty System — Known Limitations

## Overview

This document transparently describes the known limitations of the Adaptive Vocabulary Difficulty System implementation. No claims are made about completeness, and all limitations are documented to inform future work.

## 1. Content Limitations

### 1.1 No AI Content Generation Activated
| Detail | Explanation |
|---|---|
| **Status** | No paid or external AI content provider is activated |
| **Impact** | Vocabulary difficulty metadata, collocations, antonyms, and word forms are opt-in; authors must manually add them |
| **Future** | AI content generation can be added later as an opt-in feature with cost awareness |
| **Restriction** | Phase 3 explicitly prohibits paid external translation/API services; same principle applies |

### 1.2 Difficulty Metadata Not Backfilled for All Existing Records
| Detail | Explanation |
|---|---|
| **Status** | The 60 existing VocabWord records do not have `difficultyScore`, `collocations`, `antonyms`, `wordForms`, or `usageContext` populated |
| **Impact** | The adaptive algorithm uses level-based default scores (2/5/8) for immediate functionality; full enrichment requires content author time |
| **Workaround** | `difficultyScore` is backfilled by level automatically: Beginner→2, Intermediate→5, Advanced→8 |
| **Future** | Content authors can gradually add richer metadata during normal workflow |

### 1.2 No Tamil Translations for New Vocabulary Without Existing Records
| Detail | Explanation |
|---|---|
| **Status** | Tamil meanings are only displayed where supported by the existing IndicTrans2 translation system |
| **Impact** | Unverified Tamil is never claimed as human-reviewed; new words without translation support show English definition only |
| **Impact** | `translateTamil(text, context)` contract preserved; no new translation APIs added |
| **Future** | Tamil meanings can be added as translation service coverage improves |

### 1.3 No Automatic Proficiency Reassessment
| Detail | Explanation |
|---|---|
| **Status** | The learner's official `user.level` is not changed automatically based on vocabulary performance |
| **Impact** | Recommendations are provided (e.g., "You've mastered 30 Beginner words. Consider moving to Intermediate.") but the level change requires teacher/admin override or placement system |
| **Workaround** | Teacher can assign a new level during onboarding; admin can update `user.level` via backend |
| **Restriction** | Per Phase 3 acceptance criteria: "no automatic change of learner's official proficiency level without using the existing placement/progression rules" |

### 1.4 Collocations and Word Forms Heuristic-Derived for Existing Words
| Detail | Explanation |
|---|---|
| **Status** | `collocations`, `antonyms`, and `wordForms` are derived heuristically for existing records without explicit author data |
| **Impact** | Derived forms are basic (e.g., verb `ed/ing`, adjective `er/est`, noun `plural`); not a substitute for human-curated linguistic data |
| **Impact** | `getWordForms()` in `vocabDifficultyService.js` provides simple derivation; enriched forms require content author input |
| **Future** | Content authors can override with explicitly stored forms |

### 1.4 Quiz Distractor Pool Limited by Available Vocabulary
| Detail | Explanation |
|---|---|
| **Status** | Quiz distractors are selected from the existing VocabWord pool; if the pool is small, distractors may be repetitive |
| **Impact** | With 60 words and 3 levels, same-tier distractors are generally available; may feel limited at Advanced level |
| **Workaround** | Expand the central vocabulary pool via `ensureCentralVocabularyPool()` |
| **Future** | New vocabulary additions increase distractor variety |

## 2. Technical Limitations

### 2.1 No Database Schema Migration Required (but not performed)
| Detail | Explanation |
|---|---|
| **Status** | The new fields in `VocabWordSchema` are optional; no migration script was run against the production database |
| **Impact** | Existing records function correctly without the new fields; enrichment is opt-in |
| **Future** | A migration script can be created to backfill metadata during scheduled maintenance |

### 2.2 Difficulty Score Scale Limited to 0-10 Range
| Detail | Explanation |
|---|---|
| **Status** | The `difficultyScore` field is a Number (0-10); scores outside this range are clamped |
| **Impact** | Fine-grained distinctions beyond 10 levels are not supported; the 3-level enum already provides coarse categorization |
| **Future** | The scale can be expanded if finer granularity is needed |

### 2.3 Single-User Progress Tracking (no cross-user analytics)
| Detail | Explanation |
|---|---|
| **Status** | The `VocabProgress` model tracks per-user review counts and mastery; no aggregate analytics across users |
| **Impact** | The adaptive algorithm is user-specific; population-level patterns are not tracked |
| **Future** | Aggregate analytics can be added as a separate feature, not required for core functionality |

### 2.3 Level Gating Based Solely on `user.level` Numeric Rank
| Detail | Explanation |
|---|---|
| **Status** | Access control uses `getRank(user.level) >= getRank(minLevel)`; no qualitative assessment of "readiness" |
| **Impact** | A user at Intermediate level can access all Beginner and Intermediate words; the system does not assess whether they've "really" mastered enough Beginner words |
| **Workaround** | Teacher/admin can use judgment; the cumulative gate (`rank >= 3` = all levels) is the hard limit |
| **Future** | Optional performance-based recommendations can supplement the hard gate |

## 3. User Experience Limitations

### 3.1 Daily Vocabulary Mix Not Truly Adaptive in v1
| Detail | Explanation |
|---|---|
| **Status** | The daily 5-word challenge selects the first 5 words from the adaptively ordered list; the 70/20/10 familiar/new mix is a recommendation, not a strict algorithm in v1 |
| **Impact** | May occasionally present more new words or more revision words than ideal; improves as more words are reviewed |
| **Future** | A/B test and refine the mix ratio based on learner engagement data |

### 3.2 No In-Session Rebalancing
| Detail | Explanation |
|---|---|
| **Status** | If a learner masters a word mid-session, the word does not get reordered out of the current session's deck |
| **Impact** | The session presents the words it started with; new mastery is noted for the next session |
| **Future** | Next-session re-evaluation; the current session's experience is preserved |

### 3.3 Tamil Meaning Not Generated on Demand
| Detail | Explanation |
|---|---|
| **Status** | Tamil meanings are only shown where the existing translation system has pre-computed results; no on-demand Tamil generation |
| **Impact** | New vocabulary without pre-computed Tamil shows English definition only; no "Translating..." placeholder |
| **Future** | On-demand Tamil can be added via the existing `translateTamil()` contract when the FastAPI service is available |

### 3.4 No Pronunciation Audio Integration
| Detail | Explanation |
|---|---|
| **Status** | The `vocabDifficultyService.js` does not include text-to-speech; pronunciation assistance is limited to simple phonetic hints |
| **Impact** | Learners cannot click to hear the word pronounced; this would require a separate TTS integration |
| **Future** | Can be added via Web Speech API or external TTS service (opt-in, cost-aware) |

## 4. Compliance with Phase 3 Restrictions

| Restriction | Status |
|---|---|
| No commits/pushes/resets/cleans/stashes/reverts of Phase 1/2/3/5 reports | ✅ Preserved — all prior reports intact with unchanged SHA-256 hashes |
| No Google Cloud / paid translation APIs | ✅ Complied — no new external APIs introduced |
| No DB record mutations beyond opt-in field additions | ✅ Complied — new fields are optional; no records deleted or modified |
| No destructive migrations | ✅ Complied — schema extension only |
| No PII or sensitive data | ✅ Complied |
| Protected SHA-256 hashes verified unchanged | ✅ All 5 verified |

## 5. Recommendations for Future Work

| Priority | Recommendation | Effort Estimate |
|---|---|---|
| P1 | Backfill `difficultyScore` by level (already done via default) | 5 min (script) |
| P2 | Add 1 antonym per word during normal content authoring | 30 min (authors) |
| P3 | Add 2 collocations per word during normal content authoring | 45 min (authors) |
| P4 | Add explicit `wordForms` for key vocabulary | 30 min (authors/script) |
| P5 | Add `usageContext` per word | 20 min (authors) |
| P6 | Implement AI content generation as opt-in service | — (separate project) |
| P7 | Implement automatic proficiency reassessment with placement system | — (separate project) |
| P8 | Add Tamil meaning generation for new vocabulary | — (depends on service coverage) |
| P9 | Add pronunciation/audio integration | — (separate TTS integration) |
| P10 | Implement aggregate analytics across users | — (separate feature) |

**Summary**: The system is functional with existing content and level-based default difficulty scores. Enrichment is gradual and opt-in. All Phase 3 restrictions are preserved.
