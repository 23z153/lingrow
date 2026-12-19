# YouTube Discovery Scaling

## Provider (`YouTubeProvider.discoverUploads`)
Now paginates `playlistItems.list` with `nextPageToken` for up to `maxPages` (default 1 for compat; pipeline passes cfg `DISCOVER_TRUSTED_MAX_PAGES` default 4, route ≤20), batching `videos.list` per page (≤50 IDs), returning `{candidates, quotaUnits, uploadsPlaylistId, nextPageToken, exhausted, pagesProcessed}`. `onPage` callback fires after each page so the pipeline persists the checkpoint mid-run (interrupt-safe). Cached `uploadsPlaylistId` skips the `channels.list` call on later runs. Topic `search.list` cap raised 15 → 50 (API max). All candidates still flow through classifyYouTubeEvidence → permission → classification → validate → automation gates; search/uploads never claim Shorts status (Data API has no orientation field — see prior reports).

## Pipeline (`runTrustedChannelDiscoveryCycle`)
- Per channel: reads `uploadsCheckpointToken` + cached playlist id, processes bounded pages, dedupes by candidate/video (existing), writes checkpoint after **every page** via `onPage`, clears checkpoint when exhausted, stamps `lastDiscoveredVideoAt/totalVerified`.
- Bounded concurrency: channels processed sequentially in one locked cycle (fair, quota-safe); scheduler timer every poll interval (30m) resumes checkpoints — no historical re-ingestion (Run 2: 300 new, **0 duplicates**).
- Channels: BBC Learning English + freeCodeCamp.org (settings preserved) + **Fireship** registered 2026-12-18 after search inspection (@fireship, 4.36M subs; trusted + auto-approve/publish enabled by admin PATCH, audited).

## Live scaling evidence (2026-12-18)
| Run | Pages | New candidates | Duplicates | Auto-published | Quota units |
|---|---:|---:|---:|---:|---:|
| BBC+Fireship run 1 (3 pages/ch) | 6 | 274 | 26 | 53 | 14 |
| Run 2 (resume) | 6 | 300 | 0 | 67 | 12 |
Daily unique candidates: **580/1000**. Eligible published today: 120 (feed total incl. prior fixtures: 134). Sustainable capacity: ~3 units/page → even 20 pages/day/channel ≈ 60 units/channel; the constraint is now genuine short-form supply per channel catalog + daily budget (8000 default), not code limits. No unlimited claim.
