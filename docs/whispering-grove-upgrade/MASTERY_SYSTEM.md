# MASTERY SYSTEM — Whispering Grove

## 1. Learning states

`new → learning → familiar → strong → mastered`

| State | Typical interval | Meaning |
|---|---|---|
| new | 0 | Never practised |
| learning | 1 day | Understood (stage 2 passed) |
| familiar | 2 days | Used successfully once |
| strong | 7 days | Two consecutive successes or a high score |
| mastered | 14–30 days | Three consecutive successes; grows on good reviews |

## 2. Transition rules (`backend/src/services/idiomSrs.js`)

Deterministic and pure: same inputs → same output (asserted by test).

- **Pass**: streak +1. Advance when `streak >= required(state)` **or** `score >= shortcut(state)`:
  - new/learning: streak 1 or score ≥ 60
  - familiar: streak 2 or score ≥ 85
  - strong: streak 3 or score ≥ 90
- **Pass without advancing**: interval stretched ×1.2 (min 1 day, cap 30).
- **High scores**: mastering with score ≥ 90 sets the full 30-day interval.
- **Mastered**: interval grows ×1.5 (score ≥ 85) or ×1.2, capped at 30 days.
- **Fail**: one state down, streak reset to 0, lapses +1, 1-day relearn interval.
- Scores are clamped to 0–100; unknown states/inputs fall back safely.

The caller stamps the actual `nextReviewDate`; the engine returns only relative days, which keeps it testable.

## 3. Compatibility with existing progress

- New `IdiomProgress` fields are optional with safe defaults: `state` (`new`), `intervalDays` (0), `streak` (0), `lapses` (0), `easeFactor` (2.5), `reviewCount` (0), `lastConversationScore` (null). The history stage enum gained `conversation`.
- The legacy `mastery` field and its original transition rules are untouched, so existing documents, the old stats keys and the original tests keep working. `mastery` remains a 3-state summary; `state` is the authoritative scheduler.
- Documents written before the upgrade (no new fields) are read through `srsView()`, which derives a state from `mastery` (`mastered → mastered`, `familiar → familiar`, else `new`). Verified by a regression test that inserts a raw legacy document and then uses the API.
- No migration is required and **no progress or review dates are reset**. The unique `(user, expression)` index is preserved.

## 4. Review scheduling

- Stage 2 success: new → learning, 1 day.
- Stage 3 pass: SRS update; the legacy 2-day / 7-day dates are kept as a lower bound (`laterDate`), so old behaviour is never shortened.
- Stage 3 fail: state steps down and a short relearn date is scheduled.
- Master recall: correct → advance/grow; wrong → step down + 1 day.
- Stats expose the 5-state breakdown plus `reviewDue`; the Grove filters "Due for review".

## 5. Tests

`backend/tests/idiomSrs.test.js` (15 tests): ladder progression, streak vs. shortcut, interval caps, failure step-down, clamping, unknown state, determinism, legacy projection.
