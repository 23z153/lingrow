# LinGrow AI — Dragon Academy Phase 2 (Academy World / Map) — Implementation Report

- **Branch / HEAD at start:** `ui-redesign/dragon-map-shell` @ `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`
- **Backup tag (unmoved):** `backup/pre-dragon-phase1` @ same SHA
- **Verified:** 2026-12-24 (local backend on `http://127.0.0.1:5000`, Google Chrome via `backend/node_modules/playwright-core`)
- **Commit:** none made (per instructions)

## 1. Exact changed files

Phase 2 changed only the two allowed files in the working tree:

1. `frontend/js/views-dragon-academy.js` (tracked, modified)
   - Only the `VIEW 2` banner comment and `VIEW_RENDERERS['kingdoms']` (from line 1384) plus its local helpers were replaced. Everything before the banner and everything from `VIEW_RENDERERS['adventures']` onward is byte-identical to the pre-Phase-2 backup (verified programmatically, see `checks.integrity` in `browser-verification.json`).
   - One late, minimal addition inside the kingdoms renderer: first-visit scroll normalization (`#view.scrollTop = 0` on mount). `setView` still restores a saved scroll position afterwards when the map is revisited.
2. `frontend/css/dragon-stitch.css` (untracked Phase 1 file; **append-only**)
   - Appended 34,639 chars of `.da-map`-scoped styles after the existing Phase 1 content. The pre-existing prefix (43,939 bytes) is byte-identical to the backup; no existing tokens or `.da-home` rules were modified (verified programmatically).

Pre-Phase-2 backups + SHA-256 hashes: `backups/baseline-hashes.json` and
`backups/views-dragon-academy.js.20261224-185436.bak` (SHA-256 `C9149A91…D91355`),
`backups/dragon-stitch.css.20261224-185436.bak` (SHA-256 `971732E5…47618B31`).

`git status` still shows the pre-existing Phase 1 modifications to `frontend/index.html` and
`frontend/js/map-home.js`. Phase 2 did not touch them; their SHA-256 hashes are unchanged from the
Phase 2 baseline (see §7). No other tracked files were modified by Phase 2.

## 2. Implemented UI features

- Page header: “Back to home”, tier/level chip, dynamic “N of M modules open at your level” chip,
  eyebrow, **Academy World** heading, and supporting copy that explains the honest-progress rule.
- Filters: **All / In Progress / Completed**, each with a real derived count in parentheses,
  `aria-pressed` state, keyboard-focus retention after repaint, and live-region announcements.
- **Desktop (≥1025px):** cartographic board (“Map of the realms”) with the five real regions as
  map-like cards (existing local artwork, winding route connectors), plus a selected-region
  **inspector** showing realm fantasy name, access, completion state, module-access progressbar
  (real numerator/denominator), and the module list.
- **Mobile/tablet (≤1024px):** the inspector becomes the selected-realm spotlight and a vertical
  winding region list appears below it; selecting a list item updates the spotlight.
- Real module rows for all shell modules with locked/unlocked indicators, plain names, status
  (“In progress” / “Completed” / “Not started” / “Progress unavailable” / “Locked”), real summary
  lines, per-module detail (e.g. “N in review”), and unlock text (“Reach Intermediate …”) on locked rows.
