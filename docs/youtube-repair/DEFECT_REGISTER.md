# Defect Register

## Scope
YouTube Data API configuration + reported "Can't load" on student Reel module.

## Backup
- Path: `C:\Users\HP\AppData\Local\Temp\opencode\backups\lingrow-ai-youtube-repair-20261217-140006`
- Files: 604 (repo backup excluding `node_modules`, `.git`, build artifacts)
- Manifest SHA256: `9721E6333628FEE57E6B25D471F6E60E98271639343B8495461CBF686F503E42`

## Findings

| ID | Severity | Finding | Evidence | Fix/Status |
|---|---|---|---|---|
| YT-001 | High (reported) | Student Reel "Can't load" reported by user | Could not reproduce: browser rendered Reel (10 items, active player playing, no console errors); `GET /api/v1/discover/feed?limit=10` returned HTTP 200 with 10 items, 60:40 allocation, nextCursor. | **Not reproducible in current running app.** Prior likely causes: backend not restarted after `.env` update; stale YouTube source DB row. |
| YT-002 | High (config) | YouTube API key present in env but backend process may not have loaded it | `.env` updated at user request; live report before restart context showed stale source state. | **Fixed.** Backend restarted; admin report shows `youtubeDataApiEnabled:true`. |
| YT-003 | Medium (state) | `discovervideosources` YouTube row stale (`isActive:false,lastStatus:unconfigured`) | DB query before fix. | **Fixed.** Row updated to `isActive:true,isConfigured:true,lastStatus:idle`. |
| YT-004 | Low (test determinism) | Phase 10 RSS test assumed Data API disabled; real `.env` now enables it | `discoverPhase10.test.js` failed once with `quarantined` 0 vs expected 2. | **Fixed (test hardened, assertions unchanged).** Env save/restore added around that test. |
| LIM-001 | Limitation | No new *eligible* YouTube reels published | 2 fetched candidates were real but non-vertical/too long (`NEEDS_REVIEW`/`QUARANTINED`). | **By design.** Do not force-approve. |
| LIM-002 | Limitation | No trusted YouTube channels registered | `discovertrustedchannels` count 0. | RSS/channel polling unavailable until channels registered/approved. |
| LIM-003 | Security/ops | API key was shared in chat | User-provided key added to local gitignored `.env`. | Restrict/rotate key in Google Cloud Console; do not commit `.env`. |

## Files changed (this repair session)
- `backend/.env` — appended `YOUTUBE_API_KEY` and `DISCOVER_YOUTUBE_DATA_API_ENABLED=true` (no overwrite of existing values; key redacted here).
- `backend/tests/discoverPhase10.test.js` — env determinism guard (no assertion weakening).
- `docs/youtube-repair/*` — reports/screenshots.

## DB changes (operational)
- `discovervideosources` YouTube row set active/configured/idle.
- Small controlled ingestion run created 2 YouTube candidates + 2 quarantined YouTube video records (real API results; not published).

## Final status
`PASS WITH LIMITATIONS`
