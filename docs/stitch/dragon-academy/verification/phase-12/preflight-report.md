# Phase 12 — Discover Realm (LinGrow Reels): Read-Only Preflight

## Status
**READ-ONLY PREFLIGHT — NO IMPLEMENTATION. No source/CSS/HTML/asset/config/dependency/backend/DB/test changes. No learner submissions. No XP/progress changes.**

Baseline record: `docs/stitch/dragon-academy/verification/phase-12/baseline-20261225-142131.txt` (created at preflight start; no source files touched).

---

## 1. Repository integrity and baseline

- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`
- **`git status --short`:**
  - ` M frontend/index.html`
  - ` M frontend/js/map-home.js`
  - ` M frontend/js/views-dragon-academy.js`
  - ` M frontend/js/views-idioms.js`
  - ` M frontend/js/views-reading.js`
  - ` M frontend/js/views-simulator.js`
  - ` M frontend/js/views-student.js`
  - ` M frontend/js/views-weakwords.js`
  - ` M frontend/js/views-world-stage.js`
  - `?? docs/stitch/`
  - `?? frontend/css/dragon-stitch.css`
  - `?? frontend/img/stitch/`
  - `?? opencode.jsonc`

All Phase 1–11 uncommitted work/evidence preserved. Evidence dirs `phase-1…11` exist; none modified.

### Protected hashes (verified at preflight start)

| File | Bytes | SHA-256 |
|---|---:|---|
| `frontend/js/views-student.js` | 328,799 | `E65471F31C4F5CCCA4980308C8C2C760E30963B9E561B48E25D2B83027CDB953` |
| `frontend/js/views-weakwords.js` | 44,403 | `787261A1C4BE5E6FD2B4A77A323A35FAEC445E949C7A3B1CAE3B09859D3CA640` |
| `frontend/js/views-idioms.js` | 60,285 | `3F66F17C098AC681FAC13EA75E1F9435B5AF539DFC3517EFA9F403E8AAE60619` |
| `frontend/css/dragon-stitch.css` | 180,469 | `70E76EEA5C327581F0FB44D0A2CE8BEC6C1750497E4D3FB21567BFA848E99D83` |
| `frontend/js/views-reading.js` | 42,365 | `F3C4CA481B0D176056A7611A727042456F5D679B0F9987685D8DEC6037A885A4` |
| `frontend/index.html` | 7,589 | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `frontend/js/map-home.js` | 59,153 | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` |
| `frontend/js/views-dragon-academy.js` | 172,135 | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` |
| `frontend/js/views-simulator.js` | 58,510 | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` |
| `frontend/js/views-world-stage.js` | 57,711 | `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` |
| `frontend/js/app.js` | 72,443 | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` |
| `frontend/js/api.js` | 33,461 | `E4FA09471593CB9DEC63AC1D5B14E25DAB0929C8BD88EF14892FF01956C1E0C8` |
| `frontend/js/discover/discover.js` | 3,055 | `24ED369001D79BC04CA776CD74F3813BDB02A4047C02A76A69B57F689DE84910` |
| `frontend/css/discover.css` | 16,847 | `B424D83D2C0ECF287B985DD7BEF7AFD2D6AC8902701C9C70C1334002D4069734` |
| `backend/src/routes/discover.js` | 51,995 | `C75CA53E3C2739635660E316F6B64C9906B6132A21EEC5287AB6CDE5829A9CB1` |

Phase statuses preserved: 1–4 verified; 5–11 conditionally verified with documented limitations (do not reclassify).

---

## 2. Actual next module identification

**Selected: Discover** (route `discover`, display "Discover Realm" / "LinGrow Reels"). Determination from registries, not assumption:
- `shell.js:12-53` REGIONS order: **Build** (grammar✓Ph3, vocabulary✓Ph8, idioms✓Ph9, weakwords✓Ph10, lessons✓Ph11 — complete) → **Listen and read** (`listening`✓Ph6, `reading`✓Ph7, **`discover` ← next**, `story`) → Speak → Together → Prove.
- `app.js:497` nav: `{id:'discover', label:'Discover Realm', icon:'compass', minLevel:'Beginner', badge:'NEW'}` (in the group before Kingdom Realms; the shell-region order above is the curriculum order used by Phases 6–11).
- `map-home.js:34` Build list ends at lessons; Listen region follows the same module order.
- **Tier:** Beginner+ — backend `studentGate = [requireOnboarded, requireModuleAccess('discover')]` (`routes/discover.js:61`), mount at `backend/src/app.js:168` (`/api/v1/discover`, router-level `requireAuth` at `:56`).
- **Implementation status:** fully implemented multi-file subsystem (feed/player/booster/preferences/progress/admin), not a stub.

---

## 3. Renderer architecture and boundaries

Files (all under `frontend/js/discover/`, loaded by `index.html:119-127` in order):
- `discover.js` (3,055 B, 51 lines) — **entry**: `VIEW_RENDERERS['discover']` (`:17`), module-level `activeTab` persists across visits, `cleanupDiscover()` exported (`window.LinGrowDiscover.cleanup`), header with Back + tabs (Reels/Interests/Progress & Saved) + `#discover-tab-body`.
- `discover-api.js` (4,572 B) — `LinGrowDiscover.api` client over `Api.request('/v1/discover/...')` incl. admin/teacher methods.
- `discover-feed.js` (38,058 B) — vertical reel feed: skeleton (`aria-busy`), `AbortController`, IntersectionObserver + scroll fallback, keyboard/touch navigation, like/save/not-interested/share handlers with `btn.dataset.pending` guards, empty (`:190`) and error (`:209`) states, full `cleanup()` (observer/timers/listeners/player).
- `discover-player.js` (15,451 B) — YouTube IFrame API player + native `<video>` fallback, autoplay/mute handling, unavailable/embedding-disabled messages, `cleanupPlayer()`.
- `discover-booster.js` (9,984 B) — English Booster panel: vocab save (disabled during flight), speaking/pronunciation (SpeechInput with typed fallback), quiz submit (disabled during flight).
- `discover-preferences.js` (7,734 B) — interests/goals/level selection, save with disabled state.
- `discover-progress.js` (3,238 B) — stats cards + saved list with Remove (unsave + recursive re-render, no pending guard/catch — see §8).
- `discover-interactions.js` (2,741 B) — report modal (no Esc/focus/pending guard — see §8).
- `discover-admin.js` (23,107 B) — admin UI (separate admin views; out of scope for learner redesign).
- CSS: `frontend/css/discover.css` (16,847 B; responsive `:745,754,785`, reduced-motion block `:794` exists).

