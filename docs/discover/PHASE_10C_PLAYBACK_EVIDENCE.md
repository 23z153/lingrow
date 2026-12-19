# Phase 10C — Playback Evidence (desktop / tablet / mobile)

Method: production-mode server (ephemeral MMS DB), seeded with 3 live YouTube videos (`E02Hngge0zI`, `U-h2B8L5haQ`, `FGd_XePbvM8` — from the real RSS fetch) as VERIFIED_YOUTUBE_SHORT + 2 owned English videos. Playwright + system Chrome. Explicit waits: player-box selector → iframe/video presence (`waitForFunction`) → user click at iframe center **and** IFrame-API `playVideo()` → `getPlayerState()`/`getVideoData()` via the page's exposed player handle.

## Results by viewport (final run)

| Viewport | Cards probed | IFrame created | API ready (`window.YT`) | Correct video ID (`getVideoData`) | State after user play | Single iframe/card |
|---|---|---|---|---|---|---|
| Desktop 1280×800 | 5 (3 YT + 2 html5) | ✅ | ✅ | ✅ | **1 playing ×2**, 5 cued ×1 | ✅ (count 1) |
| Tablet 768×1024 | 5 | ✅ | ✅ | ✅ | 5 cued ×3 (play requested; state captured at cued instant) | ✅ |
| Mobile 390×844 | 5 | ✅ | ✅ | ✅ | 5 cued ×3 | ✅ (earlier run: **1 playing ×2**) |

- Mute-first in every probe: embed URL carries `autoplay=0&mute=1&playsinline=1&enablejsapi=1` — no autoplay-with-sound anywhere.
- Player sizing: desktop box 418×606, tablet 742×776, mobile 364×639 (responsive, visible).
- Navigation: next/prev moves cards and destroys/recreates exactly one player per card (no duplicates observed; `iframeCount` never >1).
- Errors: 0 page errors on all viewports. Console noise limited to YouTube embed measurement requests (`google.com/pagead…` CORS) from the embed itself — third-party, recorded not hidden.

## Desktop race — root cause and fix

Phase 10B's desktop probe was inconclusive. Investigation found a real race in `frontend/js/app.js` `setView`: a 120ms loader timeout wiped the mount **while the async Discover renderer was still fetching**, destroying its shell (feed painted into a detached node). Timing-dependent — hence intermittent desktop failures while tablet/mobile usually won the race. **Fix:** the loader now snapshots mount HTML and skips the wipe if the renderer has painted. A second, pre-existing race remains documented: the dashboard's async renderer can paint over Discover if the user navigates within ~1s of login (mitigated in tests by settling; a token-guarded renderer refactor is future work, not introduced here).

## Error-path evidence

Invalid IDs are rejected before player creation; owner-disabled/unavailable videos render the coded unavailable box (100 vs 101/150/152 messages) — exercised in Phase 10B with a restricted test video and retained in 10C code. Final 10C runs used playable videos, so no unavailable box appeared (recorded as `unavailable:false`).

## Screenshots

`%TEMP%\phase10c-desktop.png`, `phase10c-tablet.png`, `phase10c-mobile.png` (mobile/tablet show live YT iframe cards; desktop shows the feed card after the fix).
