# Phase 6 — XP Discrepancy Audit (Read-Only)

## Status
**READ-ONLY AUDIT COMPLETE. No new attempts. No database writes. No source/config/test/evidence files modified.**

## Reported discrepancy
- One real Listening submission (Phase 6 browser verification).
- Score: 85/100.
- Formula in `backend/src/routes/listening.js`: `xpGain = Math.round(5 + result.score / 10)` => `Math.round(5 + 8.5)` = **14 XP**.
- Account XP before: 2489.
- Account XP after: 2517.
- Actual increase: **+28 XP**.
- Unexplained difference: **+14 XP**.

## Evidence (sensitive IDs redacted)

### Listening attempt (DB read-only)
- Attempt count for demo account: **2 total** (1 pre-existing + 1 verification attempt).
- Verification attempt (latest): score **85**, clip ID suffix `4a1963`, `createdAt=2026-12-24T20:55:35.196Z`, `updatedAt=2026-12-24T20:55:35.196Z`, answer prefix `"I heard the speaker talk about"` (matches browser submission).
- Previous attempt: score 65, clip suffix `18c6fc`, `createdAt=2026-08-12T14:27:44.174Z` (different clip, pre-existing).

Conclusion: **exactly 1 new Listening attempt** was created by verification.

### ChallengeProgress (progression record, DB read-only)
- `ChallengeProgress` for latest clip (`listening:<clipId>`): exists, `category=listening`, `level=Advanced`, `score=85`, `xpEarned=14`, `createdAt=2026-12-24T20:55:35.222Z`.
- `ChallengeProgress` for previous clip: **none**.
- Total listening ChallengeProgress records: **1**.
- ChallengeProgress records created in window `2026-12-24T20:50:00Z`–`21:05:00Z`: **only this 1 record**.

Conclusion: this was treated as a **first-time completion** for that clip/activity key.

### DailyActivity ledger (DB read-only, Asia/Kolkata day `2026-12-25`)
Recent learning items around the submission:
- `2026-12-24T20:08:20.734Z` — `learning`, +30 XP (earlier, unrelated to this submission)
- `2026-12-24T20:55:35.212Z` — `learning`, **+14 XP**
- `2026-12-24T20:55:35.255Z` — `learning`, **+14 XP**

No `daily_challenge`/mission reward entry appears at the submission time. The two +14 entries are 43ms apart and match the submission window.

Conclusion: **two XP awards of 14 XP** were recorded for the same listening submission.

### Current account totals (read-only)
- XP: 2517
- Level: Advanced
- Streak/longest/lastActiveDate/timezone present (unchanged by this audit; values read only)
- `updatedAt`: 2026-12-24T20:56:25.576Z

## Code-path trace (source read-only)

### 1) Listening route awards XP directly
`backend/src/routes/listening.js`:
- computes `xpGain = Math.round(5 + result.score / 10)` (14 for score 85)
- `await awardXP(req.user, xpGain)` (line 69) — **first award (+14)**
- then calls `recordActivityCompletion({ ..., activityType:'listening', ..., xp: xpGain })` (lines 71-82)

### 2) Progression engine awards XP again on first-time completion
`backend/src/services/progressionEngine.js` (`recordActivityCompletion`):
- record key = `listening:<activityId>` (clip id)
- checks existing `ChallengeProgress` for user+key; `isFirstTime = !existing`
- upserts ChallengeProgress (`xpEarned: xp`)
- if `isFirstTime && xp > 0`: sets `xpAwarded = xp` and calls `await awardXP(userDoc, xpAwarded)` (line 88) — **second award (+14)**

### 3) awardXP behavior
`backend/src/services/progressService.js` (`awardXP`):
- increments user XP atomically (`$inc: { xp: cleanAmount }`)
- records learning activity via `recordLearningActivity(...)` (default `skipActivityLog` false), which writes DailyActivity/recent items and recalculates streaks
- does not itself dedupe by activity/attempt id

### 4) No separate mission XP award found in this path
- `progress.js` exposes dragon missions with `xpReward` as computed display (e.g. "Dive into Listening Ocean", target 1, +20 XP reward) but does not award XP when computing progress.
- No mission/daily_challenge daily-activity entry was recorded at submission time.

## Explanation (evidence-supported)

The extra **+14 XP** was caused by a **duplicate XP side effect (double award)** for a single first-time listening completion:

1. `POST /api/listening/attempts` awarded **+14 XP** directly.
2. The same handler then called `recordActivityCompletion`, which saw no existing `ChallengeProgress` for this clip and awarded the same **+14 XP** again.

This matches exactly:
- 1 attempt created
- 1 ChallengeProgress created (first-time)
- 2 DailyActivity learning XP entries (+14, +14) within the same second
- total XP delta +28

## Classification

- **Not** a second Listening attempt (DB shows only one new attempt).
- **Not** a separate mission/progression reward (no mission award entry; progression engine awarded the same XP amount again).
- **Not** a pre-existing concurrent account change (timestamps align to the same submission; only the two 14-XP entries appear in that window).
- **Yes**: duplicate side effect / double XP award due to overlapping award responsibilities in listening route + progression engine.

## Uncertainty / limits

- There is no dedicated XP transaction ledger with per-award before/after balance; evidence relies on code path + DailyActivity recent items + ChallengeProgress + attempt records.
- Despite no ledger, the evidence is consistent and sufficient to explain the +28 delta with high confidence.
- This audit does **not** fix the issue.

## Safety confirmation

- No new Listening attempt created.
- No mutating API endpoint called.
- No source/CSS/tests/config/DB records modified.
- No XP reset/deletion/recalculation performed.
- No credentials/tokens/cookies/personal data exposed.
- Previous Phase 6 evidence unchanged.
