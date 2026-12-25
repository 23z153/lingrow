# Dragon Academy — Implementation Mapping Report

**Status:** reference-only mapping. No frontend source, backend route, database schema, or API contract was changed.

**Stitch project:** `projects/17402599972656584044` — *LinGrow AI: Dragon Academy*  
**Reference exports:** `docs/stitch/dragon-academy/screens/`  
**Design system reference:** `docs/stitch/dragon-academy/design-system/`

---

## 1. Existing application constraints

The existing repository is a **zero-build static frontend + Express/MongoDB backend**:

- `frontend/index.html` loads plain CSS and JavaScript directly; there is no React/Vite build step.
- Views register on `window.VIEW_RENDERERS` and are routed by `setView(view)` in `frontend/js/app.js`.
- The application shell is rendered by `renderShell()` and `renderTopbar()` in `frontend/js/app.js`; primary student destinations are defined in `frontend/js/shell.js` as `Map`, `Practise`, `Speak`, `Together`, and `Me`.
- Theme switching uses `document.documentElement.setAttribute('data-theme', 'dark')` and `localStorage` key `lingrow_theme` in `frontend/js/app.js` — **not** Stitch's `<html class="dark">` / Tailwind `dark:` approach.
- The existing visual tokens are in `frontend/css/style.css` and `frontend/css/redesign.css` (current active redesign primary is `#5B45E0`, with Fraunces / Nunito Sans in the legacy layer). The new Stitch design system uses Electric Cobalt `#2456E6`, Deep Midnight `#10172A`, Instrument Sans, Manrope, and Red Hat Mono.
- `frontend/stitch_ui/` is an older, unrelated Stitch export from a different project and is **not** loaded by `frontend/index.html`; it should not be used as the Dragon Academy source.
- The backend mounts existing API routers under `/api/*` in `backend/src/app.js` (lines 131–172), with authentication, onboarding, and module/level gates already applied.

All implementation work below is a future recommendation only. It should preserve the zero-build architecture and existing auth, onboarding, role, interest, and level gates.

---

## 2. Screen-to-view and API mapping

