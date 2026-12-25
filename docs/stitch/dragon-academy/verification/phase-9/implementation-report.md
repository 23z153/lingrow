# Phase 9 — The Whispering Grove: Idioms & Phrasal Verbs
## Implementation + Verification Report

## Final status
**PHASE 9 CONDITIONALLY VERIFIED**

Implementation is complete within the approved 2-file scope. Real read-only browser verification passed for the library (24 real phrases), Stage 1, tracker keyboard semantics, responsive matrix, reduced motion, error state, and load race. Stage 2/Stage 3/Review flows were verified with **mocked** intercepted responses only (no real submissions, per instructions) with single-flight guards proven. Demo XP/progress unchanged. Real backend persistence/scoring for submits (incl. first-pass XP idempotency under real traffic) remains unverified by design in this phase.

---

## 1. Implementation summary

- `frontend/js/views-idioms.js`: DA wrapper class, generation-currency guard for initial load + dirty reload, correct tablist semantics with arrow-key navigation, tabpanel relationship, polite live announcements. All existing busy guards, AbortControllers, API payloads, SRS/mastery/XP semantics preserved (helpers before the renderer are byte-identical — proven in §3).
- `frontend/css/dragon-stitch.css`: append-only `.da-idioms*` block restyling legacy `grove-*` components to Dragon Academy tokens, with a Whispering Grove hero using the existing local `region_whispering_grove.jpg` asset (via `../img/stitch/...` relative path) under a DA gradient overlay. Light/dark vars, focus-visible, responsive, reduced-motion.

## 2. Exact changed files and boundaries

| File | Before | After |
|---|---|---|
| `frontend/js/views-idioms.js` | 56,424 B, `566C12A92AA19FF80947BA0C1C6948A0CD37DE96B04FD08A64D0FA093ADEF337` | 60,285 B, `3F66F17C098AC681FAC13EA75E1F9435B5AF539DFC3517EFA9F403E8AAE60619` |
| `frontend/css/dragon-stitch.css` | 163,296 B, `5A18603FA9ABA6BBBE042B6E3E90E09BDFBA442136DDDF0920F20A8985CE02B8` | 170,096 B, `3361D23C8AA9906505E489662B29CD23D61C4B1A444B01CEDD11C81C3259BD91` |

Backups: `docs/stitch/dragon-academy/verification/phase-9/views-idioms.js.20261225-121319.bak`, `dragon-stitch.css.20261225-121319.bak`.
Boundary proof: file content before `VIEW_RENDERERS['idioms']` is byte-identical to backup (helpers incl. `window.escapeHtml` untouched); CSS backup is an exact prefix of the new file (append-only).

## 3. Design changes

- Root `.grove-app` now also `.da-idioms`; header becomes a DA hero (local grove artwork + cobalt/midnight gradient, real stats from `/stats` — no invented values).
- Cards/chips/segmented controls/states, tracker steps (current/done/locked), options, stage panels, buttons, inputs, empty/skeleton states restyled to DA tokens (Cobalt `#2456E6`, Midnight `#10172A`, Coral, Amber `#FFB020`, emerald accents) for light (`#F4F7FB` page context) and dark (`#0B1220` context) themes. Typography: Sora/Instrument Sans headings, Manrope controls (existing loaded fonts; fallbacks intact).
- Responsive: grid 2-col ≤880px, 1-col ≤560px, tracker wraps; no horizontal overflow at 1440/768/390 in either theme (verified).

## 4. Preserved learner functionality

All preserved: 24 real phrases, categories/types, local search/filter, Stage 1 Discover (dialogue/literal/figurative/register + TTS), Stage 2 Understand (server-generated options, existing payload `{selectedOption}`), Stage 3 Use (fill/rewrite/spoken transcript incl. mic toggle), Stage 4 Master SRS review, Grove Conversations (scenarios + AI reply, never fakes a score), XP values (Stage2 first-pass +10, Stage3 advancing +20–30, review 0), first-pass idempotency semantics, tier gates (Intermediate+), retry/error flows. No content/scores/progress fabricated.

## 5. Accessibility and lifecycle improvements

- **Tracker:** tabs now carry `role=tab`, `id=grove-tab-N`, `aria-selected`, `aria-controls=grove-stage-panel`, roving `tabindex` (0 selected / −1 others); stage region is `role=tabpanel` with `aria-labelledby` to the active tab. ArrowLeft/Right/Home/End keyboard navigation moves selection and focus (locked steps remain `disabled`).
- **Announcements:** `#grove-live` polite region announces stage changes and short Stage 2/3/Review outcomes (no large-section dumps).
- **Lifecycle:** `_idiomGen` generation counter; `loadData` completion and error rendering check currency (`gen` + `root.isConnected`) before touching the shell; dirty-reload completion checks `root.isConnected`. Existing `AbortController` behavior (details/review/conversation) untouched.
- **Interaction safety:** existing busy guards preserved (Stage2/Stage3/Review/Conversation) — verified by triple-click tests producing exactly 1 mocked request each; controls restore after errors via existing finally-equivalent resets.
- **Reduced motion:** DA block suppresses card transitions/shimmer under `prefers-reduced-motion: reduce` (verified transition-duration ≈0.01ms); essential state changes still occur instantly.