**Boundaries for a Phase 12A (recommended):** edit only `discover.js` (entry/header/tabs) + append `.da-discover*` CSS. Feed/player/booster/preferences/progress/interactions/admin files remain byte-identical in 12A (their defects listed as optional 12B). This mirrors the smallest-safe pattern while respecting the subsystem's internal contracts (`LinGrowDiscover.*` registrations, cleanup hooks).

---

## 4. API/backend/database architecture

Mount: `app.js:168` `/api/v1/discover` → `routes/discover.js` (1,2xx lines) with `router.use(requireAuth)` (`:56`); student routes gated by `studentGate` (onboarded + module access), writes additionally `writeLimiter` (90/min/IP, `:44-49`), admin routes `requireRole('admin')`, teacher routes `requireRole('teacher','admin')`.

Student endpoints (client in `discover-api.js`):
- `GET /interests` (`:63`) — seeds catalog if needed (`ensureDiscoverCatalogSeeded`), returns catalog + prefs (defaults B1, goals vocabulary/listening).
- `PUT /interests` (`:85`) — validated slugs/levels/ratio; upserts `UserInterest`. **Mutating** (prefs only, no XP).
- `GET /feed` (`:130`) — personalized feed (`recommendationEngine`), cursor pagination. Read-mostly.
- `GET /saved` (`:162`), `GET /progress` (`:186`) — read-only aggregates.
- `GET /videos/:id` (`:214`) — eligibility-checked detail.
- `POST /videos/:id/interact` (`:244`) — view/like/unlike/not_interested/complete; upserts `VideoInteraction` + counters on `Video`. No XP.
- `POST /videos/:id/save` (`:300`) / `DELETE .../save` (`:322`) — idempotent-flag saves with counter adjustments. No XP.
- `POST /videos/:id/report` (`:341`) — creates `ContentReport`, `reportCount++`, ≥3 auto-flags `NEEDS_REVIEW`. No XP; repeat reports each count.
- `GET /videos/:id/booster` (`:371`) — **get-or-create** (`getOrCreateBoosterForVideo` writes booster doc on first read).
- `POST .../booster/quiz` (`:385`), `.../booster/speaking` (`:401`), `.../booster/vocab-save` (`:424`) — see §6.
- Teacher collections/progress (`:442-536`) and extensive admin ingestion/moderation/channels (`:537+`) — out of learner scope, listed for completeness; admin mutations are role-gated.

