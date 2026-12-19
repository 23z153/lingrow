# Phase 10D — Browser Acceptance

Environment: production-mode server on ephemeral MongoMemoryServer DB, seeded demo student/teacher/admin; Playwright + system Chrome. Viewports: desktop 1280×800, tablet 768×1024, mobile 390×844.

## Race/stabilization scenarios (new in 10D)
Desktop + mobile, all passing, 0 page errors:
1. Immediate post-login Discover navigation (no settle) → feed visible with correct card.
2. Rapid Discover→Dashboard→Discover ×3 (120ms gaps) → final Discover visible, exactly one player.
3. Rapid next×5 → single player, no duplicates.
4. Logout during pending navigation → login screen visible, app inactive, no stale UI.
5. Login→logout→login cycle ending on Discover → clean.

## Playback acceptance (3 live YouTube videos + owned html5)
Per viewport, 5 cards probed with explicit waits (`waitForFunction` iframe/video present, then user click + API state probe):

| Viewport | IFrame created | API ready | Correct ID | Cued | Playing |
|---|---|---|---|---|---|
| Desktop | ✅ 3/3 YT cards | ✅ | ✅ | 1 | **2** |
| Tablet | ✅ 3/3 | ✅ | ✅ | 3 | 0 at probe instant (play requested) |
| Mobile | ✅ 3/3 | ✅ | ✅ | 2 | 1 (+playing observed in prior run) |

Mute-first on every embed (`autoplay=0&mute=1`), single iframe per card (count never >1), responsive box sizes (418×606 / 742×776 / 364×639), allocation pill present, next/prev navigation working. Error handling: coded unavailable messages for 100 vs 101/150/152 (Phase 10B/10C evidence retained; no error triggered in final runs). Console noise limited to YouTube embed measurement CORS requests (third-party, recorded separately from app errors: 0 page errors).

## Role flows
Staging harness (45/45) covers student/teacher/admin login → dashboards, role gates (403s), section isolation, Discover interests/like/save/booster APIs, admin moderation+approve/reject+audit, session rotation/reuse/logout — all on desktop+mobile (student also tablet).

## Screenshots
`%TEMP%\phase10c-desktop.png`, `phase10c-tablet.png`, `phase10c-mobile.png` (playback runs; desktop screenshot after stabilization shows the live feed card).
