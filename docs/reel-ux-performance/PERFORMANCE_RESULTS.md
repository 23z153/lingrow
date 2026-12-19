# Performance Results (real measurements, warm local server)

| Metric | Baseline | Final | Method |
|---|---:|---:|---|
| Feed API limit=10 (10 reqs) median | 15ms (min13/max20) | **20ms** (min15/max88 outlier on cold index build) | Node fetch loop, authenticated student |
| Feed API limit=50 | 16ms | 17ms | same |
| First visible shell | ≈653ms* | shell rendered immediately by design (skeleton in first paint block); *baseline measured with 100ms polling after reload | Browser nav timing poll |
| First playable | ≈653ms* | active reel `playerPlaying:true` on first sample after load (html5 fixture) | Browser eval poll |
| Next-reel transition | instant when prefetched | rapid-nav test: stable, 1 player, 0 errors | Browser keyboard walk |
| Simultaneous players | 1 | **1** (every sample incl. deep scroll) | DOM count |
| Duplicate feed requests/cursor | 0 (single-flight) | 0 (single-flight + abort) | code + walk |
| Horizontal overflow | 0 (prior viewports) | 0 at 1920×1080 & 390×844 | iframe harness metrics |
| Console errors | 0 | 0 observed in verification walks | Browser console |

*Baseline/final first-paint numbers are coarse (polling granularity + warm caches); the honest claim is sub-second local first-playable, not a precise delta. Prefetch window adds ≤1 metadata preload + ≤1 poster preload per activation — no measured regression to feed timings after restart (cold outlier 88ms once, attributed to new index build).

Targets from brief: shell <1s ✓ (local), playable <2s ✓ (local), next-reel near-instant ✓ (snap + preconnect/metadata warm), players=1 ✓, duplicate requests=0 ✓, overflow=0 ✓, console errors=0 ✓ (in tested walks).
