# PHASE 1 AUDIT & DESIGN PLAN — LinGrow AI UI Redesign

Date: 2026-12-22
Branch when audited: `security/phase9-staging-operational-readiness` @ `36b1942`
Scope: `frontend/` (read-only this phase). Backend APIs, auth and `levelAccess.js` rules are untouched by the redesign.

---

## 1. Frontend inventory

### 1.1 Files (JS / HTML / CSS)

| File | Size | Role |
|---|---|---|
| `index.html` | 6.3 KB | SPA shell: login mount, sidebar+topbar+view, global tutor FAB/drawer, toast wrap, 25 script tags |
| `js/app.js` | 71 KB | Login, theme, shell (sidebar/topbar), hash router (`setView`), NAV config, global tutor drawer |
| `js/api.js` | 33 KB | Fetch client + TTL cache + silent token refresh, ~all endpoints |
| `js/speech.js` | 19 KB | `SpeechInput` (Web Speech / local mic) + `SpeechOutput` (TTS) |
| `js/dragon-mascot.js` | 43 KB | Procedural dragon mascot, evolution stages, chimes |
| `js/icons.js` | 23 KB | Inline SVG icon set |
| `js/views-student.js` | 291 KB | vocabulary, grammar, reading-grimoires/story, listening, situational, read-aloud, peer (+GD tabs), debate, lessons, progress, profile, tutor |
| `js/views-dragon-academy.js` | 120 KB | **dashboard (home)**, **kingdoms (existing map)**, adventures (challenge arcade) |
| `js/views-onboarding.js` | 61 KB | Dragon Egg Trial (placement / self-select), interest picker |
| `js/views-reading.js` | 38 KB | Scholar's Citadel feed, reader, history, analytics |
| `js/views-exams.js` | 111 KB | Exam Hall (teacher builder + student runner + results) |
| `js/views-teacher.js` | 26 KB | Teacher dashboard, GD supervision |
| `js/views-admin.js` | 86 KB | User management, content library, system health |
| `js/views-simulator.js` | 55 KB | Communication Simulator |
| `js/views-world-stage.js` | 55 KB | World Stage public speaking |
| `js/views-weakwords.js` | 41 KB | Weak Words Lab + daily 5 assessment |
| `js/views-idioms.js` | 55 KB | Whispering Grove (just redesigned) |
| `js/discover/*.js` (9 files) | ~99 KB | Discover feed/player/booster/preferences/progress/admin |
| `css/style.css` | 73 KB | Design tokens (light/dark), shell, login, shared components |
| `css/dragon-academy.css` | 99 KB | Fantasy dashboard/map/portal styling |
| `css/{world-stage,weakwords,exams,reading,discover,idioms}.css` | 9–29 KB each | Per-module styles |
| `stitch_ui/*.html` (9 files) | 18–49 KB | Static design mockups, **not loaded by the app** |

Totals: 16 JS modules in `frontend/js` (+9 Discover), 8 active stylesheets, 9 unused `stitch_ui` mockups.

### 1.2 Current shell

- **Sidebar** (255 px) with grouped NAV + **topbar** (title, subtitle, level badge, dragon avatar/XP bar, streak chip, XP chip, sound + theme toggles). Mobile: sidebar becomes a drawer at ≤860 px with overlay; no bottom nav.
- Hash routing: `#view`; `setView()` serializes renders with a generation token, falls back on unknown views, gates onboarding/interests/level, shows a level-lock modal.
- Global AI Tutor: floating FAB + right drawer on every page (hidden on tutor/onboarding), quick chips, structured replies (grammar diff, vocab card, mini quiz), verifier details.
- Theme: light default, `[data-theme="dark"]`, persisted in `localStorage`.
- Loading: ad-hoc `wave()` bars + "Loading…" text; no unified loader.

### 1.3 Level gating (display only; rules unchanged)

`NAV.student` items carry `minLevel`; `levelAccess.js` (backend) is the source of truth and `S.levelConfig.modules` reconciles it. Locked items are currently **hidden** from the sidebar. The redesign will instead show them **under mist** with an unlock explanation (presentation only).

