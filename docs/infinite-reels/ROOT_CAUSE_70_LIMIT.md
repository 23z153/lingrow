# Root Cause: Why Content Stopped at ~70

Backup: `C:\Users\HP\AppData\Local\Temp\opencode\backups\lingrow-ai-infinite-reels-20261218-175811` (639 files, SHA256 `3E33C5C9C4B992AA81BBD1949DA79CCF0AA55103C4508C1B2C9A121C0CAB163C`). Branch `security/phase9-staging-operational-readiness` @ `712d768`, 73 uncommitted entries preserved. No records deleted, `.env` untouched, key never printed.

## Limit inventory (searched: limit/maxResults/pageSize/batchSize/slice/.limit(/MAX_)
| Stage | Current limit (before) | Why it exists | Required action (done) |
|---|---|---|---|
| Trusted uploads discovery | 1 page, ≤50/run/channel, no `nextPageToken` | First implementation: quota safety | **Fixed:** multi-page loop, resumable checkpoint per channel |
| Topic search | provider cap 15/topic; job defaults 5 topics×3, route 3×2 | Quota (100 units/search.list) | Provider cap raised to 50; defaults unchanged (search stays seed-only) |
| RSS polling | 15 entries/feed (YouTube Atom fixed) | Official feed size | Unchanged (complementary path) |
| Verification sweep | 25/run (route), ≤100 pipeline | Bounded work/quota | Route accepts limit ≤100 |
| Candidate ingestion | daily target 1000 gate | Product target | Unchanged (intended) |
| Approval/publication | per-channel flags (new last task) | Safety | Unchanged |
| Feed candidate pool | `.limit(150)` sorted publishedAt desc | Bounded scoring cost | **Fixed:** configurable `DISCOVER_FEED_CANDIDATE_LIMIT` default 600 |
| Feed page size | max 50 (`safeLimit`) | API safety | Unchanged (pagination) |
| Frontend append | **no cap found** (batch 10, prefetch −3, dedupe by id) | — | Unchanged; verified continuous append |

## Exact cause of the ~70 ceiling
Total candidates ever discovered was **66** (BBC 25 + freeCodeCamp 25 first-pages + 13 topic + 2 initial + 1). Trusted discovery examined only the **first page** of each channel's uploads; once those ≤50/channel were ingested, every subsequent scheduler run found only duplicates (live evidence: 50/50 duplicates skipped, 0 new, repeatedly). Topic batches were tiny (≤15/search). So supply — not the frontend, not pagination — stopped at ~66 candidates / 14 eligible. The 150-pool feed cap was a secondary latent ceiling that would have bitten next (proven by fixture test with 170 videos).

## After fix (live, same day)
- Multi-page resumable discovery: Run 1 (3 pages × BBC+Fireship): **274 new candidates, 53 auto-published**; Run 2 resumed from checkpoints (`duplicatesSkipped=0`): **300 new, 67 published**.
- Daily candidates today: **580 unique**; eligible/playable in feed: **134 unique** (report's today-created set: 120).
- Fireship registered after inspection (`UCsBjURrPoezykLs9EqgamOA`, @fireship) with automation enabled+audited — INTEREST pool grew 2 → 22.
