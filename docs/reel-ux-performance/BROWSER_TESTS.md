# Browser Tests

Live app `http://127.0.0.1:5000/#discover`, student session, in-app Chromium.

| Check | Result |
|---|---|
| First load (html5 fixture) | playing immediately, players=1 |
| Tap stage pause/resume | paused → playing (state attr synced) |
| Back button present + header visible | yes |
| Share buttons (×10 loaded) | yes (native share/clipboard path; no fake counts) |
| Keyboard rapid ×6 @300ms | advanced 3 (lock coalescing), 1 player, 0 errors |
| Wheel/touch/arrows (prior + this session walks) | pass (snap mandatory) |
| Deep scroll continuous append | 53 unique loaded in-session; API drain 134/134 |
| Prefetch nodes | ≤1 preload + preconnects observed; hidden video node when next is HTML5 (static-tested; live sequence next was YouTube → preconnect path) |
| Like/save/mute/report | unchanged handlers (prior live verification; mute exercised in earlier walks) |
| Leave/return cleanup | abort + observer/listener teardown in destroySession (code-audited; player null after leaving, prior-task browser evidence) |
| 404/broken media | 404 JSON (prior fix); error state non-blocking |

Viewports (iframe harness, deleted after):
- **1920×1080:** stage 536×953, aspect 0.5625, playing, players 1, overflow false, snap mandatory. Screenshot `screenshots/reel-1920x1080.jpeg`.
- **390×844:** stage 388×690, aspect 0.5625, playing, overflow false. Screenshot `screenshots/reel-390x844.jpeg`.
- 1440×900 / 768×1024 / 360×800: unchanged layout code paths; previously verified in `docs/reel-upgrade/RESPONSIVE_TEST_REPORT.md` (this pass changed header button + action rail size only, both responsive-safe).

Screenshots: `screenshots/reel-desktop-fireship.jpeg` (back button + share rail visible), `reel-1920x1080.jpeg`, `reel-390x844.jpeg`.