- States: loading skeletons, partial-failure alert naming the failed source(s) with Retry,
  fatal error panel (“We couldn't load the academy map data… No placeholder progress is shown.”)
  with Retry, and honest empty states for filtered views (board, inspector, and mobile list),
  including a “Show all realms” action.
- Accessibility: native buttons only (no nested interactive elements), descriptive `aria-label`s
  including lock requirements, polite live region for filter/selection announcements, focus
  restoration after repaint, visible `:focus-visible` outlines, ≥44px touch targets, and
  `prefers-reduced-motion` support (route animation and transitions collapsed, no hover lift).
- Theme: existing Stitch tokens in both light and dark (`data-theme`), existing artwork only
  (`region_grammar_castle.jpg`, `region_vocab_library.jpg`, `region_speaking_arena.jpg`,
  `region_whispering_grove.jpg`, `region_world_stage.jpg`, with CSS/icon fallback via `is-broken`).

## 3. Real data sources used

All data comes from existing authenticated `Api` wrappers, called only when the corresponding
module is accessible at the user's level (see §5). Percentages are shown only where a real
numerator and denominator exist (grammar topics, vocabulary words, idiom expressions, lessons,
adventure quests, module-access counts).

| Module(s) | Source |
| --- | --- |
| listening, read-aloud | `Api.dashboardOverview()` → `overallActivity.{listeningCount, readAloudCount}` |
| grammar | `Api.grammarProgress()` → `{completedCount, totalTopics}` |
| vocabulary | `Api.vocab()` → array, `mastered` flags |
| idioms | `Api.getIdiomsStats()` → `{total, mastered, states}` (detail = learning+familiar+strong) |
| weakwords | `Api.getWeakWordsDaily()` → `{wordsLearntToday, dailyGoal, totalWordsLearnt}` |
| lessons | `Api.lessons()` → array, `completed` flags |
| reading | `Api.readingProgress()` → `{totalCompleted}` |
| story | `Api.myStoryAttempts()` → array length |
| situational | `Api.mySituationalAttempts()` → array length |
| simulator | `Api.simulationStats()` → `{totalSessions}` |
| world-stage | `Api.worldStageStats()` → `{totalSessions}` |
| peer-gd, peer-1on1 | `Api.myPeerSessions()` → shared count (see Limitations) |
| debate | `Api.myDebateAttempts()` → array length |
| exams | `Api.myExams()` → `{exams[].attempt.status}` |
| adventures | `Api.getChallenges()` → `levels[level].{total, completed}` summed |
| discover | no progress API exists → honest “Progress is tracked inside Discover.” |

Completion semantics: a module is “Completed” only when its API provides a reliable completion
total and the user has completed all of it. A region is “Completed” only when every module in it
is reliably established complete; otherwise the card/inspector shows “Progress unavailable”
(with per-module recorded activity still shown). “In Progress” = verified activity and not
completed. No Stitch prototype names, XP, percentages, or quest counts are used anywhere; the
Advanced verification run compared every rendered summary line against a fresh direct API fetch
(`checks.responsiveTheme.advanced-desktop-light-1440.apiCompare`) — all matched.

Real derived states observed: Advanced — Build/Listen/Speak/Together “In progress”, Prove
“Progress unavailable”, filters All (5) / In Progress (4) / Completed (0). Intermediate
(`reelqa1@lingrow.demo`, zero recorded activity) — all five “Progress unavailable”, filters
5 / 0 / 0. Beginner matrix (see §9) — Build/Listen/Speak “In progress”, Together “Locked”, Prove
“Progress unavailable”, filters 5 / 3 / 0.

## 4. Responsive and theme test results

11-case Playwright matrix (`checks.responsiveTheme` in `browser-verification.json`), all passing
(`checksFailed: 0` overall):

- Advanced (real onboarded account `student@lingrow.demo`): 1440×1000, 768×1024, 390×844 × light/dark.
- Intermediate (real account `reelqa1@lingrow.demo`): 1440×1000 light/dark, 390×844 light.
- Beginner front-end matrix (see §9): 1440×1000 light, 390×844 light.

In every case: all 5 regions render with correct names, access text (“N of M modules open” /
“Locked”), exactly one selected region, correct filter counts, local artwork loaded (no broken
images), no horizontal document overflow and no `.da-map` element outside the viewport, desktop
board visible ≥1025px and hidden ≤1024px with spotlight + vertical list shown instead, theme
token applied, and zero console/page errors and zero failed requests originating from the map.
Mobile touch check: all visible map buttons ≥44px in both dimensions (minimum 115×44).

## 5. Navigation and access-control results

- **All 18 modules navigated successfully** from the map on Advanced (grammar, vocabulary,
  idioms, weakwords, lessons, listening, reading, discover, story, read-aloud, situational,
  simulator, world-stage, peer-gd, peer-1on1, debate, exams, adventures).
  Peer-GD lands on `#peer-tab-gd` active with its section visible; Peer-1on1 lands on
  `#peer-tab-1on1` active with its section visible (`checks.navigation`).
- **Back navigation:** “Back to home” returns to the Phase 1 Home (`.da-home`), and Home's
  “Open full map” (`[data-map-kingdoms]`) reopens the map. Verified on Advanced desktop.
- **Locked modules:** every locked module for Intermediate (world-stage, debate) and for the
  Beginner matrix (idioms, read-aloud, simulator, world-stage, peer-gd, peer-1on1, debate) was
  clicked: the existing level-lock modal appears with the correct module name, required level,
  current level, and progression button; the user stays on `kingdoms`; and no map API request
  results from the locked click. Unlock explanations on rows match `moduleMinLevel`/`unlockText`.
- **World Stage** remains Advanced-gated (modal screenshot:
  `modal-world-stage-advanced-gate-1440-light.png`).
- **Gated-API skipping (map load, per level):** Advanced requests all 15 map sources once;
  Intermediate requests 13 (no `/api/world-stage/stats`, no `/api/debate/attempts/me`);
  Beginner matrix requests 10 (additionally no idioms/simulation/peer). `/api/dashboard/overview`
  is always requested (ungated) and supplies listening/read-aloud counts. No `/api/discover` call
  is ever made by the map.
- **Keyboard/ARIA:** map `<h1>` receives focus on open; Tab order reaches filters first with a
  solid 3px focus outline; Enter on a region selects it, updates the inspector, restores focus to
  the pressed region, and announces via the polite live region; Enter on a module navigates.
  No unnamed buttons, no nested interactive elements, progressbar ARIA values all within 0–100.
- **Reduced motion:** with `prefers-reduced-motion: reduce`, route animation is `none`, card
  transition duration collapses to ~0s, and hover transform stays `none`.
- **States via route interception:** loading skeletons (32 skeleton elements) resolve to data;
  aborting only `/api/idioms/stats` shows the partial alert naming “Idioms & phrasal verbs”, the
  idioms row reads “Could not load Idioms & phrasal verbs.”, other regions still render, and
  Retry recovers real data (“1 of 24 expressions mastered”); aborting all map endpoints shows the
  fatal panel with no placeholder data, and Retry recovers the full map. Empty-filter states for
  Completed (Advanced) and In Progress (Intermediate) verified with screenshots.

Diagnostics attribution (full lists in `browser-verification.json`): 17 console errors = 16
deliberate `net::ERR_FAILED` aborts in the states scenario + 1 expected 403 from the deliberate
onboarding-blocked Beginner probe; 17 failed requests = the same 16 aborts + 1 aborted Discover
YouTube embed on leaving Discover; 1 page error (`$$ is not defined`, step `debate`) occurred
inside the Debate module view during the all-module click-through. Map scenarios themselves
produced zero console/page errors and zero failed requests.

## 6. Automated test results

- `node --check frontend/js/views-dragon-academy.js` — **OK**.
- `git diff --check` — **exit 0** (only pre-existing CRLF warnings for protected
  `frontend/index.html` / `frontend/js/map-home.js`).
- Vitest (repository command, from `backend/`):
  `$env:NODE_ENV='test'; npx vitest run tests/gate4FrontendIntegration.test.js tests/gate3bModuleGates.test.js tests/levelAccess.test.js tests/frontendRace10D.test.js tests/personalDashboardDailyChallenge.test.js`
  → **Test Files 5 passed (5), Tests 63 passed (63)**. Log: `vitest-phase2.log`.

## 7. Phase 1 integrity verification

- `frontend/js/map-home.js` SHA-256 `F1294677…645` and `frontend/index.html` SHA-256
  `C654900B…41334` — **unchanged** vs the Phase 2 baseline.
- All 25 Phase 1 verification files under `docs/stitch/dragon-academy/verification/` —
  **unchanged** (byte hashes compared in `checks.integrity`).
- Existing `dragon-stitch.css` prefix byte-identical to backup (append-only); `views-dragon-academy.js`
  changed only inside the kingdoms section (prefix/suffix comparison).
- Home renders `.da-home` with 5 path nodes before and after map navigation; screenshots
  `home-advanced-1440-light-open-map.png` and `home-after-back-1440-light.png`.

## 8. Backend/API/database untouched confirmation

No backend files, API wrappers (`frontend/js/api.js`), shell (`shell.js`), app (`app.js`), or
`index.html` were modified by Phase 2; no migrations, schema, or seed/data edits were made; no
new dependencies, frameworks, CDNs, or remote artwork were introduced. The only write-adjacent
traffic during browser verification was the application's own normal behavior when a signed-in
demo student opens modules (e.g. Discover's video-interact beacon, recorded separately in
`checks.navigation.moduleOriginatedNonGet`).

## 9. Known limitations

1. **18 vs “20” modules:** the requirement text lists modules totaling 18 (5+4+4+3+2), matching
   the real shell `REGIONS`. The map renders the real 18 and computes counts dynamically; no
   modules were invented to reach 20.
2. **No onboarded Beginner account exists:** every seeded Beginner account has
   `onboardingCompleted=false`, so the app redirects to onboarding and the backend returns
   403 “Onboarding required” for map APIs (verified live; screenshot
   `actual-beginner-onboarding-gate-1440-light.png`). Beginner lock behavior was therefore
   verified with the real Advanced session plus an in-memory `S.user.level='Beginner'` override
   (front-end matrix only, clearly labeled `beginner-matrix-*` screenshots/JSON). No DB writes
   were made to fake an onboarded Beginner.
3. **Intermediate interests gate:** `reelqa1@lingrow.demo` has `interestsOnboardingCompleted=false`;
   verification set that flag in browser memory only to reach the map. All API data and level
   gates for that account are real.
4. **Peer mode split unavailable:** `PeerSession` has no mode field, so Group discussion and
   Peer practice share the same recorded peer-session count with an explicit note, rather than
   invented per-mode counts.
5. **Discover completion unavailable:** no progress API exists for Discover; shown honestly.
6. **Pre-existing Reading race (outside boundary):** returning from Reading within ~200ms of
   entering it lets the Reading renderer (`frontend/js/views-reading.js`: unconditional
   `mount.innerHTML` after `await`, no view guard) overwrite the freshly mounted map, leaving a
   blank view with `S.view='kingdoms'`. Reproduced standalone; normal use (student spends time
   in Reading before navigating back) is unaffected. Fixing it would require modifying
   `views-reading.js`, which Phase 2 forbids. The harness waits for module API activity to settle
   before returning (as a real student does).
7. **Module-view noise during click-through:** one `$$ is not defined` page error inside the
   Debate view and one aborted YouTube embed when leaving Discover were observed while clicking
   through all modules; neither originates from the map renderer. The existing global chat FAB
   overlays the lower-right of the inspector on desktop/mobile (pre-existing shell behavior).

## 10. Screenshot and evidence locations

All under `docs/stitch/dragon-academy/verification/phase-2/`:

- `browser-verification.json` — full structured results (11-case matrix, navigation, keyboard/A11y,
  reduced motion, mobile touch, Beginner gate, states, integrity hashes, diagnostics).
- `verify-phase2.js` — the reproducible Playwright harness (`node …/verify-phase2.js` against a
  local server on port 5000).
- `vitest-phase2.log`, `browser-server.log`, `backups/` (backups + `baseline-hashes.json`).
- Screenshots: `map-{advanced,intermediate,beginner-matrix}-*` (desktop/tablet/mobile, light/dark,
  top/spotlight/list/lower), `inspector-{speak,prove}-1440-light.png`,
  `filter-in-progress-1440-light.png`, `state-{loading,partial-error,partial-retry-recovered,fatal-error,fatal-retry-recovered,empty-completed-1440-light,empty-in-progress-390-light}.png`,
  `modal-{world-stage-advanced-gate-1440-light,beginner-matrix-idioms-1440-light,beginner-matrix-idioms-390-light}.png`,
  `nav-peer-{gd,1on1}-1440-light.png`, `mobile-spotlight-prove-390-light.png`,
  `reduced-motion-1440-light.png`, `home-{advanced-1440-light-open-map,after-back-1440-light}.png`,
  `actual-beginner-onboarding-gate-1440-light.png`.

Result summary: 11/11 responsive/theme cases pass, 18/18 module navigations pass, all asserted
checks pass (`checksFailed: 0`), automated suites 63/63 pass, Phase 1 hashes intact, backend/API/DB
untouched, no commit made.
