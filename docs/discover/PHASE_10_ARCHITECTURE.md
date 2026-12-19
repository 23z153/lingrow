# Phase 10 Architecture — Hybrid Discovery & 60:40 Feed

## Flow

```
Trusted YouTube channels ──Atom RSS (keyless)──► YouTubeRssProvider ──► runChannelFeedPollingCycle
                                                                             │ dedupe (sourceType,externalId)
YouTube Data API (opt-in only) ──► YouTubeProvider ──► runDiscoveryCycle ────┤
LinGrow/Institution uploads ──► admin videos/create ────────────────────────┘
                                                                             ▼
                            VideoCandidate → Video (PENDING)
                              → VideoPermission (embed/short-form evidence)
                              → classifyVideo (rules → Ollama if uncertain, validated JSON)
                              → validateVideoForPublish (10 checks, config thresholds)
                              → status APPROVED + pipelineStatus PUBLISHED (auto, no teacher approval)
                                or NEEDS_REVIEW + QUARANTINED, REJECTED, UNAVAILABLE, EXPIRED
                                                                             ▼
                     getPersonalizedFeed: strict VERIFIED_SHORT gate → INTEREST/ENGLISH pools
                       → exact cumulative 60:40 per FeedSession → interleaved items
                                                                             ▼
                     Frontend: category pills, YT IFrame player (fallback iframe), English Booster
```

## Key design points

- **No parallel architecture:** channel polling is a new cycle inside the existing `ingestionPipeline.js`, reusing its distributed lock (`DiscoverJobLock.init()` awaited), `withBackoff`, classification, validation, and audit logging. The scheduler (`startDiscoverScheduler`) gained one more timer on the same `jobState.timers` list, so existing graceful shutdown stops it too.
- **Honest short-form taxonomy** (`Video.shortFormStatus`): `VERIFIED_SHORT` only for owned/licensed vertical assets we control (duration+orientation known); YouTube Data-API dimension probes yield `SHORT_FORM_CANDIDATE`; RSS yields `UNKNOWN_DURATION`; >max duration yields `NOT_SHORT_FORM`. Legacy documents derive effective status from permission evidence (`effectiveShortFormStatus`) so pre-Phase-10 APPROVED content keeps working.
- **Strict feed default** (`DISCOVER_STRICT_VERIFIED_SHORTS_ONLY=true`): only `VERIFIED_SHORT` enters. Candidates are never silently substituted. `DISCOVER_ALLOW_UNVERIFIED_SHORT_FORM=true` (with strict on) admits candidates but still never unknown-duration.
- **60:40 accounting:** pools are primary-category-exclusive (`allocationCategory`). `FeedSession.servedInterestCount/servedEnglishCount` accumulate; each page computes cumulative targets `round((served+limit)*0.6)` so batches are exact (5=3+2, 10=6+4, 20=12+8) and pagination cannot drift. Depleted pool ⇒ short batch + `incompleteBatch`/`depletedCategories` + fire-and-forget channel-poll replenishment. Ranking (`S=0.40I+0.20L+0.15F+0.15Q+0.10D`) applies *inside* each pool only.
- **Config:** `discoverConfig.js` validates ratios sum to 1.0, duration ordering, threshold ranges at first use; invalid env fails loudly.
- **Playback:** official YouTube IFrame Player API via `youtube-nocookie` embed host, mute-first (no autoplay with sound), player destroyed on card change, `onError` → unavailable UI. Plain iframe fallback if the API script can't load.

## Files

New: `providers/YouTubeRssProvider.js`, `models/discover/TrustedChannel.js`, `services/discover/discoverConfig.js`, `tests/discoverPhase10.test.js`.
Modified: `Video`, `FeedSession`, `VideoClassification`, `ContentAuditLog` models; `videoClassificationService`, `videoValidationService`, `ingestionPipeline`, `recommendationEngine`, `routes/discover.js`; frontend `discover-player.js`, `discover-feed.js`; `backend/.env.staging.example`; one pre-existing pagination test updated to the mandated incomplete-batch semantics.
