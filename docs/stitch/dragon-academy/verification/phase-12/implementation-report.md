# Phase 12A — Discover Realm / LinGrow Reels (Entry Redesign)
## Implementation + Verification Report

## Final status
**PHASE 12A CONDITIONALLY VERIFIED**

Implementation is complete within the approved 12A scope (entry file + append-only CSS). Real read-only browser verification passed for feed/tabs/progress, tab keyboard semantics, tab-switch race, responsive matrix, and reduced motion. No learner mutations were submitted (feed `view` interacts were intercepted/mocked). Subsystem-internal defects (report modal, progress unsave, booster states, backend non-atomic speaking/vocab XP) remain documented for an optional Phase 12B — untouched here by design.

**Path interpretation note:** the authorization named `frontend/js/discover.js`, which does not exist in this repo (verified: `Test-Path frontend/js/discover.js = False`). The actual Discover entry renderer is `frontend/js/discover/discover.js` (per preflight §3 and `index.html:127` script load). The single editable JS file implemented is that entry file; every other file under `frontend/js/discover/` (feed, player, booster, preferences, progress, interactions, api, admin) is byte-identical to its pre-edit hash. This matches the preflight's approved 12A definition ("discover.js entry only").

---

## 1. Summary

Added `.da-discover` DA styling scope to the Discover shell/header/tabs, corrected WAI-ARIA tab semantics with roving tabindex and Arrow/Home/End activation, added a generation token guard for asynchronous tab switching (preferences/progress stale renders can no longer overwrite the current tab; feed abort/cleanup behavior preserved), and added a polite live region for tab loading/loaded/error announcements. No changes to feed, player, booster, preferences, progress, interactions, admin, backend, or APIs.

## 2. Exact modified files and boundaries

| File | Before | After |
|---|---|---|
| `frontend/js/discover/discover.js` | 3,055 B, `24ED369001D79BC04CA776CD74F3813BDB02A4047C02A76A69B57F689DE84910` | 5,975 B, `30B0CBD09C3D9B1064ACD3E729A908852E8B84D75E5D8190EF8074757A127473` |
| `frontend/css/dragon-stitch.css` | 180,469 B, `70E76EEA5C327581F0FB44D0A2CE8BEC6C1750497E4D3FB21567BFA848E99D83` | 184,053 B, `018F9BD597E9E3B30BEF14AEB382B6D09401B45EF959E854000CB0B2283DF6CD` |

Backups: `docs/stitch/dragon-academy/verification/phase-12/discover-entry.js.20261225-142623.bak`, `dragon-stitch.css.20261225-142623.bak`. JS diff: 66 insertions / 17 deletions confined to the entry IIFE (header template, tab wiring, switchTab). CSS: backup is an exact prefix of the new file (append-only `Phase 12A — Discover Realm` block).

## 3. Design implementation

- `.discover-shell` now also `.da-discover`; header restyled as a cobalt DA hero (back button, heading, tabs as pills with active white state), scoped overrides for legacy `discover-*` classes in the Interests/Progress tabs (`.card` surfaces) while reel/feed internals keep their existing `discover.css` behavior untouched.
- Light/dark token sets, Sora/Manrope typography, amber focus-visible rings on the dark header, responsive ≤720/≤420px, reduced-motion transition suppression. No fake metrics/content; header copy and tab labels unchanged.

## 4. Preserved functionality

