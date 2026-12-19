# API Integration Report

## Configuration status (credentials redacted)
- `YOUTUBE_API_KEY`: present in `backend/.env` (value redacted; not printed). `.env` remains gitignored.
- `DISCOVER_YOUTUBE_DATA_API_ENABLED=true` in `backend/.env`.
- `DISCOVER_YOUTUBE_RSS_ENABLED` default true (not overridden).
- Backend restarted after env update (PID 80848). Live admin report confirms `youtubeDataApiEnabled: true`, `youtubeRssEnabled: true`.

## Runtime/provider checks
- YouTube Data API v3 `videos.list` probe (server-side, key read from env): **HTTP 200**, item returned for `M7lc1UVf-VE` (`embeddable:true`). Key is valid.
- `discovervideosources` YouTube row (before fix): `isActive:false, lastStatus:unconfigured, lastRunAt:null, envKeyName:YOUTUBE_API_KEY`.
- `discovervideosources` YouTube row (after fix): `isActive:true, isConfigured:true, lastStatus:idle, lastError:""`.
- No trusted YouTube channels registered (`discovertrustedchannels` count 0). RSS polling cannot run without trusted channels.

## Controlled ingestion run (real)
- Endpoint: `POST /api/v1/discover/admin/jobs/run` (admin auth).
- Request body: `{ "maxTopics": 1, "maxPerTopic": 2 }`.
- Response (200): `providersProcessed:4, candidatesDiscovered:2, newCandidates:2, duplicatesSkipped:0, approved:0, needsReview:2, rejected:0, providerErrors:[]`.

## Fetched candidates (real YouTube Data API results)
1. `c0m6yaGlZh4` — "What is Artificial Intelligence? | Quick Learner" (Duke University, channel `UCtXRIIGnq4rU8REt1vAuttw`) discovered 2026-12-17T08:26:21.129Z.
2. `rJ1Qao09CFI` — "What is AI? Artificial Intelligence Explained" (Apna College, channel `UCBwmMxybNva6P_5VmxjzwqA`) discovered 2026-12-17T08:26:21.037Z.

## Post-ingestion DB state
- `discovervideocandidates`: 2
- `discovervideos` (YouTube): 3 total (1 old QA fixture + 2 new)
- New YouTube video records:
  - `c0m6yaGlZh4`: `durationSeconds:100, isVertical:false, shortFormStatus:VERIFIED_SHORT_FORM_LEARNING_VIDEO, pipelineStatus:QUARANTINED, status:NEEDS_REVIEW`, permissionVerified/embedAllowed true, shortFormVerified true (method `unverified` per stored record), **not eligible for strict vertical reel feed**.
  - `rJ1Qao09CFI`: `durationSeconds:211, isVertical:false, shortFormStatus:NOT_SHORT_FORM, pipelineStatus:QUARANTINED, status:NEEDS_REVIEW`, shortFormVerified false, **not eligible**.

## Quota/protection notes
- Manual run used small limits (1 topic, 2 per topic) to minimize quota.
- No repeated large keyword-search loops were run.
- RSS polling remains gated by trusted channels (none registered).
- Existing pipeline caps by daily target and dedupes by provider+external ID.
- 1,000/day target is not realistically guaranteed by 100 search calls/default quota alone; actual limits depend on Google Cloud quota/project settings.

## Limitations
- No trusted channels registered; RSS/channel-feed discovery path cannot run.
- Newly fetched videos are real but not strict-eligible reel content (non-vertical / too long); they remain quarantined.
- No new API key was created.