---

## 2. Every route

30 unique views are registered in `VIEW_RENDERERS` (33 registrations; `dashboard` is registered 3× and the last-loaded file wins → `views-dragon-academy.js`). Login is not a view: it is `#login-screen` rendered by `app.js`.

### 2.1 Student

| # | Hash route | Current label | Renderer | Min tier | New region |
|---|---|---|---|---|---|
| 1 | `dashboard` | Dragon Kingdom | views-dragon-academy.js:161 | Beginner | **Map home** (stays reachable as "Today") |
| 2 | `kingdoms` | The 7 Kingdoms | views-dragon-academy.js:1382 | Beginner | **Map** (becomes the living map) |
| 3 | `adventures` | Adventure Quests | views-dragon-academy.js:1850 | Beginner | Prove |
| 4 | `world-stage` | World Stage | views-world-stage.js | Advanced | Speak |
| 5 | `discover` | Discover Realm | discover/discover.js | Beginner | Listen and read |
| 6 | `tutor` | Ignis: Dragon Mentor | views-student.js | Beginner | Global (FAB) + Me |
| 7 | `weakwords` | Weak Words Lab | views-weakwords.js | Beginner | Build |
| 8 | `idioms` | Idioms & Phrasal Grove | views-idioms.js | Intermediate | Build |
| 9 | `grammar` | Grammar Castle | views-student.js | Beginner | Build |
| 10 | `vocabulary` | Vocabulary Forest | views-student.js | Beginner | Build |
| 11 | `read-aloud` | Speaking Volcano | views-student.js | Intermediate | Speak |
| 12 | `listening` | Listening Ocean | views-student.js | Beginner | Listen and read |
| 13 | `reading` | Scholar's Citadel | views-reading.js | Beginner | Listen and read |
| 14 | `situational` | Conversation Village | views-student.js | Beginner | Speak |
| 15 | `story` | Reading Grimoires & Stories | views-student.js | Beginner | Listen and read |
| 16 | `simulator` | Communication Simulator | views-simulator.js | Intermediate | Speak |
| 17 | `peer` | Peer Practice Duels | views-student.js | Intermediate | Together (2 entries: GD tab / 1-on-1 tab) |
| 18 | `debate` | Dragon Debate Arena | views-student.js | Advanced | Together |
| 19 | `progress` | Dragon Progression & Badges | views-student.js | Beginner | Me |
| 20 | `lessons` | Curriculum Scrolls | views-student.js | Beginner | Build |
| 21 | `exams` | Exam Hall | views-exams.js | Beginner | Prove |
| 22 | `profile` | Dragon Rider Profile | views-student.js | Beginner | Me |
| 23 | `onboarding` | Dragon Egg Trial | views-onboarding.js | gate | Gate (full-screen) |
| 24 | `interests-onboarding` | Choose Realms of Interest | views-onboarding.js | gate | Gate (full-screen) |

### 2.2 Teacher

| # | Hash route | Label | Renderer |
|---|---|---|---|
| 25 | `t-dashboard` | Class Overview | views-teacher.js |
| 26 | `t-exams` | Exam Hall | views-exams.js |
| 27 | `t-gd` | GD Rooms | views-teacher.js |

### 2.3 Admin

| # | Hash route | Label | Renderer |
|---|---|---|---|
| 28 | `a-users` | User Management | views-admin.js |
| 29 | `a-content` | Content Library | views-admin.js |
| 30 | `a-health` | System Health | views-admin.js |

### 2.4 Non-route surfaces

- Login/register (`#login-screen`, role tabs, demo logins)
- Global AI Tutor drawer (all views except tutor/onboarding)
- Level-lock modal, session-expired state, toasts
- Full-screen gates: onboarding → interests → app

### 2.5 Region assignment of every module

