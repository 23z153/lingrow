# Feed Scalability Report

## Limits found & addressed
| Limit | Before | After |
|---|---|---|
| Feed candidate pool | 150 (hard `.limit`) | 600 default, env-configurable ≤5000 |
| Feed page size | 50 max | unchanged (safe pagination unit) |
| Frontend retained reels | no cap (found) | unchanged; single-player invariant keeps memory bounded |
| Session | FeedSession cursor + served counts | unchanged |

## Allocation verification
- Fixture test (170 eligible: 102 INTEREST/68 ENGLISH): drains 170 unique; first 150 = **90/60 exact cumulative 60:40**; remainder honest depletion. Existing suites still verify 5/10/20/50/100 splits + separate sessions + concurrent safety.
- Live feed (134 eligible: INTEREST 22, ENGLISH 112): pages carry `incompleteBatch` + `depletedCategories:["INTEREST"]` once INTEREST exhausts; stranded-remainder fill drains tail (no infinite empty pages). No duplicates (134 unique), no fabricated backfill.

## Performance notes
Candidate pool query is one bounded `find().limit(600).lean()` + batched permission lookup; scoring is in-memory O(n log n) per page. At 600-pool this remains comfortably interactive; beyond ~1000 eligible, consider keyset pagination on (publishedAt,_id) — noted as future work, not needed at current catalog (134).
