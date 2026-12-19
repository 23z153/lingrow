# Provider Routing Report

## Diagnosis
No provider-routing defect was found for the affected reel.

- Affected record (`English learning tip 14`, `6b2366f2af6bd35540d7887b`) was stored as `sourceType=lingrow`, `playbackType=html5_video`, `playbackRef=/videos/reel-e2e-eng-14` — the correct player type for a hosted HTML5 asset.
- The frontend player (`frontend/js/discover/discover-player.js`) routes by `playbackType`:
  - `html5_video` (+ safe http/https or relative `/` ref) → HTML5 `<video>`
  - `youtube_iframe` (+ valid 11-char YouTube ID) → official YouTube IFrame
  - unsupported/unsafe → explicit unavailable/blocked state
- YouTube fixture (`M7lc1UVf-VE`, `youtube_iframe`) routed to YouTube IFrame correctly.
- Real MP4 fixture routed to HTML5 video correctly.

## Actual issue
The failure was a **missing media asset / bad static fallback**: the local HTML5 ref pointed to a non-existent file and the server returned SPA HTML (200). This is a media-resolution/serving integrity issue, not player-provider misrouting.

## Fix
- Server now returns 404 JSON for missing `/videos/*` and `/media/*` asset paths (no SPA HTML fallback). This gives a clean media-missing signal.
- Broken fake-fixture records quarantined so they are not routed to any player in student feed.

## Player safety (already present)
- HTML5 error handler shows "Unable to play media." and sets error state.
- Feed cleanup destroys previous player before loading next; failed item does not block scrolling.
- Single active player invariant preserved (1 active item, 1 populated player box observed).