| Stitch screen(s) | Recommended existing view host | Existing frontend location | Existing APIs to bind | Backend mount / notes |
|---|---|---|---|---|
| **Student Dashboard — Desktop / Mobile** | Prefer `VIEW_RENDERERS['map']` (current student home) | `frontend/js/map-home.js` line 102; existing greeting, overview, activity, daily challenge, weak words, exams, and right rail at lines 122–186 | `Api.dashboardOverview()`, `Api.dashboardActivity()`, `Api.dailyChallengeToday()`, `Api.getWeakWordsDaily()`, `Api.myExams()`, `Api.myDragonProgress()`, `Api.getChallenges()`, `Api.getDailyWord()`, `Api.myProgress()` | `/api/dashboard/overview`, `/api/dashboard/activity`, `/api/daily-challenge/today`, `/api/weakwords/daily`, `/api/exams/my`, `/api/progress/dragon`, `/api/challenges`, `/api/notifications/daily-word`, `/api/progress/me`. **Important:** `setView('dashboard')` redirects to `map` at `frontend/js/app.js` line 710. |
| **Academy Map — Desktop / Mobile** | `VIEW_RENDERERS['kingdoms']` (existing world map) | `frontend/js/views-dragon-academy.js` line 1382; kingdom config `DRAGON_KINGDOMS` starts at line 16 | Existing progress/dashboard APIs plus module progress (`Api.dashboardOverview()`, `Api.myProgress()`, `Api.myDragonProgress()`, `Api.grammarProgress()`, `Api.getIdiomsStats()`, `Api.speaking`/reading/listening progress APIs as applicable) | Mounted routes include `/api/dashboard`, `/api/progress`, `/api/grammar`, `/api/idioms`, `/api/listening`, `/api/reading`, `/api/simulation`, `/api/world-stage`. The Stitch 7-realm taxonomy needs reconciliation with the existing kingdom/module model (see section 4). |
| **Grammar Lesson — Desktop** | `VIEW_RENDERERS['grammar']` — lesson-detail state | `frontend/js/views-student.js` line 4696 (`VIEW_RENDERERS['grammar']`); topics loaded through `Api.grammarTopics()` | `Api.grammarTopics()`, `Api.grammarProgress()`, `Api.getGrammarTopic(id)`, `Api.getGrammarTest(id)`, `Api.checkGrammarAnswer(id, payload)`, `Api.submitGrammar(...)`, `Api.myGrammarAttempts()` | `/api/grammar`, `/api/grammar/progress`, `/api/grammar/:id`, `/api/grammar/:id/test`, `/api/grammar/:id/check`, `/api/grammar/:id/submit`, `/api/grammar/attempts/me` (router in `backend/src/routes/grammar.js`). |
| **Grammar Question — Mobile** | Same `VIEW_RENDERERS['grammar']` — quiz/question state | `frontend/js/views-student.js` line 4696 | Same grammar APIs as above; use `Api.getGrammarTest(id)` / question payload and `Api.checkGrammarAnswer(id, payload)` for answer feedback | The mobile export is a question state ("Question 4 of 8"), not a full lesson page. Do not add a separate mobile-only route unless the existing grammar view benefits from an internal state split. |
| **Speaking Simulator — Desktop / Mobile** | `VIEW_RENDERERS['simulator']` — live-session state | `frontend/js/views-simulator.js` line 49; state machine (`hub` / `select` / `live` / `report`) lines 85–98; initial load lines 73–83 | `Api.simulationEnvironments()`, `Api.simulationScenarios(params)`, `Api.simulationScenarioDetail(id)`, `Api.createSimulationSession(payload)`, `Api.sendSimulationTurn(sessionId, payload, options)`, `Api.getSimulationHint(sessionId)`, `Api.endSimulationSession(sessionId)`, `Api.getSimulationSession(sessionId)`, `Api.simulationHistory()`, `Api.simulationStats()` | `/api/simulation/environments`, `/api/simulation/scenarios`, `/api/simulation/scenarios/:id`, `/api/simulation/sessions`, `/api/simulation/sessions/:id/turn`, `/api/simulation/sessions/:id/hint`, `/api/simulation/sessions/:id/end`, `/api/simulation/sessions/:id`, `/api/simulation/history`, `/api/simulation/stats` (router in `backend/src/routes/simulation.js`). Reuse `frontend/js/speech.js` and existing microphone UI rather than Stitch's static mock controls. |

### Routing and shell constraints to respect

- `frontend/js/app.js` line 710: `if (view === 'dashboard') view = 'map';` — the current product treats **Map** as the student home. A dashboard redesign should therefore land in `VIEW_RENDERERS['map']` (`map-home.js`) or an explicitly integrated home state, not just in the older `dashboard` renderer.
- `frontend/js/app.js` line 490 defines the full legacy student `NAV` module list (including `grammar`, `simulator`, `kingdoms`, `world-stage`, `weakwords`, etc.), while `frontend/js/shell.js` lines 97–113 map the five primary destinations (`map`, `practise`, `speak`, `together`, `me`) and map individual views back to those destinations.
- `frontend/js/app.js` lines 574–607 render the existing top navigation shell; lines 609–690 render the top strip with XP, streak, level, sound/theme controls, and avatar; lines 729–749 enforce onboarding, interest selection, and level-gated module access.
- Student gating must remain intact: a Stitch world-stage "Lv. 14" lock should be expressed through existing level/tier gating (or current progress fields), not by bypassing `setView`.

---

## 3. Stitch sample content vs. real application data

The Stitch HTML exports are high-fidelity prototypes with static sample content and placeholder navigation. They must not be copied as literal production data.

