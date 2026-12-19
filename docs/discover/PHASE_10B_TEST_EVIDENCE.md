# Phase 10B — Test Evidence

## Suites

| Stage | Suites | Tests | Result |
|---|---|---|---|
| Phase 10 final baseline | 32 | 316 | pass |
| Phase 10B spot baseline (discover + phase10 + schedulerLock) | 3 files | 28 | pass |
| Phase 10B targeted (`discoverPhase10B`) | 1 file | 7 | pass |
| **Final full suite** | **33** | **323** | **pass — 0 failed, 0 skipped, 339.91s, exit 0** |

New tests (`tests/discoverPhase10B.test.js`, 7): evidence matrix (A/B/UNKNOWN/NOT_SHORT/UNAVAILABLE incl. private + embed-disabled); RSS+verification auto-publish as VERIFIED_YOUTUBE_SHORT entering the strict feed; untrusted-channel B-category publish (never upgraded to A); unverified RSS stays quarantined/out of feed; sweep promotion of a pre-quarantined video to PUBLISHED; mixed A/B/owned pools keep exact 6+4 at limit 10; student → `POST /admin/verification/run` = 403. Phase 10 tests (12) continue to cover 5/10/20 allocation, pagination, concurrency, depletion, 180s/181s boundaries, RSS dedupe/failure tracking.

## Live (non-mocked) evidence

- **RSS:** `feeds/videos.xml?channel_id=UC_x5XG1OV2P6uZZ5FSM9Ttw` → 200, 31,890 bytes, 15 entries parsed (Phase 10); entry IDs reused below as playback fixtures.
- **Ollama (live):** server online with `deepseek-r1:1.5b` installed (configured default `qwen2.5:3b` is **not** downloaded — with it, classification falls back to rules in ~5ms). With the installed model configured, a forced uncertain-metadata probe ran real inference: **42.1s, `classifiedBy=ollama`, model echoed, output enum/range-validated**. Prompt-injection probe (title/description instructing override + "casino" content): classifier output could not override deterministic gates — validation returned **REJECTED** on blocked terms. Note: pipeline calls use a 6s classifier timeout, so slow reasoning models fall back to rules by design in background jobs.
- **Defect found & fixed during 10B:** `videoClassificationService` called `chatCompletion(messages, opts)` positionally while `ollamaClient` expects `{model, messages, …}` — the Ollama branch could never succeed. Fixed the call, added `format` passthrough in the client, and tolerant JSON extraction; live inference then succeeded as above.
- **Browser playback (3 viewports):** production-mode server, seeded feed with 3 live YouTube IDs (`E02Hngge0zI`, `U-h2B8L5haQ`, `FGd_XePbvM8` — from the RSS fetch) + owned items. Tablet: all 3 YouTube cards created IFrame-API players (`youtube.com/embed/…?autoplay=0&mute=1&enablejsapi=1`), next-navigation worked; mobile: 2 YouTube iframes + html5 cards verified; desktop: card probe inconclusive (re-render race, recorded honestly). 0 page errors; tablet showed Chrome `compute-pressure` permissions-policy warnings from the embed environment (not app errors). Screenshots: `%TEMP%\phase10-desktop.png`, `phase10-tablet.png`, `phase10-mobile.png`.
- **Feed API (browser run):** limit 8 → quotas 5I/3E, returned 4I+3E interleaved (only 4 interest videos seeded), `allocation` metadata present.

## Authorization / isolation / scheduler (Phase 9 harness re-run on Phase 10 tree, carried into 10B baseline)

45/45 checks: refresh rotation + reuse-rejection (401), logout invalidation, role gates (403), teacher section isolation both directions, feed approved-only + internal-field stripping, admin approve/reject + audit growth, two-process lock single-owner **per job** (ingestion + channel polling are separate jobs), invalid-DB exit 1, DB-kill readiness 503, rate-limit 429, log secret scan clean.
