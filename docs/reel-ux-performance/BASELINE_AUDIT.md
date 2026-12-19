# Baseline Audit

Backup: `C:\Users\HP\AppData\Local\Temp\opencode\backups\lingrow-ai-reel-uxperf-20261218-182301` (650 files, SHA256 `E43EF1FAEC396487FC39A032CDD1488C7736C641D1C4C2AA77ECC233198B6E62`). Branch `security/phase9-staging-operational-readiness` @ `712d768`. Scope confined to Discover/Reel (`frontend/js/discover/*`, `frontend/js/api.js` additive signal option, `frontend/css/discover.css`, `backend/src/models/discover/Video.js` index).

## Baseline implementation (already strong, preserved)
- Full-screen snap reel: `.view--reel` non-scrolling shell, `scroll-snap-type:y mandatory`, 9:16 stage responsive (0.5625 at all prior viewports), IntersectionObserver (0.55) + programmatic target lock, wheel accumulator/cooldown, touch fallback, keyboard incl. Space.
- Single-active-player SPIKE-free lifecycle: only active item renders player; cleanup before next; YouTube state honesty (playing only on state 1).
- Infinite feed: cursor (FeedSession), batch 10, prefetch at −3, single-flight + stale-token guards, dedupe by id, retry pill, exhausted state; 60:40 cumulative with stranded-fill.
- States: skeleton shimmer, empty, error+retry, pagination retry; `prefers-reduced-motion` honored.

## Baseline gaps found vs this brief
1. No back button in Reel header. 2. No share control. 3. No tap-on-video play/pause (Space only). 4. No next-reel media prefetch (batch prefetch only). 5. Feed fetches not abortable (sequence guards only). 6. Distant poster bitmaps retained for whole session. 7. Feed candidate query lacked a status+language+pipeline compound index.

## Baseline measurements (warm local, same machine)
- Feed API `limit=10` ×10: min 13ms, **median 15ms**, max 20ms; `limit=50`: 16ms.
- Browser cold-ish reload (100ms polling): shell/first-visible/first-playable all first observed ≈**653ms** after navigation start (coarse sampling).
- Players: 1. DOM: 10 items initial batch.
