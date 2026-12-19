# Phase 10 — Initial Repository Audit (Discover hybrid discovery & 60:40 feed)

Date: 2026-12-12. Branch: `security/phase9-staging-operational-readiness` @ `712d76808450378e57943fd8725ae75c33efcf0a` (all prior phase work uncommitted; 45 dirty/untracked entries preserved).

## Baseline verified

- Node v22.19.0, Mongoose 9.13.4 / driver 7.9.1, Vitest 5.1.2, 31 test suites / 304 tests (Phase 10 audit re-ran 3× green).
- Spot baseline this phase: `discover.test.js` + `schedulerLock.test.js` = **16/16 pass** before changes.

## Existing components (reused, not replaced)

| Component | File | Current capability | Gap vs Phase 10 spec |
|---|---|---|---|
| YouTubeProvider | `services/discover/providers/YouTubeProvider.js` | Data-API search (requires `YOUTUBE_API_KEY`), ISO duration parse, embed-dims short-form probe, `youtube-nocookie` playback ref | No keyless RSS channel discovery; no honest VERIFIED_SHORT vs CANDIDATE split for YouTube |
| LingrowProvider (+institution/creator/licensed) | `providers/LingrowProvider.js` | Owned-content provider | Verify discovery caps in implementation |
| ProviderRegistry / BaseContentProvider | `providers/` | Provider map, capability flags | No RSS/channel provider registered |
| Ingestion pipeline | `ingestionPipeline.js` | Distributed lock (`DiscoverJobLock.init()` awaited), backoff, dedupe by (sourceType, externalId), classify→validate→auto-status, audit on admin-triggered runs | No channel polling cycle; no per-video auto-publish audit; duration clamped `min 5` fabricates unknown durations |
| Validation | `videoValidationService.js` | 10 checks, statuses APPROVED/NEEDS_REVIEW/REJECTED/UNAVAILABLE/EXPIRED, confidence gate 0.65 | Thresholds not configurable; no UNKNOWN_DURATION/short-form-status semantics; duration `min:5` in schema |
| Classification | `videoClassificationService.js` | Rules + Ollama (timeout, JSON parse, fallback), CEFR difficulty, legacy contentType enum | No englishCategory/englishDifficulty spec fields; contentType lacks spec taxonomy; prompt-injection framing absent |
| Recommendation | `recommendationEngine.js` | Formula `S=0.40I+0.20L+0.15F+0.15Q+0.10D` (matches spec), session dedupe via FeedSession cursor | **70/30 default from user prefs with silent fill from the other pool** (ratio drift + pool substitution — spec forbids); no primary allocation category; no depleted/incomplete signalling; interest pool doesn't require interest match |
| FeedSession | `models/discover/FeedSession.js` | servedVideoIds + 24h TTL | No per-category served counters for cross-page ratio accounting |
| VideoSource | `models/discover/VideoSource.js` | One row per sourceType (unique) | Cannot represent a registry of many trusted channels |
| Frontend player | `frontend/js/discover/discover-player.js` | `youtube-nocookie` iframe w/ cleanup, html5 fallback, unsafe-ref block | Uses plain iframe src, not the official IFrame Player API lifecycle (no stop-on-change via API, no error→unavailable handling) |
| Frontend feed | `discover-feed.js` | Card feed, prefetch, empty states | No INTEREST/ENGLISH category badges; empty state mentions Data API key |
| Admin/teacher | `routes/discover.js` | Moderation, collections, sources, jobs endpoints, role gates | No trusted-channel management endpoints |

## Design decisions (extend, don't fork)

1. **New `discoverConfig.js`** — single validated source for ratios (must sum to 1.0), duration bounds, confidence threshold, strict/experimental flags, poll interval, concurrency.
2. **New `DiscoverTrustedChannel` model + `YouTubeRssProvider`** — official Atom channel feeds only; no scraping, no Data API key; strict XML entry extraction with size/timeout caps; per-channel health/poll metadata; separate scheduler timer + distributed lock, reusing pipeline helpers.
3. **Video extensions (back-compatible):** `shortFormStatus` (VERIFIED_SHORT / SHORT_FORM_CANDIDATE / NOT_SHORT_FORM / UNKNOWN_DURATION / UNAVAILABLE), `pipelineStatus` (DISCOVERED…PUBLISHED/QUARANTINED…), `allocationCategory` (INTEREST/ENGLISH), `orientationVerified`. Legacy docs without `shortFormStatus` derive it from existing permission evidence so the 304-test baseline semantics hold.
4. **Strict feed:** `isVideoEligibleForStudentFeed` + feed query require VERIFIED_SHORT when `DISCOVER_STRICT_VERIFIED_SHORTS_ONLY=true` (default). Candidates never silently enter the strict feed; experimental mode stays off by default.
5. **Exact 60:40:** FeedSession gains `servedInterestCount/servedEnglishCount`; each page computes cumulative targets (`round(total*0.6)`) so 5→3+2, 10→6+4, 20→12+8 and pagination keeps the ratio. Insufficient pool ⇒ fewer items + `incompleteBatch/depletedCategory` + background replenishment trigger; never fill from the other pool, never duplicate.
6. **Pools:** ENGLISH = `isEnglishLearning` (primary, independent of interests); INTEREST = non-English matching ≥1 selected interest (cold-start with no interests = all non-English, documented).
7. **Auto-publish:** existing classify→validate→status flow kept; PUBLISHED videos get `ContentAuditLog` entries; low-confidence/unknown-duration → QUARANTINED (legacy NEEDS_REVIEW).
8. **Player:** official IFrame Player API (`YT.Player`, destroy-on-change, mute-first, error→unavailable UI) with plain-iframe fallback when the API script is unreachable.
