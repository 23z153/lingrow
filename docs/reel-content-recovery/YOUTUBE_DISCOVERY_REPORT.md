# YouTube Discovery Report

## Provider repair
- `YouTubeProvider.searchChannels({q,maxResults})` added: `search.list` (type=channel, 100 units) + `channels.list` batch (1 unit) -> real channelId/title/customUrl/subscriberCount/uploadsPlaylistId.
- `YouTubeProvider.discoverUploads(channelId,{topicSlug,maxResults})` added: `channels.list` (1) -> uploads playlist -> `playlistItems.list` (1/page, ≤50) -> `videos.list` batch (1 per ≤50). Quota ~3 units/channel vs 100/search. Deduplication happens in the pipeline before video creation.
- Topic keyword discovery (`discoverCandidates`, search.list videoDuration=short) retained for candidate generation; long-form results are honestly quarantined/rejected, never labeled Shorts.

## Critical API finding (orientation)
The YouTube Data API v3 exposes **no orientation/aspect field**: probed live — `player.embedWidth/embedHeight` absent (only fixed `480x270` embedHtml), thumbnail dims always normalized landscape (120x90…1280x720) for both landscape videos and genuine Shorts. The pre-existing vertical probe therefore can never confirm YouTube verticality. Classification remains honest:
- `VERIFIED_YOUTUBE_SHORT` only with trusted channel + vertical + duration (not currently attainable via API fields).
- `VERIFIED_SHORT_FORM_LEARNING_VIDEO` with Data-API-verified duration ≤180s + public + embeddable (no Shorts claim). From an admin-trusted channel it may publish (see TRUSTED_CHANNEL_REPORT); from untrusted search results it stays NEEDS_REVIEW.

## Live runs (2026-12-17, Data API enabled, key server-side only)
| Run | Result |
|---|---|
| BBC trusted uploads (25/page) run 1 | 4 candidates, 3 needs-review, 1 orphan (enum defect, repaired) |
| BBC run 2 (after enum fix) | +ff21 candidates deduped 4, **10 approved** → 11 BBC published total |
| freeCodeCamp trusted uploads (25) | 25 new candidates, 0 approved (latest uploads are long courses; correctly quarantined) |
| Topic discovery (3 topics × 5) | 13 new candidates, 0 approved, 11 needs-review, 2 rejected |
| BBC RSS poll (15 entries) | 15 duplicates skipped, 0 new (dedupe vs uploads discovery works) |

## Daily totals after all runs
- Candidates today: **65** (all YouTube, all unique), duplicates today: 0.
- YouTube videos: 66 records; verified 24 (report), eligible published 12.
- Quota consumed by this session's runs: dominated by 3 topic searches (~300 units) + channel searches (~400) + ~15 uploads-discovery units. Well within typical daily quota; no quota-exceeded errors.

## Defects fixed along the way
1. `VideoPermission.shortFormVerificationMethod` enum rejected new honest method names → added `youtube_data_api_duration_embed`, `youtube_data_api_trusted_channel_vertical_duration` (additive).
2. YouTube descriptions >2000 chars exceeded Video schema → truncate to 2000 at creation in all 3 pipelines.
3. One orphan candidate (`4JItWxuy2is`, becomes the first BBC publish) and one candidate-only record (`mIIqpQvEkH8`, 3h course) repaired in place through normal verify+validate flow; neither deleted.