## 6. Test and browser verification results

| Check | Result |
|---|---|
| `node --check frontend/js/views-idioms.js` | PASS |
| `git diff --check -- frontend/js/views-idioms.js frontend/css/dragon-stitch.css` | PASS |
| `npx vitest run tests/idiomSrs.test.js tests/idiomConversation.test.js tests/gate3bModuleGates.test.js` | PASS (3 files, 48 tests) |
| Full backend suite | Not rerun (no backend changes) |

Browser (Playwright Chromium, local app; demo credentials never printed):
- **Real:** library renders 24 cards + real header stats; local search filter (no-match → 0 cards); Stage 1 renders from real details; tracker semantics (`grove-tab-1/true`, panel `grove-stage-panel/grove-tab-1`); ArrowRight selects Stage 2 tab; matrix 1440/768/390 × light/dark no overflow; keyboard focus sample visible; reduced-motion PASS; 0 page errors.
- **Mocked (intercepted POSTs, labeled):** Stage 2 triple-click → 1 request + result renders; Stage 3 triple-click → 1 request; Review select+double-submit → 1 request (mocked `xpEarned: 0` path); library 500 → error state with Try again; delayed-load race → Listening destination unchanged.
- Mocked tests prove renderer handlers/guards only — **not** backend persistence/scoring.

## 7. Screenshots and evidence locations

`docs/stitch/dragon-academy/verification/phase-9/screenshots/`: `library-{1440,768,390}-{light,dark}.png`, `library-1440-light-real.png`, `stage1-1440-light-real.png`, `stage2-1440-light-real.png`, `stage2-result-1440-light-mocked.png`, `stage3-result-1440-light-mocked.png`, `stage4-review-1440-light-mocked.png`, `library-error-1440-light-mocked.png`, `race-load-after-navaway.png`, `library-1440-reduced-motion.png`, `browser-results.json`. Preflight: `../preflight-report.md`.

## 8. XP/progress before-and-after verification

Read-only DB checks (demo account):
- Before: `xp=2517, IdiomProgress=2, mastered=1`.
- After: `xp=2517, IdiomProgress=2, mastered=1`.
- **No real submissions. No XP/progress/history mutation.**

## 9. Known limitations and remaining defects

- Real Stage 2/3/Review backend persistence, first-pass XP idempotency under real concurrent traffic, and SRS rescheduling with real data: **unverified** (mocked only, per instructions).
- Backend (pre-existing, not changed): Stage-3 no-speech baseline speech accuracy 75 (`idioms.js:427` backend route) inflates composites — documented, not reinterpreted; concurrent first-pass XP race possible at API level (frontend guards mitigate UI double-clicks); conversation reply creates/updates progress records (no XP/mastery change).
- TTS listened state verified headlessly only (no acoustic check); real microphone speech capture in Stage 3 not exercised (transcript textarea path exists and was not submitted for real).
- Search debounce timer is not cleared on full route leave (writes target detached root; benign, unchanged).
- Full backend suite not rerun (no backend changes).

## 10. Git integrity and protected Phase 1–8 verification

- Changed: only `frontend/js/views-idioms.js` (renderer region; helpers byte-identical) + appended block in `frontend/css/dragon-stitch.css`.
- Unchanged hashes (spot-verified): `idioms.css EC65A7BA…`, `views-student.js E33D0303…`, `views-reading.js F3C4CA48…`, `index.html C654900B…`, `map-home.js F1294677…`, `views-dragon-academy.js F888BE2C…`, `views-simulator.js 5F077147…`, `views-world-stage.js 735CF05C…`, `app.js 3A6E5B0F…`, `api.js E4FA0947…`, `speech.js B301855D…`, `mic-ui.js 8EEA74BA…`, `backend/src/routes/idioms.js 5DB715D5…`.
- No backend/API/HTML/shared-speech/asset/dependency/lockfile changes. No unrelated uncommitted work overwritten. No commit created.
- Rollback: restore both `*.20261225-121319.bak` backups over the two files; re-run `node --check` + targeted vitest; confirm hashes.

**PHASE 9 CONDITIONALLY VERIFIED**
