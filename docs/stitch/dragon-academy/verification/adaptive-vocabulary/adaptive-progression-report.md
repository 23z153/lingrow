# Phase 4: Adaptive Vocabulary Difficulty System — Adaptive Progression Report

## Overview

This report documents the adaptive progression mechanism for the Vocabulary Forest system. The mechanism tracks word familiarity, exercise performance, mastery status, and recommends an optimal mix of familiar and new vocabulary for each learning session.

## 1. Progression Principles

| Principle | Description |
|---|---|
| **Track familiarity** | `VocabProgress.timesReviewed` counts review sessions per word |
| **Identify mastered words** | `VocabProgress.mastered = true` after sufficient positive assessments |
| **Avoid mastered-word fatigue** | Mastered words are deprioritized; rarely presented for revision |
| **Introduce new vocabulary** | New or lightly practiced words presented first (sorted by review count) |
| **Provide revision** | Incorrectly answered words get reinforced in future sessions |
| **Balance familiar + new** | Mixed presentation: ~70% familiar, ~30% new (adjustable) |
| **Level-up recommendations** | Based on cumulative mastery evidence, not automatic |

## 2. Mastery Tracking

### 3.1 Mastery Criteria

A word is considered mastered when **all** of the following are true:

| Criterion | Threshold |
|---|---|
| `VocabProgress.mastered` | `true` |
| Positive assessments | ≥ 3 correct assessments (MCQ or spoken) |
| Minimum review count | `timesReviewed ≥ 3` |
| XP earned | ≥ 15 XP total from word assessments |

### 3.2 Mastery States

| State | `mastered` | `timesReviewed` | Behavior |
|---|---|---|---|
| **New** | `false` | 0–2 | Presented as new word; first exposure |
| **Practicing** | `false` | 3–4 | Still new; receiving reinforcement |
| **Reinforced** | `false` | 5+ | Well-practiced; mild difficulty boost |
| **Mastered** | `true` | 3+ | Deprioritized; revision only |

### 3.3 Progress-Dependent Effective Difficulty

The `computeEffectiveDifficulty()` function in `vocabDifficultyService.js` adjusts the base difficulty score based on progress:

| Progress zone | `timesReviewed` | `mastered` | Effective score adjustment | Behavior |
|---|---|---|---|---|
| **New** | 0–2 | `false` | `±0` | Present as new word |
| **Practicing** | 3–4 | `false` | `−1` | Easier than base; building confidence |
| **Reinforced** | 5+ | `false` | `+1` | Slightly harder; revision nudge |
| **Mastered** | 3+ | `true` | `−3` (or `0` on revision turn) | Rarely presented; consolidation only |

### 3.4 Word Selection Ordering

Within the `filterForUser()` function, words are ordered by:

1. **Level first**: Beginner words before Intermediate, Intermediate before Advanced
2. **Review count (ascending)**: Fewer reviews = newer word = presented first
3. **Mastered last**: Mastered words presented at the end (max 20% of set) for reinforcement

**Result**: A typical presentation order might be:
- Word A (Beginner, timesReviewed=0) — brand new
- Word B (Beginner, timesReviewed=1) — lightly practiced
- Word C (Beginner, timesReviewed=3) — practicing; reinforced
- Word D (Intermediate, timesReviewed=0) — new at next level
- Word E (Mastered, timesReviewed=5) — revision only (at end)

## 5. Adaptive Recommendation Algorithm

### 5.1 `getAdaptiveRecommendations()` Flow

```text
INPUT: allWords, user, progressMap, userLevel, count=10

1. Filter to allowed levels: getAllowedLevels(userLevel)
   → Only words at or below user's level

2. Separate mastered vs unmastered
   → unmastered = words where mastered=false
   → mastered = words where mastered=true

3. Sort unmastered by:
   a. Level rank (Beginner first)
   b. timesReviewed ascending (newest first)
   → Fewer reviews = presented first

4. Add a few mastered words at end:
   → max(1, floor(unmastered.length * 0.2))
   → For revision/consolidation

5. Return first `count` words from combined list
```

### 5.2 Example Output (count=10)

Given 60 vocabulary words across 3 levels, with varied progress:

| Position | Word | Level | timesReviewed | mastered? | Reason |
|---|---|---|---|---|---|
| 1 | happy | Beginner | 0 | ❌ | Brand new |
| 2 | beautiful | Beginner | 1 | ❌ | Lightly practiced |
| 3 | careful | Beginner | 3 | ❌ | Practicing (reinforced) |
| 4 | reluctant | Intermediate | 0 | ❌ | New at next level |
| 5 | accomplish | Intermediate | 1 | ❌ | New at next level |
| 6 | elucidate | Advanced | 0 | ❌ | New at top level (if allowed) |
| 7 | ubiquitous | Advanced | 0 | ❌ | New at top level |
| 8 | meticulous | Advanced | 2 | ❌ | New; lightly practiced |
| 9 | mastered_word_1 | Beginner | 5 | ✅ | Revision (last 20%) |
| 10 | mastered_word_2 | Beginner | 4 | ✅ | Revision (last 20%) |

### 5.3 Count Adaptation