| Region (accent) | Modules |
|---|---|
| **Build** (green) | Grammar Quest (`grammar`), Vocabulary Forge (`vocabulary`), Whispering Grove (`idioms`), Weak Words Lab (`weakwords`), Curriculum Scrolls (`lessons`) |
| **Listen and read** (cyan) | Echo Caverns (`listening`), Scholar's Citadel (`reading`), Discover Realm (`discover`), Reading Grimoires (`story`) |
| **Speak** (orange) | Speaking Volcano (`read-aloud`), Conversation Village (`situational`), Communication Simulator (`simulator`), World Stage (`world-stage`) |
| **Together** (rose) | Group Discussion (`peer` GD tab), Peer Practice (`peer` 1-on-1 tab), Debate Arena (`debate`) |
| **Prove** (violet) | Exam Hall (`exams`), Adventure Quests (`adventures`) |
| **Me** (nav destination, no accent) | Profile, Dragon Progression, AI Mentor page, settings/theme/sound, sign out |
| **Global** | AI Tutor FAB, toasts, level-lock modal |

Every one of the 30 routes remains reachable: the map lists all regions, region pages list their modules (locked ones under mist), and the list view/search covers all modules by name.

---

## 3. Audit findings

1. **No unified design system usage in views.** `style.css` defines good tokens, but most views hard-code inline styles; 8 stylesheets total ~250 KB.
2. **Fonts:** 8 Google families + Material Symbols + Bootstrap Icons. Brief reduces to Fraunces + Nunito Sans (icons may stay; they are icon fonts, not text fonts).
3. **Navigation is sidebar-first.** No bottom nav; mobile drawer at ≤860 px. The only map is the `kingdoms` card grid (7 portal cards), not a flight path.
4. **Home is a long dashboard** (hero, streaks, calendar heatmap, daily vocabulary workspace, missions, kingdoms, recommendations). It already fetches everything the new home needs: `dashboardOverview`, `dashboardActivity`, `dailyChallengeToday`, `myDragonProgress`, `getWeakWordsDaily`, `getChallenges`, `myExams`.
5. **Locked modules are hidden**, not explained.
6. **Loading states are inconsistent** (`wave()` + text), no 300 ms delay policy, no cancel/retry, no unified loader.
7. **Accessibility gaps:** some controls are `div`-with-onclick (sidebar `nav-item`, role tabs), icon-only buttons without labels in places, focus styles partial, color-only pills.
8. **Performance:** largest views are 291/120/111/86 KB of JS; all views load up front; repeated API calls guarded by a TTL cache but no request dedupe in views.
9. **Unused assets:** `stitch_ui/*.html` mockups are not referenced.
10. **Chatbot drawer** duplicates the `tutor` page; keep both.

What was read fully this phase: `index.html`, `app.js` (all 1,643 lines), the shell/layout sections of `style.css`, the dashboard and kingdoms renderers, `api.js` route surface, the idioms module (previous task), and the structural inventory (functions/headings/routes) of all other view files. Each region phase will read its own view files fully before editing them.

---

## 4. Design plan

### 4.1 Principles
- **One home: the living map.** Rich only on Home; practice screens are calm.
- **Same features, same routes.** No backend/API/auth/levelAccess changes. Existing `VIEW_RENDERERS` stay registered; the new shell maps them to new surfaces.
- **Mobile first.** 360 → 1440 px. Bottom nav on mobile, top nav on desktop. No horizontal scroll.
- **Two typefaces.** Fraunces for headings, Nunito Sans for body/controls/numbers (tabular figures for XP/streak/counts).

### 4.2 New file plan
| File | Purpose |
|---|---|
| `css/redesign.css` | Tokens (colors from the brief mapped to existing variable names), typography, shell, bottom nav, top strip, loaders, map, region pages, calm wrapper, teacher/admin reskin |
| `js/shell.js` | App shell: top strip, nav (top/bottom), route labels, region registry, lock-mist helpers |
| `js/map-home.js` | The Dragon Kingdom SVG map: nodes from NAV + levelConfig, Ignis position, path, zoom, search/list view, daily quest + continue |
| `js/loader.js` | Reusable loader component (egg, skeleton, flame, waveform, dots, spinner) with 300 ms delay, 10 s message + cancel/retry |
| `js/redesign.js` | Small shared helpers (region accents, focus management, reduced motion) |
| `frontend/stitch_ui` | Left untouched |

