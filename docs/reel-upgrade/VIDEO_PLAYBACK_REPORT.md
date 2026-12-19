# Video Playback Report

**Scope:** Lazy official YouTube IFrame + HTML5 playback, single-active-player lifecycle, accurate playback state reporting, error/unavailable fallback, cleanup, security and autoplay compliance.
**Environment:** Live Chromium browser against `http://127.0.0.1:5000/#discover` with student session; server PID restarted after code changes; YouTube network access available during tests.

## 1. Player Implementation (`frontend/js/discover/discover-player.js`)

- Supported kinds: `html5` (`playbackType: html5_video`), `youtube` (`playbackType: youtube_iframe`), plus unsafe/blocked and fallback/no-API iframe handling.
- **Official YouTube IFrame API:** script `https://www.youtube.com/iframe_api` loaded lazily once on demand (6s timeout rejects → unavailable/fallback message rather than hanging). Embed built only from validated 11-char video ID (`/^[A-Za-z0-9_-]{11}$/`) using `https://www.youtube.com/embed/<id>` with fixed parameters (`autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1&controls=1&fs=1&enablejsapi=1&origin=...`). No user-controlled embed URLs.
- **Autoplay policy compliance:** players start muted with `playsinline`/`allow="autoplay; ..."`; play requests that are rejected by browser policy are handled gracefully (button/mute affordance, state remains paused/not playing rather than falsely reporting playing). User-initiated Space/action toggles resume playback after interaction.
- **Accurate state reporting (DEF-R6 fix):**
  - YouTube `onStateChange` maps `1` → `playing: true`, `3` → `buffering: true` only (not playing), `2` → paused, `5`/`-1` → cued/ready, `0` → ended.
  - `isPlaying()` returns true only for actual playback (`video.paused === false`/`ended === false` for HTML5; `getPlayerState() === 1` for YouTube). Initialisation/cueing is reported as `ready`/`cued`, and buffering is **not** reported as playing.
- **Stale-request protection:** monotonic `renderSeq`/`seq` token; async player creation callbacks check token before touching DOM; `cleanupPlayer()` increments the sequence and disposes the active player.
- **Cleanup:** YouTube `stopVideo()` (if available) then `destroy()`; HTML5 pauses, clears `src`, calls `load()` and removes listeners; container cleared; active kind/id reset.
- **Unavailable/error handling:**
  - HTML5 `error` event inserts `.reel-player-error` ("Unable to play media."), sets state `error`, notifies `playing: false`.
  - YouTube `onError` (codes 100/101/150 etc.) or API load failure displays `.reel-player-error`/`#discover-player-unavailable` message in the video stage and sets `unavailable: true`, `playing: false`.
  - Unsafe `playbackRef` (`javascript:`, non-https remote, protocol-relative) is blocked with "Blocked unsafe video playback reference."

## 2. Live Playback Evidence

### HTML5 real MP4 fixture (`reel-real-mp4-flower`)

- Active item rendered `<video>` (html5) inside `.reel-player-box`; muted autoplay succeeded.
- Observed: `playerKind: "html5"`, `playerPlaying: true`, state attr `playing`, video `paused: false`.
- Space pause: `paused: true`, `isPlaying(): false`, state attr `paused`.
- Space resume: `paused: false`, `currentTime` advancing (`1.071081s` after ~0.5s), `isPlaying(): true`, state attr `playing`.

### Official YouTube IFrame fixture (`6b2374d806540508759ad27a`, video ID `M7lc1UVf-VE`)

- After navigating down, active player kind `youtube`, one `<iframe class="discover-yt-holder" src="https://www.youtube.com/embed/M7lc1UVf-VE?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1&controls=1&fs=1&enablejsapi=1&origin=http%3A%2F%2F127.0.0.1%3A5000...">`.
- Immediately after navigation/cueing, state was reported accurately as ready/cued with `playing: false` (not falsely marked playing).
- After the official IFrame API initialized and actual playback began, observed `playerState: 1` and feed diagnostics `playerKind: "youtube"`, `playerPlaying: true`, state attr `playing`; remained `playerState: 1` on re-check 3s later.
- This confirms the DEF-R6 mapping fix: only actual playback state `1` is reported as playing; state `3` buffering is separate.

### Single active player & resource cleanup

- Across ArrowDown/ArrowUp/wheel/touch navigation (indices 0→1→2→0→1→5→7→17): `document.querySelectorAll('.reel-item.is-active').length === 1`; `[data-reel-player]` elements with child player content === **1** even with 10/20/30 DOM reels.
- Previous item's player/iframe/video is removed before the new item renders (static regression also asserts only one `renderPlayer(` call site and `cleanupPlayer()` precedes it in `setActiveIndex`).
- Switching to Interests tab: `playerKind: null`, player boxes with children 0, feed state `active: false`; leaving Discover (`setView('dashboard')`): no `.reel-item`, no player children, `playerKind: null`. Returning to Discover rendered fresh feed and active html5 playback.
- Lazy loading: inactive reels render posters/thumbnails only; no YouTube IFrame players are pre-created for non-active items.

## 3. Simulated Playback Error Recovery

- Replaced active HTML5 video source with `/media/definitely-missing-video.mp4` and reloaded:
  - `.reel-player-error` appeared with text "Unable to play media."
  - state attr `error`, `player.isPlaying(): false`.
- Pressing ArrowDown moved to the YouTube fixture; cleanup removed the errored video; the next player initialized normally and reached actual playback (`playerState: 1`, `playing: true`).
- Real YouTube unavailable/embedding-disabled error paths are implemented (`onError` codes 100/101/150 → unavailable message) and covered by static assertions; no live private/embed-disabled video fixture exists in the dev DB to trigger a real YouTube error.

## 4. Security & Compliance Notes

- Only official IFrame embeds; no scraping, downloading, `yt-dlp`/`youtube-dl`, or undocumented endpoints.
- Missing embedding permission is never assumed granted: eligibility remains governed by backend `VideoPermission` (`permissionVerified`, `embedAllowed`, `shortFormVerified`) and strict verified-shorts validation before a video enters the feed.
- The Reel UI does not add XP for watching or liking; existing view/interaction tracking remains server-side.

## 5. Automated Coverage

- `backend/tests/discoverReelUiRegression.test.js` asserts:
  - `playing: data === 1`, `buffering: data === 3`, `cued: data === 5 || data === -1`, `isPlaying` returns `state === 1`, ready/cued state reported as `playing: false`.
  - single `renderPlayer` call site, cleanup ordering, `cleanupPlayer`, `stopVideo`, `destroy`, `renderSeq`.
- Full Vitest suite: **39 files / 372 tests passed**.

## 6. Remaining Limitations

- YouTube playback in staging/production depends on external network reachability, YouTube embed permissions, and browser autoplay policy; the UI reports ready/paused/error honestly if external playback cannot start.
- An actual YouTube "unavailable/embedding disabled" fixture was not available to test live; fallback handling is implemented and unit/static-tested plus HTML5 error recovery was verified live.
- Screenshots capture the HTML5 fixture; YouTube playback was verified via state/diagnostics/iframe inspection rather than a screenshot.
