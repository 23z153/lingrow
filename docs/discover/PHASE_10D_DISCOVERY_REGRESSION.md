# Phase 10D — Discovery Regression (RSS, verification, 60:40)

Objective: prove Phase 10/10B discovery behavior is unchanged by stabilization work. No algorithm changes were made in 10D.

## Keyless RSS (default path, `DISCOVER_YOUTUBE_DATA_API_ENABLED=false` preserved)
- Live feed fetch + parse verified in Phase 10 (15 entries, Google Developers channel); parser/provider untouched in 10D.
- Pipeline tests (final suite): channel polling ingests + deduplicates (2nd poll: 0 new, duplicates skipped), per-channel failure tracking with backoff, RSS-only videos quarantined `UNKNOWN_DURATION` with no permission flags fabricated.
- Scheduler: channel polling runs under its own distributed lock (`discover_channel_feed_polling`, `DiscoverJobLock.init()` awaited); two-process single-owner verified per job in the staging harness (45/45).

## Verification & auto-publishing (mocked Data API, labelled as such)
- Evidence matrix, A/B publication, sweep promotion, strict-feed inclusion/exclusion: `discoverPhase10B.test.js` green in final suite.
- No real API key exists in this environment (checked by env-key name only) — live keyed verification remains not tested; setup instructions in `PHASE_10C_YOUTUBE_API_EVIDENCE.md`. No cloud resources created, no keys generated/requested.

## Strict 60:40 (unchanged algorithm)
Final suite evidence: 5=3+2, 10=6+4, 20=12+8; pagination cumulative (5+5→6+4 disjoint); concurrent sessions isolated (parallel first pages exact); depleted pool → incomplete batch with `depletedCategories`, no cross-pool fill; mixed owned + VERIFIED_YOUTUBE_SHORT + VERIFIED_SHORT_FORM_LEARNING_VIDEO pools exact at limit 10. Strict eligibility: 180s passes, 181s fails validation and feed gate, unknown/unavailable/candidate excluded.

## Playback regression hook
IFrame playback re-verified at all viewports in the browser acceptance run (see PHASE_10D_BROWSER_ACCEPTANCE.md); player changes in 10D were limited to test-introspection hooks + existing cleanup/error paths.
