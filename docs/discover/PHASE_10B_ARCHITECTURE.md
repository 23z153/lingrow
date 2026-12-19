# Phase 10B Architecture — Permitted YouTube Verification & Auto-Publishing

## Verification flow

```
RSS discovery (keyless) ──► UNKNOWN_DURATION quarantine
        │  (when DISCOVER_YOUTUBE_DATA_API_ENABLED=true + key configured)
        ▼
verifyYouTubeVideo() ──► YouTube Data API v3 videos.list (official)
        │  duration, embeddable, privacyStatus, channelId, player dims
        ▼
classifyYouTubeEvidence()
        ├─ VERIFIED_YOUTUBE_SHORT ............ trusted channel + vertical + ≤180s + public/embeddable
        ├─ VERIFIED_SHORT_FORM_LEARNING_VIDEO  ≤180s + public/embeddable (trust and/or vertical unconfirmed)
        ├─ NOT_SHORT_FORM .................... >180s
        ├─ UNKNOWN_DURATION .................. no duration returned
        └─ UNAVAILABLE ....................... not found / private / embedding disabled
        ▼
classifyVideo (rules → Ollama if uncertain, validated) → validateVideoForPublish (10 checks)
        ▼
APPROVED + PUBLISHED (automatic, audited)  |  NEEDS_REVIEW + QUARANTINED  |  REJECTED/UNAVAILABLE/EXPIRED
```

Entry points: (1) RSS polling cycle verifies at ingest when Data API is enabled; (2) `runVerificationSweep` promotes previously quarantined videos (bounded, lock-protected, also invoked at the end of each channel-poll cycle and via `POST /admin/verification/run`); (3) the existing Data-API search cycle classifies candidates with the same evidence function using a preloaded trusted-channel set.

## Feed eligibility (strict, default)

`VERIFIED_SHORT` (owned assets), `VERIFIED_YOUTUBE_SHORT`, and `VERIFIED_SHORT_FORM_LEARNING_VIDEO` are the verified set (`isVerifiedShortFormStatus`). Everything else — candidates, unknown duration, >180s, unavailable — is excluded from the strict feed and never silently substituted. Allocation (60:40, cumulative per `FeedSession`) is unchanged from Phase 10 and applies identically to YouTube and owned content within their primary pools.

## Files

New: `services/discover/youtubeVerificationService.js`, `tests/discoverPhase10B.test.js`.
Modified: `models/discover/Video.js` (two new statuses), `providers/YouTubeProvider.js` (`getMetadata` channel/flags, strict embeddable), `videoValidationService.js` + `recommendationEngine.js` (verified-set gates), `ingestionPipeline.js` (A/B classification in both cycles, verification-at-ingest, sweep), `videoClassificationService.js` (fixed `chatCompletion` object-form call), `services/ollamaClient.js` (`format` passthrough), `routes/discover.js` (`POST /admin/verification/run`), frontend player error-code messages.