| Stitch prototype content | Real binding target in the existing app |
|---|---|
| "Good afternoon, Arjun", "Sample preview data · Semester 6 Placement Track" | `S.user.name`, local-time greeting (already implemented in `map-home.js`), real student level/track/class fields from existing user/progress APIs. |
| "Lv. 12", "1,420 XP", "180 XP to Lv.13", "Today's Goal 35/50 XP", "14 days" streak | Existing user/progress/level/overview fields (`Api.dashboardOverview()`, `Api.myProgress()`, `Api.myDragonProgress()`, `Api.getMyLevel()`), rendered with `tabular-nums`. Do not hard-code values. |
| "Technical Internship Pitch", "Everyday Coffee Chat", "Sound Lab `/θ/` vs `/ð/`" | Existing simulator environments/scenarios returned by `Api.simulationEnvironments()` / `Api.simulationScenarios()`; use existing scenario IDs/names where they exist. Additional content labels require a content decision, not a schema change. |
| "Academy Learning Path" statuses and percentages (`100%`, `68%`, `15%`, `42%`) | Existing per-module progress returned by grammar/vocabulary/idioms/listening/reading/simulation/world-stage APIs and dashboard overview. Compute display percentages from actual API fields; show honest empty/locked states when data is absent. |
| "Weak Words Revision — 8 academic terms due" | `Api.getWeakWordsDaily()` and existing weak-words endpoints (`/api/weakwords/*`). |
| "AI Mock Interview" recommendation | Existing Simulator interview environment/scenario selection (if present in API data). |
| "Recently completed" items | Existing dashboard activity / module attempt history (`Api.dashboardActivity()`, relevant `my*Attempts()` APIs). Do not fabricate completion rows. |
| "Maya Lin · Senior Engineering Lead", transcript lines, "92% clarity", "134 WPM", "Only 1 'um'" | Real simulator session data from `createSimulationSession` / `sendSimulationTurn` / `getSimulationSession`, plus live speech/microphone handling through `speech.js` / `mic-ui.js`. Only display clarity/pace/filler metrics that are actually returned or computed by the existing client; never ship hard-coded scores. |
| "Lesson 3: Conditionals & Subjunctive Mood", "Question 4 of 8", option B `had caught`, "+30 XP" | Existing grammar topic/question payloads (`Api.grammarTopics()`, `Api.getGrammarTopic(id)`, `Api.getGrammarTest(id)`) and server response/XP rules. The Stitch content is illustrative copy. |
| Placeholder anchors (`#home`, `#academy-world`, `#speaking-simulator`) | Existing `setView(...)` / `LinGrowShell.openModule(...)` navigation and the five-destination shell. |
| Sidebar collapse, theme toggle, tabs/filter prototype scripts | Existing app shell, `[data-theme]` theme controller, and accessible view-level interactions. Do not copy Stitch's standalone shell or Tailwind dark-mode class toggles. |

---

## 4. Realm reconciliation: Stitch Academy Map vs. existing modules

The Stitch Academy Map depicts seven architectural realms. The existing app contains seven kingdoms in `views-dragon-academy.js` plus specific module routes. Before implementation, decide whether to relabel existing modules with Stitch realm names or keep existing content labels and map them visually.

| Stitch realm | Existing module / view | Existing view + API touchpoint | Notes |
|---|---|---|---|
| **Grammar Castle** | `grammar` | `frontend/js/views-student.js` line 4696; `Api.grammarProgress()`, `Api.grammarTopics()`, `/api/grammar` | Direct name match. Existing grammar screen is the natural implementation target. |
| **Vocabulary Library** | `vocabulary` | `frontend/js/views-student.js` line 549; `Api.vocab()`, `Api.dailyVocab()`, `/api/vocabulary` | Existing label is "Vocabulary Forest"; visual realm name can be adapted without changing API. |
| **Speaking Arena** | `simulator` (primary); also `read-aloud`, `situational` | `frontend/js/views-simulator.js` line 49; `/api/simulation`; speech via `speech.js` | Stitch's active realm and quests map most directly to Simulator environments/scenarios. "Sound Lab" pronunciation content may belong to read-aloud/pronunciation tooling if that API supports it. |
| **Whispering Grove** | `idioms` | `frontend/js/views-idioms.js` line 111; `Api.getIdiomsStats()`, `/api/idioms` | Direct thematic match. |
| **Listening Observatory** | `listening` | `frontend/js/views-student.js` line 1973; `Api.listeningClips()`, `/api/listening/clips` and `/api/listening/attempts` | Existing label is "Listening Ocean". |
| **Reading Sanctuary** | `reading` (and optionally `read-aloud`) | `frontend/js/views-reading.js` line 811; `Api.readingProgress()`, `/api/reading` | Existing module is "Scholar's Citadel"; Stitch realm combines reading/read-aloud wording, so product copy should be reconciled. |
| **World Stage** | `world-stage` | `frontend/js/views-world-stage.js` line 125; `Api.worldStageStages()`, `/api/world-stage` | Existing module already has level/rank gating through `app.js`/`shell.js`; map Stitch's "Unlocks Lv. 14" to existing rank/level configuration, not a new hard-coded unlock system. |

