# Recommendation Engine — Discover Realm

Implemented in `backend/src/services/discover/recommendationEngine.js`.

## Deterministic Ranking Formula
All components normalized to `[0, 1]`:
```
score = 0.40 * interestMatch
      + 0.20 * learningGoalMatch
      + 0.15 * freshness
      + 0.15 * quality
      + 0.10 * difficultySuitability
```

## Feed Guarantees
- Strictly filters to `status: 'APPROVED'`, valid `VideoPermission`, and non-expired licenses.
- Balances interest videos vs. English-learning videos using `UserInterest.interestRatio` (default `0.70` / `30%`).
- Excludes `not_interested` videos and deduplicates across cursor pages via `FeedSession`.
- Applies a recency penalty for videos watched in the last 24 hours and a per-category diversity cap.
- Supports cold-start users with neutral `interestMatch = 0.5`.
