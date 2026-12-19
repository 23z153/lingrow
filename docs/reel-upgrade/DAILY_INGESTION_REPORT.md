# Daily Ingestion Report — Honest Discovery Metrics

**Report date:** 2026-12-17 (UTC)
**Live report generated at:** `2026-12-17T06:59:17.939Z` from `GET /api/v1/discover/admin/ingestion/daily-report` on the running local server (`http://127.0.0.1:5000`).

## 1. Implementation

- **Configuration:** `DISCOVER_DAILY_TARGET` (default `1000`, validated/clamped 1–100000) in `backend/src/services/discover/discoverConfig.js`. No target is hard-coded into data.
- **Report service:** `backend/src/services/discover/ingestionReportService.js` derives all metrics from persisted MongoDB documents for the requested UTC day:
  - candidates from `VideoCandidate.discoveredAt`
  - per-video verified/eligible/pipeline status from `Video.createdAt` + `VideoPermission`
  - recent runs from `ContentAuditLog` (`INGESTION_RUN`, `CHANNEL_POLLED`, `VERIFICATION_SWEEP`)
- **No fabricated records:** counts are real DB counts; zero is reported when nothing was discovered. Nothing is inserted to reach the target.
- **Endpoint:** `GET /api/v1/discover/admin/ingestion/daily-report` (`requireAuth`, `requireRole('admin')`, optional `?date=YYYY-MM-DD`; invalid date → 400).
- **Pipeline gating:** `runDiscoveryCycle` and `runChannelFeedPollingCycle` compute `discoveredTodayBefore` and `remainingTarget = max(0, target - discoveredToday)`, stop early when remaining is 0, cap new candidate creation to the remaining target, and return `dailyTarget`, `discoveredTodayBefore`, `remainingTarget`, `newCandidates`.
- **Admin UI:** `frontend/js/discover/discover-admin.js` renders the Daily Ingestion panel inside System Health → Discover Realm Moderation & Ingestion (progress bar, metric grid, provider breakdown, limitations, Run Discovery Job with clamped `maxTopics`/`maxPerTopic` in `POST /api/v1/discover/admin/jobs/run`). Screenshot: `docs/reel-upgrade/screenshots/admin-daily-ingestion.jpeg`.

## 2. Actual Live Counts (2026-12-17 UTC)

| Metric | Value |
|---|---|
| Daily discovery target | **1,000** |
| Candidates discovered today | **0** |
| Unique candidates today (provider + canonical video ID) | **0** |
| Verified videos (in today's `createdAt` set with verified permission + short-form evidence) | **55** |
| Eligible videos (pass all student-feed eligibility rules) | **44** |
| Published videos (eligible) | **44** |
| Approved videos | **44** |
| Quarantined videos | **0** |
| Rejected videos | **0** |
| Target met | **false** |
| Shortfall | **1,000** |
| Active trusted YouTube channels | **0** |
| YouTube Data API enabled | **false** |
| YouTube RSS enabled | **true** |
| Auto-publish enabled | **true** |
| Strict verified shorts only | **true** |

### Provider Breakdown

| Provider | Candidates today | Videos (created today) | Verified | Eligible |
|---|---:|---:|---:|---:|
| `youtube` | 0 | 1 | 1 | 1 |
| `lingrow` | 0 | 63 | 54 | 43 |

**Honest interpretation:** today's verified/eligible totals describe existing videos created during the UTC day (QA/owned fixtures), **not** newly discovered candidates. New candidate discovery today is 0 because no discovery provider actually delivered candidates (no active trusted channels; YouTube Data API disabled). The dashboard reports this shortfall explicitly rather than implying the 1,000 target was reached.

### Report limitations array returned live

1. "YouTube Data API verification is disabled (DISCOVER_YOUTUBE_DATA_API_ENABLED=false / YOUTUBE_API_KEY absent). RSS-discovered YouTube entries cannot prove duration or embedding permission and remain quarantined."
2. "No active trusted YouTube channels are registered; RSS discovery cannot run until an administrator registers channels."
3. "Daily discovery target not met: 0/1000 unique candidates discovered for 2026-12-17. Reaching the target requires enabled provider access/quotas (YouTube Data API key and/or additional trusted channels or licensed providers)."

## 3. Provider Capabilities & Provenance

- The pipeline supports trusted sources already modeled by `VideoCandidate.sourceType`: `youtube`, `creator`, `licensed`, `lingrow`, `institution`.
- Owned/licensed/creator/institution submissions are attested by their source metadata and still pass the same verification/permission/eligibility flow before publishing.
- Existing YouTube RSS provider is used only for official channel feeds; it is a candidate-discovery signal. **RSS alone cannot prove Shorts status, duration ≤ max, vertical aspect, or embedding permission.** Such entries are never auto-published and remain quarantined/NEEDS_REVIEW under strict verified-shorts rules.
- Optional YouTube Data API verification (duration/aspect/embeddability) is only active when `DISCOVER_YOUTUBE_DATA_API_ENABLED=true` and `YOUTUBE_API_KEY` is configured. In this environment it is disabled; no key is present.
- Restrictions honored: no scraping, no downloading, no `yt-dlp`/`youtube-dl`, no undocumented endpoints, no quota circumvention. Missing embedding permission is never treated as granted.
- Auto-publish cannot bypass verification: only videos passing existing permission + short-form verification + eligibility checks enter the student feed.

## 4. What Is Needed to Actually Reach 1,000/Day

Not achievable in this environment without configuration/credentials or additional content supply:

1. Enable YouTube Data API verification with a valid `YOUTUBE_API_KEY` (subject to the project's daily quota; a single key's `search.list`/`videos.list` quota cannot guarantee 1,000 verified Shorts/day without planning and may require quota increases/rotation consistent with Google policy).
2. Register active trusted YouTube channels with verified RSS handles so RSS polling can discover candidates (still gated by Data API verification for duration/embed permission).
3. Onboard owned/licensed/creator/institution providers (e.g., LinGrow Studio vertical assets, licensed partners) with attested verification and permissions — these do not depend on YouTube API quota and are the reliable path to a 1,000/day verified target.
4. Add additional trusted channels/providers and monitor the daily report; the pipeline now stops at the daily target and reports shortfall honestly.

## 5. Automated Verification

`backend/tests/discoverReelUpgrade.test.js` (all passing in full suite 39 files / 372 tests):

- default daily target is 1000; env override 250 works; `0` rejected.
- report endpoint denies student/teacher (403), permits admin (200), returns honest zeros/limitations.
- invalid `?date=` returns 400.
- deterministic count test verifies UTC-day scoping, candidates vs unique, verified/eligible/quarantined/rejected/published, and provider breakdown with no fabricated values.

**Status of daily 1,000 target:** Not met — 0/1000 candidates discovered on 2026-12-17 UTC in this environment; 44 eligible/published owned+YouTube fixture videos exist from the day's DB set. Reported honestly as a limitation.