Models (`backend/src/models/discover/`): Interest, UserInterest, Video (+Candidate/Permission/Classification/Validation/Source), VideoInteraction, ContentReport, ContentAuditLog, TeacherCollection, TrustedChannel; booster uses `LearningProgress` (discover-scoped: completedActivityKeys, quiz/speaking/pronunciation counters, wordsLearned, xpEarned) via `englishBoosterService.js`.

---

## 5. Real learner data

Read-only DB counts (no writes by this preflight):
- Videos: **5,676 total**, **1,335 APPROVED** (feed-eligible subset subject to validation). Interests active: **35**.
- Demo: XP **2517**, level Advanced; Discover prefs: 7 interests, B1, goals [vocabulary, listening]; Discover progress: `xpEarned=20, quizAttempts=1, speaking=0, pronunciation=0, wordsLearned=0, completedKeys=1`; interactions **137**, saved **1**.
- Write-on-read notes: `GET /interests` may seed catalog (already seeded: 35 active); `GET /booster` creates booster doc per video on first load; feed GET is read-mostly. Browser verification can load feed/progress/saved read-only; opening a booster panel may create its booster record (document, don't surprise).

---

## 6. Mutation and XP audit

| Endpoint | Payload | DB writes | XP | Duplicate/retry behavior |
|---|---|---|---|---|
| `PUT /interests` | `{interests, englishLevel, learningGoals, preferredLanguage, interestRatio}` | `UserInterest` upsert | 0 | Idempotent set; validation errors 400 |
| `POST /videos/:id/interact` | `{type, watchSeconds}` | `VideoInteraction` upsert + `Video` counters | 0 | like/unlike/save-state transitions guarded by current flags; `view` increments viewCount/watchSeconds every call (analytics inflation by design); `complete` latches |
| `POST/DELETE /videos/:id/save` | — | interaction.saved + saveCount | 0 | Flag-guarded; repeats no-op counter-wise |
| `POST /videos/:id/report` | `{reason, details≤500}` | `ContentReport` create + `reportCount++` (≥3 → NEEDS_REVIEW) | 0 | **Every POST counts** — frontend modal lacks pending guard (§8) |
| `POST .../booster/quiz` | `{answers[]}` | Atomic claim on `completedActivityKeys` (`discover:quiz:<id>` `$ne` + `$addToSet` + counters); repeat attempts increment counters only; progression record with `xp:0` | **First completion only: +20 (≥50%) or +10**, via single `awardXP` | **Strongly idempotent incl. concurrency** (atomic check-and-set, `englishBoosterService.js:161-193`); explicitly passes `xp:0` to progression engine to avoid Listening-style double award |
| `POST .../booster/speaking` | `{transcript, mode}` | attempt counter++, key push if first & ≥3 words | **First completion +15** (score = clamp(35..100, words×6)) | Read-check-push-save (**non-atomic**: concurrent duplicates could double-award; frontend disables submit during flight). <3 words: attempts++ but no XP/key |
| `POST .../booster/vocab-save` | `{word}` | `wordsLearned` add; linked `VocabProgress` upsert if word exists in catalogue | **First per video+word +5** | Same non-atomic check-push pattern as speaking |
| GETs (feed/saved/progress/interests/videos/booster) | — | interests seeds catalog (once); booster get-or-create per video | 0 | Safe repeats |

No other XP paths in student routes. Admin/teacher mutations (approve/reject/create/poll/jobs) are role-gated and out of learner scope.

---

## 7. Stitch reference availability

- Project `LinGrow AI: Dragon Academy`; 8 screen exports (dashboard/map/grammar/simulator ×2). **No dedicated Discover/Reels screen**, and no Discover realm node in the Academy Map (map realms: Grammar, Vocabulary, Speaking, Whispering Grove, Listening, Reading, World Stage). ("Discover" in map HTML refers to idiom activity copy, not this module.)
- No discover-specific local artwork in `frontend/img/stitch/` (region images + Ignis only).
- **Synthesis basis:** DA tokens/components + existing `discover-*` semantics (shell/header/tabs/reel cards/booster panel), patterns from Phases 6–11 (heroes, cards, tabs in Idioms, progress rails). Real values only (feed items, saved/progress counts, XP from API). External video thumbnails/YouTube embeds are runtime content, not design assets — no new remote artwork/CDN in redesign scope (player's existing YT API dependency unchanged).

---

## 8. Confirmed defects

1. **Tab semantics incomplete (entry):** `role="tablist"` container (`discover.js` header) but tab buttons have no `role=tab`, `aria-selected`, `aria-controls`, or roving tabindex/keyboard-arrow pattern; body has no `role=tabpanel`/`aria-labelledby`.
2. **Tab-switch async race (entry/progress/preferences):** `switchTab` awaits renderers that write into the shared `#discover-tab-body` without a generation/currency token. Rapid tab clicks (or nav-away/back) can let a stale preferences/progress render overwrite the newer tab. Feed mitigates via AbortController+cleanup; progress/preferences do not abort (progress render captures `container` and writes after await).
3. **Report modal submission guard missing (interactions):** submit button not disabled during POST; double-click creates duplicate `ContentReport`s and increments `reportCount` twice (can hasten NEEDS_REVIEW at 3). Modal also has no Esc-to-close, no initial focus, no focus trap, no focus return.
4. **Progress unsave unguarded (progress):** Remove button handler `await unsaveVideo(); renderProgress(container)` with no pending disable and no catch — failure = unhandled rejection + stale UI; double-click double-sends (server flag-guarded, UI may flicker/re-render twice).
5. **Booster quiz re-enabled after success (booster):** `finally { qSubmit.disabled = false }` (`discover-booster.js:219-221`) allows immediate resubmission — backend XP stays first-only (atomic), but attempt counters/accuracy keep accumulating and UI invites replay confusion. Speaking/vocab-save buttons do restore correctly on error path (verify in 12B).
6. **Non-atomic speaking/vocab XP claim (backend):** read-check-push-save (`englishBoosterService.js:230-240,288-296`) — concurrent duplicate POSTs can both pass `firstCompletion` and double-award (+15/+5). Quiz path shows the correct atomic pattern already used in the same file.
7. **activeTab persistence without currency:** module-level `activeTab` survives route visits (by-design resume), but combined with (2) a slow prior render can land after re-entry. Part of the same generation-guard fix.

## 9. Suspected risks

- Feed scroll/active-video handling at 390px height-constrained reels + safe-area/touch conflicts (touch handlers exist `:797ff`); needs browser verification.
- YouTube IFrame API load failure in restricted/offline contexts leaves reel without playable video (handled with message at `player.js:44,168`, but UX needs verification).
- `GET /feed` personalization with empty prefs (new users) — empty-state exists (`feed.js:190`) but quality depends on recommendation engine fallbacks; verify with demo (has prefs).
- Booster `GET` get-or-create writes during casual panel opens (counted in §5) — verification must record booster-doc creation as expected write-on-read, or mock booster GET.

---

## 10. Proposed visual direction

"Discover Realm / LinGrow Reels" DA shell: cobalt hero header over the existing tab bar (with corrected tab semantics), féed area preserved (reel cards restyled via scoped overrides — feed DOM/classes untouched in 12A), Interests/Progress tabs in DA cards. Dark-first video immersion with light-theme support, reduced-motion respected (feed already has a reduce block in `discover.css:794` — DA block must not regress it). No fake counts; header/back behavior preserved.

---

## 11. Exact implementation scope (proposed, pending approval)

### Phase 12A (recommended smallest safe scope)
1. **`frontend/js/discover/discover.js`** (entry only, 51 lines):
   - Add `da-discover` class to `.discover-shell`.
   - Correct tab semantics: `role=tab` + `aria-selected` + roving tabindex + `aria-controls` on tab buttons; `role=tabpanel`/`aria-labelledby` on `#discover-tab-body`; Arrow/Home/End keyboard handling.
   - Generation token for `switchTab`: capture token per switch; after each tab renderer's await, verify token+mount currency before leaving state inconsistent (cleanup already runs per switch — preserve abort/cleanup behavior; token guards the header/body pairing).
   - Polite live announcement for tab changes (short).
   - Preserve: `activeTab` resume semantics, back-to-dashboard, `cleanupDiscover` export/behavior, all `LinGrowDiscover.*` registrations.
2. **`frontend/css/dragon-stitch.css`** — append `.da-discover*` block (shell/header/tabs/body, light/dark, focus-visible, responsive, reduced-motion safety). `discover.css` untouched.

### Phase 12B candidates (separate approval if desired; NOT in 12A)
- `discover-interactions.js`: report-modal pending guard + Esc/focus management.
- `discover-progress.js`: unsave pending guard + error handling.
- `discover-booster.js`: keep quiz submit disabled after success (or relabel as retry with attempt semantics), announcement polish.
- `discover-feed.js`: only if visual issues surfaced in 12A verification require it.
- Backend (separate maintenance): atomic claim for speaking/vocab-save mirroring quiz pattern.

**Untouchable in 12A:** backend/**, `discover-api.js`, `discover-feed.js`, `discover-player.js`, `discover-booster.js`, `discover-preferences.js`, `discover-progress.js`, `discover-interactions.js`, `discover-admin.js`, `frontend/css/discover.css`, `api.js`/`app.js`/`shell.js`/`index.html`, speech infra, tests/deps.

---

## 12. Verification plan

- Static: `node --check frontend/js/discover/discover.js`; `git diff --check -- frontend/js/discover/discover.js frontend/css/dragon-stitch.css`; boundary proof vs backup (only entry file + append block changed).
- Automated: `discover.test.js`, `discoverInfiniteReels.test.js`, `discoverReelUpgrade.test.js`, `discoverPhase10.test.js`, `discoverAutoApproval.test.js`, `discoverContentRecovery.test.js`, `discoverPhase10B/C` (subset as practical), `gate3bModuleGates` discover entries. No backend changes.
- Real read-only browser: feed loads (real approved videos), tab switching (Reels/Interests/Progress), saved/progress values match API, back button, 1440/768/390 × light/dark, keyboard tab navigation, reduced motion. Note booster GET write-on-read if panel opened — default: don't open booster for real; mock it.
- Mocked: delayed tab renders + rapid switching (stale tab must not overwrite), quiz/speaking/vocab-save submits (counts, restore-on-error), report modal double-submit (if 12B approved), feed empty/error fixtures.
- Real mutations (interact like/save/report/quiz/speaking/vocab-save, PUT interests): **none by default**; each changes counters/XP (quiz first-completion +10/+20, speaking +15, vocab +5). Any real submit needs separate explicit approval with before/after XP + LearningProgress/interaction counts.

---

## 13. Protected files and rollback strategy

- Backups before edits: `discover.js` + `dragon-stitch.css` → `..verification/phase-12/` timestamped.
- Rollback: restore both backups; `node --check` + targeted discover tests; confirm Phase 1–12A hashes (§1 + new) unchanged.
- Protected: backend discover routes/services/models, all other discover subsystem files, `discover.css`, Phase 1–11 evidence. No commits.

---

## 14. Explicit approval checklist

- [ ] Confirm next module is **Discover** (`discover` / LinGrow Reels), entry `frontend/js/discover/discover.js`.
- [ ] Approve **Phase 12A scope**: `discover.js` entry only (DA wrapper, tab semantics/keyboard, switch generation guard, announcements) + append-only `.da-discover*` CSS; feed/player/booster/preferences/progress/interactions files untouched.
- [ ] Decide on optional **12B** items (report-modal guard, progress unsave guard, booster quiz-success state) — each adds a file; approve explicitly if wanted.
- [ ] Acknowledge backend items out of scope: non-atomic speaking/vocab XP claim, report-count-by-design, booster write-on-read.
- [ ] Approve verification stance: real read-only feed/tabs/progress; all submits (interact/save/report/quiz/speaking/vocab-save/interests PUT) mocked by default; any real mutation needs separate approval with stated XP deltas.

**PHASE 12 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL**
