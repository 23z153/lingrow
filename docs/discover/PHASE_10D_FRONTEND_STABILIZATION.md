# Phase 10D — Frontend Stabilization (view-switch race)

## Objective
Fix the residual stale-renderer paint race left after Phase 10C's loader fix; prove with repeatable browser tests.

## Root cause (two distinct races)
1. **Loader wipe (fixed Phase 10C):** `setView`'s 120ms loader wiped `#view-inner` while an async renderer was still fetching, destroying its shell.
2. **Completion-order painting (fixed here):** concurrent `setView` calls (login→`enterApp` dashboard render, hashchange, fast user clicks) raced — whichever async renderer *finished last* painted, not whichever was *requested last*. The dashboard's in-flight render could overwrite Discover after a fast post-login click; `logout()` likewise did not invalidate in-flight renders.

## Fix (frontend/js/app.js, minimal)
- **Generation token** `S._viewSeq` incremented on every `setView` and on `logout()`.
- **Serialized render queue** `S._viewRenderPromise`: a navigation waits for the previous renderer to finish, then drops itself if superseded (`viewToken !== S._viewSeq`). Latest click always wins; completion order can no longer repaint stale views.
- Loader wipe additionally requires token currency (keeps the 10C paint guard).
- `logout()` bumps the token and resets the queue so pending renders cannot resurrect app content over the login screen.
- Player introspection hooks (`getPlayerState/getVideoId/playVideo` on `LinGrowDiscover.player`) added in `discover-player.js` for testability; cleanup already destroyed the previous player on every card change.

## Reproduction / regression evidence (Playwright, desktop + mobile)
Scripted scenarios, all passing on both viewports with 0 page errors:
1. Login → **immediate** Discover navigation (no settle sleep): feed visible, correct card.
2. Rapid Discover→Dashboard→Discover ×3 (120ms gaps): final Discover visible, exactly one player.
3. Rapid next×5: single player, no duplicates, titles advance.
4. Logout while a navigation render is pending: login screen visible, `#app` inactive, no stale UI.
5. Repeated login→logout→login cycle ending on Discover: clean.
Regression guard: `backend/tests/frontendRace10D.test.js` asserts the token/queue/loader guards exist in served `app.js` (full suite §8).

## Changed files
`frontend/js/app.js`, `frontend/js/discover/discover-player.js`, `backend/tests/frontendRace10D.test.js` (new).

## Known limitations
A renderer already past the token check when logout occurs may still finish painting into the (hidden) mount; the login screen remains on top and the next navigation overwrites it — no user-visible stale UI observed in tests. A full AbortController-based cancellation of in-flight fetches would be a larger change and was not justified. Event-listener lifecycle for Discover (keydown handler) was already detach-on-render and remains unchanged.
