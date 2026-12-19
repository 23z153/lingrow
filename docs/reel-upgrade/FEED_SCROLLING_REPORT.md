# Feed Scrolling & Pagination Report

**Scope:** Full-screen vertical Reel feed behavior — navigation inputs, snap scrolling, active-reel management, infinite loading, cumulative 60:40 allocation and failure recovery.
**Environment:** Live app at `http://127.0.0.1:5000` (student `student@lingrow.demo`, Advanced), Chromium browser host with exact-size same-origin iframe harness for viewports; final code (batch size 10, final CSS).

## 1. Scrolling Model

- `.view.view--reel` makes the view non-scrolling; `.reel-feed` is the only scroller (`overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; scroll-snap-type: y mandatory; touch-action: pan-y`).
- Each `.reel-item` is 100% of the feed height with `scroll-snap-align: start; scroll-snap-stop: always`; one reel fills the main area and the page cannot scroll into classroom content.
- **Wheel:** explicit `wheel` listener with `preventDefault`, small delta accumulator and cooldown; one wheel gesture advances at most one reel.
- **Touch:** native CSS scroll-snap on real swipes, plus a lightweight `touchstart`/`touchend` synthetic swipe handler as fallback when `scrollTop` did not change (threshold ~60px vertical, horizontal drifts ignored).
- **Keyboard:** `ArrowDown` / `ArrowUp`, `j` / `k`, `PageDown` / `PageUp` for reels; `Space` toggles play/pause (`preventDefault` so the page does not scroll); inputs/textareas are ignored.
- **IntersectionObserver:** observes `.reel-item` with threshold `0.55`; the dominant visible item becomes active. A programmatic scroll target lock prevents rapid-scroll races/duplicate activations while a smooth scroll is in flight.
- **Single active player:** only the active item calls `renderPlayer`; previous item's player is cleaned up first. Confirmations across navigation: `.reel-item.is-active` count = 1; `[data-reel-player]` elements with children = 1 out of 10/20/30 items.
- **Cleanup:** `destroy()` removes the observer, all listeners/timers, stops and destroys the player, removes `view--reel` / `discover-reel-active`, and removes the report modal. Switching to Interests or leaving Discover (`setView('dashboard')`) resulted in `playerKind: null`, 0 player boxes with children, 0 `.reel-item` nodes, and no reel view/body classes.

## 2. Browser Interaction Evidence (Final Code)

| Check | Result |
|---|---|
| Initial loading state | With a simulated 900ms delayed `getFeed`, `.reel-skeleton` present, skeleton count 1, `aria-busy="true"`, no legacy grid; after resolution 10 real items rendered, skeleton removed, active player playing. |
| Initial render (limit 10) | 10 reels, 1 active, active title "Real MP4 playback fixture (flower)", player html5, `playerPlaying: true`, only 1 player DOM subtree populated, no old grid/booster text. |
| Keyboard ArrowDown | Index 0→1, active count 1, player boxes 1, YouTube item activated. |
| Keyboard ArrowUp | Index 1→0, back to html5 flower; playing true. |
| Space pause/resume | Space → video `paused: true`, `isPlaying(): false`, state attr `paused`; Space again → `paused: false`, currentTime advancing (1.07s), state attr `playing`. |
| Mouse wheel down | Synthetic `WheelEvent(deltaY: 120)` on `.reel-feed` → index 0→1, active count 1, player boxes 1. |
| Touch swipe up | `touchstart` y=560 → `touchend` y=340 → index 1→2, active count 1, player boxes 1, title "English learning tip 14". |
| Like / Unlike | `aria-pressed` false→true (active class true) after click; click again → true→false, persisted via API. |
| Save / Unsave | `aria-pressed` false→true then true→false (active class synced). |
| Report | Modal opened with reason/details; submit returned to feed, modal closed; toast shown. |
| Tab switch / leave module | Interests tab removes reel classes/player; `setView('dashboard')` clears all reels/players; returning to Discover restores fresh feed and playback. |

## 3. Infinite Loading & Request Safety

Implementation in `discover-feed.js`:

