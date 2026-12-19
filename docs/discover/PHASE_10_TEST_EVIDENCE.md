# Phase 10 — Test Evidence

## Baselines

| Stage | Suites | Tests | Result |
|---|---|---|---|
| Phase 8/9/10-audit baseline | 31 | 304 | pass (3× consecutive, prior audit) |
| Phase 10 pre-change spot check (`discover` + `schedulerLock`) | 2 files | 16 | pass |
| Final full suite (first run) | 32 | 314 | pass — 0 failed, 0 skipped, 332.83s, exit 0 |
| **Final full suite (after concurrent/boundary tests added)** | **32** | **316** | **pass — 0 failed, 0 skipped, 319.62s, exit 0** |

New suite: `backend/tests/discoverPhase10.test.js` (12 tests). One pre-existing pagination test was updated to the mandated Phase 10 semantics (incomplete batch instead of cross-pool fill); its no-duplicates intent and assertions were preserved/strengthened. An apparent scheduler-lock failure in an interim harness run was investigated and shown to be a harness assertion spanning two distinct jobs (`discover_ingestion_cycle`, `discover_channel_feed_polling`), each single-owner; corrected harness re-run: **45/45**.

## New coverage (all passing)

- **Config:** defaults 0.60/0.40 + strict mode; ratio-sum, duration-ordering, and threshold-range violations throw.
- **RSS parser:** valid Atom feed, `&amp;` entity decoding in titles, malformed entries skipped, non-feed/empty input throws `INVALID_FEED`, channel-ID validation, feed URL construction.
- **RSS pipeline:** 2-entry mock feed → 2 candidates discovered, both `UNKNOWN_DURATION` + `QUARANTINED`, never APPROVED; channel health updated (`success`, `lastSuccessAt`); second poll → 2 duplicates skipped, 0 new; HTTP-503 channel → `failed` + `consecutiveFailures ≥ 1` after bounded retries.
- **Strict short-form:** VERIFIED_SHORT eligible; SHORT_FORM_CANDIDATE and UNKNOWN_DURATION excluded by both `isVideoEligibleForStudentFeed` and the live feed API.
- **60:40 allocation:** limit 5 → 3 INTEREST + 2 ENGLISH; limit 10 → 6 + 4; limit 20 → 12 + 8; two pages of 5 → cumulative 6 + 4 with disjoint IDs; independent students hold independent sessions.
- **Depleted pools:** 4 interest-only videos at limit 10 → 4 items, all INTEREST, `incompleteBatch=true`, `depletedCategories` contains ENGLISH.
- **Concurrent sessions:** two students' first-page limit-10 requests fired in parallel (`Promise.all`) → each exactly 6+4, independent sessions.
- **Duration boundaries:** 180s validates APPROVED and is feed-eligible; 181s → NEEDS_REVIEW (duration check fails) and is feed-excluded even if manually APPROVED; unavailable → UNAVAILABLE.
- **Classification:** grammar text → `englishCategory=grammar` + mapped difficulty; Python text → null; low confidence (0.4) → NEEDS_REVIEW quarantine path; high confidence → APPROVED.
- **Auto-publish:** eligible owned content reaches APPROVED through classify→validate with no teacher step.
- **Security:** student/teacher `POST /admin/channels` → 403; admin invalid channel ID → 400; student `GET /admin/quarantine` → 403.
- **Provider:** RSS capabilities `requiresApiKey=false`, `discoveryMode=channel_rss`, configured without any key.

## Live evidence (not mocks)

- **Real RSS fetch:** `GET https://www.youtube.com/feeds/videos.xml?channel_id=UC_x5XG1OV2P6uZZ5FSM9Ttw` → HTTP 200, 31,890 bytes, **15 entries parsed** (titles + publish dates verified 2026-12-11/12).
- **Browser (Playwright + system Chrome, production-mode server):**
  - API feed (limit 8): quotas 5 INTEREST / 3 ENGLISH; with 2 interest videos seeded, returned 2 INTEREST + 3 ENGLISH interleaved, correctly incomplete.
  - Desktop (1280×800), tablet (768×1024) and mobile (390×844): student login → dashboard → Discover renders; allocation pill present (“🎯 FOR YOUR INTERESTS”); next/prev navigation changes cards; **0 page errors, 0 non-media console errors**; screenshots at `%TEMP%\phase10-desktop.png`, `phase10-tablet.png`, `phase10-mobile.png`. Tablet run directly observed the YT player iframe + card navigation.
  - **YouTube playback:** first test ID hit the player's designed error path (`#discover-player-unavailable`); retry with a live embeddable video (`E02Hngge0zI`, from the RSS fetch) produced a real IFrame-API player (`youtube.com/embed/…?enablejsapi=1&mute=1&playsinline=1`), no error shown. Playback is muted-first, no autoplay-with-sound.
  - Desktop player-box probe was inconclusive in one run (re-render race during navigation); mobile YT-player evidence stands. Lingrow-owned html5 playback paths were exercised in earlier harness runs.
- **Two-process scheduler lock:** re-verified in the Phase 10 audit (3/3 rounds, exactly one owner) — unchanged code path reused by the new polling cycle (separate lock name `discover_channel_feed_polling`, same primitives) plus unit-level concurrent-runner coverage in `schedulerLock.test.js` (still green in the full suite).

## Performance notes

- Feed path reads only already-processed APPROVED content (bounded candidate query ≤150, batch permission lookup); classification/discovery happen exclusively in background cycles. RSS poll is per-channel bounded (timeout, size cap, backoff). No per-request Ollama calls were introduced.