No new MongoDB collection or API contract is required for this mapping. If a future design needs additional realm metadata, store it as frontend presentation/config data or use fields already returned by existing endpoints rather than changing backend schemas.

---

## 5. Design-system implementation approach (future, not performed here)

1. **Create a dedicated CSS layer** loaded after existing CSS, e.g. `frontend/css/dragon-academy-system.css`. Map the manifest tokens to `:root` and `[data-theme="dark"]` CSS custom properties, keeping compatibility aliases for existing views during migration.
2. **Port the reusable components from `manifest.json`:** Badge, Button (primary/icon/with-icon variants), Card (elevated/action/interactive), Tabs (horizontal/with-icon), and Typography. The manifest contains component HTML but no standalone CSS; translate the Tailwind utility classes into scoped semantic CSS for the existing zero-build app.
3. **Do not depend on Tailwind Play CDN in production.** The Stitch exports rely on `https://cdn.tailwindcss.com?plugins=forms,container-queries` and inline configs. Keep production CSS local and static.
4. **Fonts:** load Instrument Sans, Manrope, and Red Hat Mono through the existing font-loading strategy (Google Fonts `<link>` in `frontend/index.html` or self-hosted files). Material Symbols Outlined is already referenced in `frontend/index.html`; the existing app also uses Lucide and Bootstrap Icons, so avoid mixing icon systems without a deliberate migration.
5. **Theme compatibility:** implement the new CSS against the app's existing `data-theme="dark"` attribute and `lingrow_theme` localStorage key, not Stitch's `class="dark"` / Tailwind `dark:` classes.
6. **Shell decision:** Stitch desktop screens contain their own sidebar and Stitch mobile screens contain their own fixed bottom nav. The app already renders a global top strip and bottom navigation. Do not render two navigation shells. Recommended path: keep the existing shell and adapt the Stitch main-content structure; if the shell itself is redesigned later, preserve route guards and role-based navigation.
7. **Assets:** use the extracted files under `docs/stitch/dragon-academy/assets/` as the reference set. Before production use, copy/optimize them into an appropriate `frontend/img/...` location, preserve meaningful `alt` text, and avoid re-inlining 5–10 MB base64 payloads per screen. Do not rely on the Stitch-hosted external image URLs.
8. **Missing reference images:** `region_listening_observatory.jpg` and `region_reading_sanctuary.jpg` have no embedded source in the preserved exports. Before implementing the full Academy Map, obtain approved source images (or use intentional local fallbacks/approved substitutes). `region_whispering_grove.jpg` and `region_world_stage.jpg` exist as extracted embedded copies from the dashboard screens, but the external Academy Map URLs were not fetched and byte identity is unverified.

### Key token reference for implementation

- Brand: Electric Cobalt `#2456E6`, Deep Midnight `#10172A`, Coral `#FF6B4A`, Reward Amber `#FFB020`, Success `#15803D`, Error `#C62828`.
- Light canvas: background `#F4F7FB`, surface `#FFFFFF`, surface-container `#EEF0F6`.
- Dark canvas: background `#0B1220`, surface `#151F32`, surface-container `#1E293B`, primary `#6989FF`.
- Typography: Instrument Sans (display/headline/title), Manrope (body/label), Red Hat Mono (`mono-md`, tabular numbers).
- Spacing: 4/8/16/24/32 px gutters, 40 px section, 24 px page margin.
- Radius: 6/10/12/16/24/9999 px.
- Motion: state-change 120 ms; surface-enter 240 ms `cubic-bezier(0.2, 0, 0, 1)`; surface-exit 160 ms `cubic-bezier(0.3, 0, 1, 1)`; progress-fill 500 ms `cubic-bezier(0.2, 0, 0, 1)`.
- Full manifest: `../design-system/manifest.json`; full guidance: `../design-system/design-md.md`.

---

## 6. Existing APIs and backend route reference for implementation