- `BATCH_SIZE = 10`; fetch uses `getFeed({ limit: BATCH_SIZE, cursor })` (cursor is the server `FeedSession` id).
- Prefetch triggers near the end (`items.length - 3`) via a single `ensureMore()` path; `if (s.loadingMore) return s.loadMorePromise` guarantees at most one in-flight pagination request.
- Sequence tokens (`s.token !== token || s.token !== feedSeq`) discard stale responses from previous sessions/renders.
- Appends unique reels only: `if (s.byId.has(id)) continue;` plus `byId` map; server also excludes session-served IDs (`FeedSession.servedVideoIds`).
- Preserves session cursor/state across pages; no allocation reset during pagination; never requests full catalog (`limit` bounded server-side 1–50, currently 10).
- Network failure during pagination sets `loadMoreFailed`, does not discard existing items, shows status pill "Couldn't load more reels." with Retry (`data-reel-retry="more"`); Retry re-issues the same cursor request.
- Empty feed returns friendly state with "Choose interests" and Retry. Initial failure shows error state with Retry.

### Browser evidence

| Scenario | Result |
|---|---|
| Navigate from item index 5 to 7 (ArrowDown ×7) with prefetch | Items grew 10 → 20 automatically; `loadingMore: false`, `loadMoreFailed: false`, unique IDs 20/20; no duplicate DOM items; 1 active player. |
| Simulated network failure on cursor request | Existing 20 items preserved; status pill visible with Retry button; active index 17; after Retry → 30 items, 30 unique IDs, status hidden, failed flag cleared. |
| Initial failure simulation | Error state "Couldn't load your Reels" with Retry button, no legacy grid/skeleton; Retry loaded 10 items and playing player. |
| Empty feed simulation | Empty state "No short videos available yet" with "Choose interests" and Retry; Retry loaded 10 items, html5 player playing. |

## 4. Cumulative 60:40 Allocation Results

Server engine tracks `FeedSession.servedInterestCount` / `servedEnglishCount`; each page quota is computed from cumulative target:

`cumulativeInterestTarget = round((servedInterestBefore + servedEnglishBefore + limit) * 0.6)`, `interestQuota = cumulativeInterestTarget - servedInterestBefore`, `englishQuota = limit - interestQuota`. Pools are never traded across categories when depleted; `incompleteBatch`, `depletedCategory`, `depletedCategories`, `allocation` metadata are returned.

### Automated tests (Vitest)

- `discoverReelUpgrade.test.js`: page 1 `limit=5` → 3 INTEREST / 2 ENGLISH; page 2 `limit=5&cursor=...` → 3 / 2; cumulative 10 → **6 INTEREST / 4 ENGLISH**, 10 unique IDs.
- Existing `discover.test.js` / `discoverPhase10*.test.js` suites continue to verify 5=3/2, 10=6/4, 20=12/8, 50=30/20, 100=60/40, depleted-pool incomplete batch metadata, strict verified-shorts gate, no internal leaks.

### Live API check (`reelqa1@lingrow.demo`, server `http://127.0.0.1:5000`)

| Request | Items | INTEREST | ENGLISH | Metadata |
|---|---:|---:|---:|---|
| `GET /feed?limit=10` | 10 | 6 | 4 | incomplete=false, depleted=null, nextCursor present |
| `GET /feed?limit=10&cursor=<p1>` | 10 | 6 | 4 | incomplete=false, depleted=null |
| Cumulative 20 | 20 | **12** | **8** | 20 unique IDs |

### Browser DOM check

- Initial 10 items: dataset allocation counts 6 INTEREST / 4 ENGLISH; 10 unique IDs.
- After auto next batch (20 items): cumulative first 20 = **12 INTEREST / 8 ENGLISH**, 20 unique IDs.
- After retry batch (30 items): 30 unique IDs, 1 active player.

> Fixed during this work: with the previous initial batch size of 8, the first 10 items (8 + 2 from next page) split 7/3 rather than 6/4. Initial batch was set to 10 so the visible first page and first 10 cumulative items satisfy the exact 60:40 rule; the engine still enforces cumulative targets for any batch size. Regression assertion updated to `const BATCH_SIZE = 10;`.

## 5. Remaining Limitations

- Real touch hardware/gesture scrolling could not be exercised; validation used synthetic touch events plus native CSS snap properties and measured scroll behavior in Chromium. Native scroll-snap correctness relies on standard browser behavior.
- A very fast sequence of wheel/key events intentionally coalesces via cooldown to avoid double-advances; this matches the requirement to prevent duplicate/rapid-scroll events.
- The 60:40 ratio for arbitrary small page sizes (e.g., page size 8) obeys the cumulative rounding rule; exact multiples of 5/10/20 are matched by the production batch size of 10.
