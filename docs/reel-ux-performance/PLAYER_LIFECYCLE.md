# Player Lifecycle

Unchanged single-active-player invariant (one `renderPlayer` call site, cleanup-before-init, sequence tokens). This pass adds resource discipline around it:

- **AbortController:** each feed session owns a controller (`frontend/js/api.js` gained optional `{signal}` passthrough; `discover-api.getFeed` forwards it). Initial + pagination fetches pass the session signal; `destroySession` aborts in-flight requests; `AbortError` is swallowed by feed (no error flash, no stale overwrite — existing token guards remain as second layer).
- **Prefetch nodes lifecycle:** hidden preload elements created per activation in `preparePrefetchWindow`, discarded at next activation (`clearPreloads`) and on destroy. Never players.
- **Poster window:** `prunePosterWindow` unloads poster `src` beyond ±3 reels (restores on approach), bounding decoded-image memory in long sessions instead of removing DOM (scroll geometry/back-scroll preserved).
- **Rapid navigation:** nav-lock coalescing retained; browser test 6 presses @300ms advanced 3 reels with 1 player, 0 errors, no stale player takeover.
- **Errors:** HTML5 error → stage error state (non-blocking, retry via navigation); YouTube onError → unavailable state; missing local media → 404 JSON (prior fix, never HTML-as-video); autoplay policy → muted autoplay + honest paused/ready states. Failed items never count as playable/viewed-for-XP (view tracking only fires on activation render, unchanged).

Verified live: players-with-children = **1** at every sampled step (initial, tap toggles, rapid nav, deep scroll).