Route/renderer registration, tab names/order (Reels, Interests, Progress & Saved), `activeTab` resume semantics, back-to-dashboard behavior, `cleanupDiscover()` export and feed/player cleanup on switch/unmount, all `LinGrowDiscover.*` registrations, feed AbortController lifecycle, booster/preferences/progress rendering internals, and every API payload. No parallel implementation added. (Note: `git diff --check` passes; Git may normalize the entry file's LF endings on next touch — content diff is as summarized above.)

## 5. Accessibility improvements (tabs + announcements)

- Tabs: `role=tab`, unique ids (`discover-tab-feed/interests/progress`), `aria-selected` synced, exactly one `tabindex=0` (roving), `aria-controls=discover-tab-body`; panel `role=tabpanel` + `tabindex=0` + dynamic `aria-labelledby`.
- Keyboard: ArrowRight/Left move+activate (automatic activation, matching existing click model), Home/End jump; focus lands on the newly selected tab; Enter/Space remain native button activation. No duplicate requests (single switchTab path).
- Live region (`#da-discover-live`, polite): announces `Loading <tab>…`, `<tab> loaded.`, and load failures — no per-card announcements.

## 6. Lifecycle / race fixes

- `_switchGen` generation counter (closure-local to the entry IIFE; no cross-mount global beyond the existing module pattern) plus per-mount token (`mount._daDiscoverGen`) and `.da-discover` presence check. Each switch increments generation; a renderer finishing after a newer switch cannot leave its stale content in place — the current tab is re-rendered once if the Discover mount is still active. Existing feed AbortController/cleanup untouched; no shared request is aborted by this guard.

## 7. Test results and counts

| Check | Result |
|---|---|
| `node --check frontend/js/discover/discover.js` | PASS |
| `git diff --check -- frontend/js/discover/discover.js frontend/css/dragon-stitch.css` | PASS (LF→CRLF warning only) |
| `npx vitest run tests/discover.test.js tests/discoverInfiniteReels.test.js tests/discoverReelUpgrade.test.js tests/gate3bModuleGates.test.js` | PASS (4 files, 43 tests) |
| Full backend suite | Not rerun (no backend changes) |

## 8. Browser verification

Playwright Chromium against the local app (backend restarted after an environment restart mid-phase; health 200). All `POST .../interact` calls intercepted with mocked responses (feed activation fires `view` interacts in existing code — intercepted so no counters/XP changed). Results: `screenshots/browser-results.json`.
- **Real:** `.da-discover` renders; tab semantics verified in DOM (one selected/`tabindex=0`, controls/labelledby wired); reel area renders; ArrowRight → Interests selected + labelledby + focus on tab; Home → Reels; Progress tab renders real stats (`Words Learned 0 · Quiz Accuracy 100% · Discover XP 20 · Quiz attempts 1`); matrix 1440/768/390 × light/dark screenshots, no horizontal overflow (diff=0); reduced-motion matched with tab transition `1e-05s`; keyboard focus sample visible; 0 page errors.
- **Race:** delayed (3s) real progress GET, switched Progress→Interests; after stale completion the Interests tab remained selected and its content intact (no stale progress overwrite). Screenshot `race-tabs-after-switch.png`.
- No like/save/report/quiz/speaking/vocab-save/interests-PUT submissions were made (mocked or not invoked).

## 9. Screenshots and evidence

`docs/stitch/dragon-academy/verification/phase-12/screenshots/`: `feed-{1440,768,390}-{light,dark}.png`, `feed-1440-light-real.png`, `interests-1440-light-real.png`, `progress-1440-light-real.png`, `race-tabs-after-switch.png`, `feed-1440-reduced-motion.png`, `browser-results.json`. Preflight + baseline in same directory.

## 10. XP/progress integrity

Read-only DB checks (demo): before `xp=2517, discoverXp=20, quizAttempts=1, interactions=137, saved=1`; after — **identical**. No real submissions; feed `view` interacts were intercepted (mocked count recorded in browser-results.json).

## 11. Remaining defects and limitations (Phase 12B candidates, untouched)

- Report modal: no pending guard (duplicate reports/reportCount inflation), no Esc/focus trap/return (`discover-interactions.js`).
- Progress unsave: no pending guard or error handling (unhandled rejection path) (`discover-progress.js`).
- Booster quiz submit re-enables after success (attempt inflation; backend XP remains first-only) (`discover-booster.js`).
- Backend speaking/vocab-save XP claim is non-atomic (concurrent duplicates could double-award +15/+5); quiz path is already atomic — backend maintenance item.
- Real microphone/TTS acoustics and YouTube playback audibility not verified in headless Chromium (player error states exist in code).
- Full backend suite not rerun (no backend changes).

## 12. Phase 1–11 integrity

Unchanged spot-verified: all other `discover/*` files (feed `0955FE2C…`, player `7D57CE02…`, booster `CF219469…`, preferences `6C7BD0D6…`, progress `48942252…`, interactions `8C658E83…`, api `6DB57CA0…`, admin `4E22501C…`), `discover.css B424D83D…`, `index.html C654900B…`, `app.js 3A6E5B0F…`, `api.js E4FA0947…`, `routes/discover.js C75CA53E…`, plus Phase 1–11 files from preflight table (all match). `git diff --stat -- frontend/js/discover/` shows only `discover.js` changed. No backend/API/HTML/shared-speech/asset/dependency changes. No commit.

Rollback: restore both `*.20261225-142623.bak` backups; `node --check` + targeted discover vitest; confirm hashes.

## 13. Final Git status

```
 M frontend/index.html
 M frontend/js/discover/discover.js
 M frontend/js/map-home.js
 M frontend/js/views-dragon-academy.js
 M frontend/js/views-idioms.js
 M frontend/js/views-reading.js
 M frontend/js/views-simulator.js
 M frontend/js/views-student.js
 M frontend/js/views-weakwords.js
 M frontend/js/views-world-stage.js
?? docs/stitch/
?? frontend/css/dragon-stitch.css
?? frontend/img/stitch/
?? opencode.jsonc
```
(Pre-existing Phase 1–11 set + expected `frontend/js/discover/discover.js` modification.)

**PHASE 12A CONDITIONALLY VERIFIED**
