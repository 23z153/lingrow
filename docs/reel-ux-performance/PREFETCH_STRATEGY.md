# Prefetch Strategy

## Rolling window (max 2 lightweight nodes, rebuilt per activation)
- **Active:** sole live player (unchanged).
- **Next reel:** HTML5 → one hidden `<video preload=metadata muted>` (headers/first bytes only; removed on next activation — never a competing player, never downloads full file). YouTube → one-time `preconnect` to `youtube-nocookie.com` per session; **no** iframe created ahead (official IFrame API still lazy-loads on activation; playback states remain honest ready/cued vs playing).
- **Following reel:** poster `<link rel=preload as=image>` only (when a safe thumbnail URL exists).
- **Distant reels:** untouched (batch prefetch of *metadata* still governed by existing feed prefetch at items−3, page size 10 bounded).

## Why bounded this way
YouTube IFrame creation is the expensive/heavy step and pre-creating players risks autoplay-policy violations, memory bloat, and stale callbacks. Metadata for every feed item is already in the page payload, so the only useful head-starts are media-header warm-up (HTML5) and connection warm-up (YouTube) — both implemented, both capped at one node each, both discarded on navigation.

## Live observation
Sequences tested had YouTube as next item, so observed nodes were preconnect+poster preload (no hidden video node) with players=1 throughout. HTML5-next path is code-covered + static-tested (hidden `preload=metadata` creation, cleanup on activate/destroy) but was not the live sequence in this session — stated honestly rather than claimed.