All existing `views-*.js` files stay functional. The shell replaces sidebar/topbar markup in `app.js` (still hash routing, same `setView` contract). Region pages route to existing views.

### 4.3 Layout decisions
- **Desktop:** no sidebar. A slim top strip (streak, XP, level, theme/sound/profile) + a primary nav row of 5 destinations (Map, Practise, Speak, Together, Me). Content max-width ~1180 px.
- **Mobile:** top strip (3 compact chips) + fixed bottom nav with 5 items (44 px targets, safe-area inset), `100dvh`, bottom sheets for details.
- **Map:** inline SVG (desktop) and a vertical winding path (mobile); nodes are real `<button>`s in reading order with the SVG path `aria-hidden`. Region accents always paired with label + icon.
- **Region page:** zoom transition 450 ms; lists module cards with plain function names, mist + unlock requirement for locked ones.
- **Practice:** existing module views open inside a calm wrapper (back link, module title, no game chrome). Modules that are already calm (Grove) are unchanged.
- **Teacher/admin:** same tokens, flat tables, no mascot animations.

### 4.4 Motion (transform/opacity only, `cubic-bezier(.22,1,.36,1)`)
tap 120 ms · panels 240 ms · region zoom 450 ms · rewards ≤900 ms · reduced motion → cross-fades.

### 4.5 Accessibility
- Real buttons/links, visible `:focus-visible`, 4.5:1 text contrast, `aria-pressed`/`aria-current`, `aria-live` status for loaders, labels never color-only, map has an accessible list alternative.

### 4.6 Loaders
One `Loader` component: `egg` (app start), `skeleton` (page change, shaped per destination), `flame` (AI reply, "Draco is thinking"), `waveform` (speech scoring), `dots` (quiz/exam), `spinner` (buttons). Shown only after 300 ms; at 10 s a status line appears with Cancel/Retry; never fake percentages or delays.

---

## 5. Wireframes

