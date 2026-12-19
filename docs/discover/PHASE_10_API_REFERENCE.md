# Phase 10 API Reference (Discover additions)

Base: `/api/v1/discover`. All routes require a Bearer access token (`POST /api/auth/login`). Student routes additionally require onboarding + discover module access, as before.

## Feed (changed response additions)

`GET /feed?limit=&cursor=&topic=`

New response fields (existing fields unchanged):

```json
{
  "items": [ { "...video": "...", "allocationCategory": "INTEREST | ENGLISH",
               "recommendationScore": 0.0, "scoreBreakdown": {}, "userState": {} } ],
  "nextCursor": "sessionId-or-null",
  "hasMore": true,
  "totalEligible": 0,
  "incompleteBatch": false,
  "depletedCategory": "INTEREST | ENGLISH | BOTH | null",
  "depletedCategories": ["ENGLISH"],
  "allocation": {
    "interestRatio": 0.6, "englishRatio": 0.4,
    "interestCount": 6, "englishCount": 4,
    "interestQuota": 6, "englishQuota": 4,
    "strictVerifiedShortsOnly": true
  }
}
```

Batch sizes scale proportionally (5→3+2, 10→6+4, 20→12+8) and cumulatively across pages of one `FeedSession`. Limits are clamped to 1–50.

## Trusted channels (admin only — students/teachers get 403)

| Method & path | Purpose |
|---|---|
| `GET /admin/channels` | List registry (poll status, failures, last success) |
| `POST /admin/channels` | Register `{channelId (UC…), displayName, interestSlugs[], category, language, region, isEnglishChannel, pollIntervalMs, notes}` → 201; invalid ID → 400; duplicate → 409 |
| `PATCH /admin/channels/:id` | Enable/disable, edit metadata/interval |
| `POST /admin/channels/:id/poll` | Force one RSS poll now (distributed-lock protected); returns cycle summary |

## Quarantine inspection (admin only)

`GET /admin/quarantine` — videos with `pipelineStatus=QUARANTINED` (latest 50), including `shortFormStatus` and `allocationCategory`.

## Ingestion status (admin only, extended)

`GET /admin/jobs` — now also includes `channelPollingRunning`, `lastChannelPollAt`, `lastChannelSummary`, and `intervalsMs.channelPolling`.

## Unchanged endpoints

Interests GET/PUT, saved, progress, video detail, interact, save/unsave, report, booster + quiz/speaking/vocab-save, teacher collections + students-progress, admin moderation/candidates/sources/videos/reports/interests/analytics — all retained with identical contracts (moderation of individual videos remains available, but is no longer required for eligible auto-published content).
