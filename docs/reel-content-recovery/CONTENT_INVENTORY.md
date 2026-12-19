# Content Inventory (Live, 2026-12-17)

## Safety
- Branch: `security/phase9-staging-operational-readiness` @ `712d76808450378e57943fd8725ae75c33efcf0a`; 69 uncommitted entries preserved.
- Backup: `C:\Users\HP\AppData\Local\Temp\opencode\backups\lingrow-ai-content-recovery-20261217-221410` — 619 files, manifest SHA256 `F7BEBDA3770D8408B42837172BFE63ED98A07FA1FA7CF075D476059F6985E30B`.
- `.env` not overwritten (key read server-side only, never printed). Previous reports in `docs/reel-playback/` and `docs/youtube-repair/` inspected and preserved.

## Inventory at start of this task
| Metric | Count |
|---|---:|
| Total videos | 66 |
| Discovered candidates | 2 (both YouTube) |
| Trusted channels | 0 |
| Approved / eligible / playable | 2 / 2 / 2 (1 remote MP4 fixture + 1 YouTube fixture) |
| Playback-quarantined fake fixtures | 42 (kept, status NEEDS_REVIEW, pipeline QUARANTINED) |
| Videos with missing local media refs | 62 |

## Inventory at end of this task (live DB)
| Metric | Count |
|---|---:|
| Total videos | 129 |
| Discovered candidates (today, all YouTube) | 65 |
| Unique candidates today | 65 |
| Duplicate candidates today | 0 |
| Trusted channels (active) | 2 (2) |
| APPROVED | 13 (INTEREST 2 / ENGLISH 11) |
| PUBLISHED pipeline | 12 (+1 APPROVED/DISCOVERED flower fixture) |
| NEEDS_REVIEW | 109 |
| REJECTED | 2 |
| QUARANTINED pipeline | 94 (42 prior fixtures retained + 52 new review items) |
| Actually playable (eligible + valid playable ref) | 13 |
| Awaiting review (today-created NEEDS_REVIEW) | 109 in daily report |

## Why the feed showed only two videos
Not a frontend/pagination limit: the eligible pool genuinely contained 2 videos after quarantine of 42 fake fixtures. Feed API returned `totalEligible:2` with honest `incompleteBatch`/`depletedCategories:[INTEREST,ENGLISH]`. Content exhaustion was the cause — proven by API counts before any discovery changes.

## Eligible/playable now (13)
- INTEREST (2): Real MP4 flower fixture (remote HTTPS MP4, lingrow/html5); YouTube IFrame fixture `M7lc1UVf-VE`.
- ENGLISH (11): BBC Learning English verified short-form learning videos verified via Data API (duration ≤180s, public, embeddable), incl. `4JItWxuy2is`.