All frontend API wrappers are in `frontend/js/api.js`; all network contracts are existing and must not be changed during visual implementation.

| Area | Frontend API methods (`frontend/js/api.js`) | Backend router / mount |
|---|---|---|
| Dashboard | `dashboardOverview()` line 567, `dashboardActivity()` line 568, `dashboardStreaks()` line 575, `myProgress()` line 392, `myDragonProgress()` line 393, `getProgression()` line 397, `getMyLevel()` line 150, `getLevelConfig()` line 149 | `backend/src/routes/dashboard.js` mounted at `/api/dashboard`; `progress.js` at `/api/progress`; `levels.js` at `/api/levels` |
| Daily challenge / weak words / challenges | `dailyChallengeToday()` line 576, `completeDailyChallengeWord()` line 579, `submitDailyChallenge()` line 582; `getWeakWordsDaily()` line 513, `getWeakWordsDue()` line 512; `getChallenges()` line 396 | `/api/daily-challenge` (`dailyChallenge.js`), `/api/weakwords` (`weakwords.js`), `/api/challenges` (`challenges.js`) |
| Grammar | `grammarProgress()` line 223, `grammarTopics()` line 224, `getGrammarTopic()` line 231, `getGrammarTest()` line 232, `checkGrammarAnswer()` line 233, `submitGrammar()` line 234, `myGrammarAttempts()` line 235 | `/api/grammar` (`grammar.js`); protected by `requireAuth`, `requireOnboarded`, `requireModuleAccess('grammar')` in `backend/src/app.js` line 136 |
| Simulator | `simulationEnvironments()` line 477, `simulationScenarios()` line 478, `simulationScenarioDetail()` line 484, `createSimulationSession()` line 485, `sendSimulationTurn()` line 486, `getSimulationHint()` line 487, `endSimulationSession()` line 488, `getSimulationSession()` line 489, `simulationHistory()` line 490, `simulationStats()` line 491 | `/api/simulation` (`simulation.js`); protected by module access `simulator` in `backend/src/app.js` line 146 |
| Reading / listening / idioms / vocabulary / world stage | `vocab()` line 216, `getIdiomsStats()` line 257, `listeningClips()` line 289, `readingProgress()` line 616, `worldStageStages()` line 494, `worldStageStats()` line 508 | `/api/vocabulary` line 137, `/api/listening` line 138, `/api/idioms` line 147, `/api/reading` line 158, `/api/world-stage` line 151 in `backend/src/app.js` |

**Before wiring a screen**, inspect the exact response shapes in the corresponding route file or existing renderer; display placeholders/skeletons/error states when an endpoint is unavailable rather than showing Stitch's sample numbers.

---

## 7. Recommended future implementation order

1. Extract decisions from the reference reports: confirm shell strategy (keep existing top strip/bottom nav vs. shell reskin) and reconcile Stitch realm names with existing module names.
2. Add Dragon Academy token/component CSS layer mapped to `[data-theme="dark"]`; do not modify existing views until the CSS layer passes light/dark and reduced-motion checks.
3. Implement shared Button, Card, Badge, Tabs, and Typography primitives from the manifest.
4. Reskin **Student Dashboard** in the existing `VIEW_RENDERERS['map']` home using live `dashboardOverview`, `dashboardActivity`, `dailyChallengeToday`, weak words, exams, and progress data.
5. Reskin **Academy Map** in `VIEW_RENDERERS['kingdoms']` (or integrated map-home realm state) using real module progress; add approved images for the two missing realms.
6. Add **Grammar Lesson** detail and **Grammar Question** states inside `VIEW_RENDERERS['grammar']`, bound to real topics, tests, and answer-check endpoints.
7. Add **Speaking Simulator** desktop/mobile presentation inside the existing simulator state machine, preserving real session/turn calls and speech input/output.
8. Verify light/dark themes, keyboard focus, touch targets, reduced motion, mobile widths (390 px), empty/loading/error states, and role/onboarding/level gating.

---

## 8. Read-only verification for this mapping

This mapping was prepared by reading existing repository files only. No frontend source, backend source, database schema, API contract, or Stitch project state was modified. The only new repository files are reference exports and reports under `docs/stitch/dragon-academy/`.