### 5.1 Desktop home (map)
```
┌──────────────────────────────────────────────────────────────────────────────┐
│ 🔥 12d   ⚡ 1,240 XP   🛡 Flame Keeper · Intermediate        ☾  🔔  👤      │
├──────────────────────────────────────────────────────────────────────────────┤
│  [▶ Continue: Whispering Grove · Bite the bullet]     [🔎 Search] [☰ List]    │
│ ┌ Today's quest ────────────────────────────────────────────────────────────┐ │
│ │ ① Daily 5 words   ② Warm up with Ignis   ③ 3 reviews due                  │ │
│ └───────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│          ·········· Build ··········                                          │
│        ·   🌲 Grammar   🌲 Vocabulary   🌲 Grove    ·                        │
│      ·        🌲 Weak Words        ·                                          │
│      ·              🐉 (Ignis here) ·                                        │
│      ·   ··········· Listen ···········                                     │
│       ·   🌊 Echo  📖 Citadel  🔭 Discover   ·                               │
│         ·                                   ·                                │
│           · · · · Speak · · · · · · · · · · · · ·                            │
│             🌋 Volcano  💼 Simulator  🎭 World Stage                          │
│               ·                             ·                                │
│                 · · · · Together · · · · · ·                                │
│                   👥 GD   ⚔ Peer   🏟 Debate                                 │
│                       ·        ·                                             │
│                        🏛 Prove: Exam Hall · Adventure Quests               │
│                                                                              │
│  Region accent key: 🟢 Build  🔵 Listen  🟠 Speak  🌹 Together  🟣 Prove      │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Mobile home (vertical path + bottom nav)
```
┌──────────────────────────────┐
│ 🔥12  ⚡1240  🛡Flame  ☾ 🔔   │
│ [▶ Continue]                │
│ ┌ quest ──────────────────┐ │
│ │ ①────②────③             │ │
│ └─────────────────────────┘ │
│                             │
│      ░░░ mist ░░░           │
│      ┌──────────┐           │
│      │ 🌲 Build │           │
│      └────┬─────┘           │
│           ●                 │
│           ●  🐉 you         │
│           │                 │
│      ┌────┴─────┐           │
│      │ 🌊 Listen│           │
│      └────┬─────┘           │
│           ●  …              │
│                             │
├──────────────────────────────┤
│ 🗺 Map  🌿 Practise  🎙 Speak │
│ ⚔ Together      👤 Me       │
└──────────────────────────────┘
```

### 5.3 Region page (after zoom)
```
┌──────────────────────────────────────────────────────────────┐
│ ← Map                                                        │
│  SPEAK                                      accent: orange   │
│  Say it out loud, in public, and under pressure.              │
│                                                              │
│ ┌──────────────────────────────┐ ┌─────────────────────────┐ │
│ │ 🗣 Speaking Volcano          │ │ 💼 Communication Sim    │ │
│ │ Read aloud + pronunciation   │ │ Interviews, pitches    │ │
│ │ [Open →]                     │ │ [Open →]               │ │
│ └──────────────────────────────┘ └─────────────────────────┘ │
│ ┌──────────────────────────────┐                             │
│ │ 🎭 World Stage               │                             │
│ │ Public speaking              │                             │
│ │ 🌫 Locked · Reach Advanced   │                             │
│ │    Complete placement or ask │                             │
│ │    your teacher for review.  │                             │
│ └──────────────────────────────┘                             │
└──────────────────────────────────────────────────────────────┘
```

### 5.4 Calm practice wrapper
```
┌───────────────────────────────────────────────────┐
│ ← Speak        Speaking Volcano            ⚙        │
│───────────────────────────────────────────────────│
│                                                   │
│        (existing module content, unchanged)       │
│                                                   │
└───────────────────────────────────────────────────┘
```

### 5.5 Teacher / Admin
```
┌ Class Overview ─────────────────────────────────────────────┐
│ ┌ 24 students ┐ ┌ avg 78 ┐ ┌ 2 live GD ┐ ┌ 5 pending exams┐ │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Name        │ Level        │ Progress │ Actions         │ │
│ │ A. Kumar    │ Intermediate │ 64%      │ [View] [GD]     │ │
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
Mobile: each table row becomes a stacked card (label/value pairs).
```

### 5.6 Loaders
```
egg (app start)      flame (AI)              waveform (speech)
   .---.                🐉                   ▂▅▃▇▂▅▃  →  [Hello] [world]
  (     )  wobble       °   °   °             (bare → word tiles)
   '---'  crack        "Draco is thinking"

dots (quiz)          skeleton (page)         spinner (button)
 ●───●───○───○        ▭▭▭▭▭  ▭▭▭  ▭▭▭▭      [ Saving ⟳ ]
```

### 5.7 Search / list view
```
[🔎 interview          ]   [Regions ▾] [Level ▾] [State ▾]
Placement & Interviews
  💼 Communication Simulator · Speak · Open
  🎭 World Stage · Speak · Locked (Advanced)
```

---

## 6. Phase plan

| Phase | Deliverable |
|---|---|
| **1 (this document)** | Audit, route inventory, design plan, wireframes |
| 2 | `redesign.css` tokens/typography, shell (`shell.js`), loaders (`loader.js`) |
| 3 | Map home (`map-home.js`), navigation, list/search view, Continue + daily quest |
| 4 | Regions one at a time: Build → Listen & read → Speak → Together → Prove |
| 5 | Teacher & admin reskin |
| 6 | Browser verification at 360/390/768/1024/1440 in both themes + `npm test` report |

## 7. Approval checklist

- [ ] Region assignment (§2.5) approved
- [ ] Bottom-nav mapping (Practise = Build + Listen & read + Prove; Me = profile/progression/tutor/settings)
- [ ] "No sidebar" shell on desktop (top nav instead)
- [ ] Legacy dashboard kept reachable as "Today" from the map
- [ ] Wireframe direction (§5) approved