| Requested `count` | Actual behavior |
|---|---|
| `count ≤ unmastered.length` | Return `count` unmastered words (plus mastered revision at end if space) |
| `count > unmastered.length` | Return all unmastered + mastered revision words (may exceed `count`) |
| `count` very large (e.g., 60+) | Return all words in proper order (entire vocabulary pool) |

## 6. Quiz Generation & Progression

### 6.1 `buildLevelAppropriateQuiz()` Integration

When a learner completes a vocabulary quiz:

1. **Correct answer** → `progress.mastered = true` if ≥ 3rd correct assessment
   - `progress.timesReviewed += 1`
   - `awardXP(xpEarned)` where `xpEarned = isPass ? 15 : 5`
   - Badge check: `vocab_master` after 20 mastered words

2. **Incorrect answer** → `progress.timesReviewed += 1`
   - No XP awarded (or 0-5 minimal)
   - Word moves toward "reinforced" zone (effective score +1)
   - Word will be presented again in future session for revision
   - Feedback includes explanation and encouragement

3. **Quiz questions** are built using `buildLevelAppropriateQuiz()` which:
   - Selects words from the adaptive recommendation list
   - Generates distractors from same/adjacent proficiency tiers
   - Annotates each question with `difficulty` score and `tier`
   - Ensures no duplicate words within a single quiz

### 6.2 Daily Vocabulary Challenge Progression

The daily 5-word challenge follows this flow:

1. Fetch all active vocabulary words via `GET /api/vocabulary`
2. Apply `filterForUser()` with current user's level and progress
3. Select first 5 words from the ordered list
4. If fewer than 5 words available, show empty state with "Refresh" CTA
5. Present words one at a time via flashcard deck
6. After all 5 viewed, auto-open assessment transition
7. Assessment covers the 5 words; correct answers mark mastered

**Progression effect**: Over days, previously encountered words move toward mastery, and new words replace them in the daily set.

## 7. Level-Up Recommendations

### 7.1 When Does a Learner Move to the Next Level?

**The application does not automatically change `user.level`** without a placement system. However, the system provides recommendations:

| Evidence type | Required amount | Recommendation |
|---|---|---|
| **Mastered words** | ≥ 30 words at current level | "You've mastered 30/60 Beginner words. Consider moving to Intermediate." |
| **Assessment performance** | Consistent scores ≥ 80% | "Strong performance detected. Discuss level progression with teacher." |
| **XP accumulation** | ≥ 500 XP at current level | "High engagement. Level up available if ready." |
| **Teacher override** | N/A | Teacher can assign Intermediate level during onboarding |

### 7.2 Recommendation Display (frontend)

If the system detects sufficient evidence, a friendly recommendation appears:

```
<div class="da-vocabulary__progression-note">
  🎉 Congratulations! You've mastered 30 Beginner words.
  <br>Consider exploring Intermediate vocabulary in Vocabulary Forest.
  <button class="btn btn-ghost btn-sm" id="level-up-btn">
    Try Intermediate Words
  </button>
</div>
```

**Button behavior**: Navigates to Vocabulary Forest with `level=Intermediate` filter, but does **not** change `user.level` in the database. The existing level gate (`canAccess()`) still applies.

### 7.3 Teacher/Admin Level Assignment

The existing onboarding/placement system remains the authoritative mechanism for level assignment:

- Teacher can select level during onboarding: `S.user.level = 'Intermediate'`
- Admin can update user level via backend
- Placement test results (`placementBank.js`) can override
- All level changes respect the cumulative gate: `canAccess(user, minLevel)`

## 8. Performance and Scalability

| Metric | Expected | Notes |
|---|---|---|
| `filterForUser()` complexity | O(n log n) | Sorting by level + review count |
| `getAdaptiveRecommendations()` complexity | O(n log n) | Same as above + slicing |
| Daily vocabulary fetch | < 200ms | 60 words; no database scanning |
| Quiz generation | < 500ms | Includes distractor selection |
| Progress save (per assessment) | < 50ms | Single document update |
| Scalability to 1000+ words | ✅ Fine | Sorting is the dominant cost |

## 9. Preservation of Existing Behavior

| Existing feature | Status |
|---|---|
| Flashcard flip interaction | ✅ Unchanged |
| Daily vocabulary challenge | ✅ Unchanged (now with difficulty labels) |
| MCQ/spoken assessment | ✅ Unchanged (now with difficulty-aware distractors) |
| Mastery badges (`vocab_master`) | ✅ Unchanged |
| XP awards | ✅ Unchanged |
| Tamil meaning display | ✅ Unchanged |
| Level gating (`canAccess()`) | ✅ Unchanged |
| `user.level` default to `'Beginner'` | ✅ Unchanged |
| Cumulative progression rule | ✅ Unchanged |

## 10. Known Edge Cases

| Edge case | Handling |
|---|---|
| User with no `user.level` | Defaults to `'Beginner'` via `getAllowedLevels()` |
| All words mastered | System still presents 20% for revision; shows "All words mastered!" note |
| User at Beginner level requesting Advanced words | `getAllowedLevels()` restricts to `['Beginner']`; Advanced words not shown |
| Single word remaining | System presents that word + revision words if any |
| Very new installation (0 progress records) | All words appear new (timesReviewed=0); sorted by level only |
| Level change mid-session | `filterForUser()` re-evaluates on next fetch; no in-session rebalancing |
