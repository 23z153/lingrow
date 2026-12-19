# Pagination Report

## YouTube uploads pagination
`playlistItems.list nextPageToken` followed page-by-page; `videos.list` batched per page (≤50). Checkpoint (`TrustedChannel.uploadsCheckpointToken`) persisted after each page via provider `onPage`; cleared on exhaustion. Tests: 2-page follow, maxPages budget return token, resume-from-token (stubbed fetch, `discoverInfiniteReels.test.js`).

## Feed pagination (cursor = FeedSession id)
- Page size ≤50 (API clamp, safe). Frontend batch=10 with prefetch at items−3, single in-flight guard, stale-token discard, dedupe by `_id` (verified live: 134 unique across 8 API pages and 53+ unique in browser walk).
- Candidate pool raised 150 → configurable 600 (`DISCOVER_FEED_CANDIDATE_LIMIT`) — the latent second ceiling. Fixture test: 170 eligible videos drain uniquely; first 150 exactly 90 INTEREST/60 ENGLISH (cumulative 60:40, no reset, no dups).
- Depletion honesty: with INTEREST exhausted (22) vs ENGLISH (112), later pages trickle per unfilled quota (42→17→7→2→1→1→50→14) until the stranded-remainder fill drains the tail; every incomplete page carries `depletedCategories:["INTEREST"]`. No cross-pool substitution while both pools have content (existing Phase 10 test intact).
- Frontend has no item cap; long-session memory is bounded by single-active-player (verified 1 player box at depth 45+) with lazy posters. DOM pruning was evaluated and deliberately **not** implemented: removing nodes would break scroll-snap offsets/back-scroll; retained DOM holds no live players.
