# Phase 9 — Dragon Academy Read-Only Preflight

## Status
**READ-ONLY PREFLIGHT — NO IMPLEMENTATION. No source/CSS/HTML/asset/config/dependency/backend/DB/test-state changes made. No real submissions performed.**

---

## 1. Executive summary

- **Selected next module: Idioms & Phrasal Verbs — "The Whispering Grove"** (route `idioms`), determined from the app's own ordering: Build region `['grammar', 'vocabulary', 'idioms', 'weakwords', 'lessons']` (`frontend/js/shell.js:19`, mirrored `map-home.js:34,51`). Grammar (Phase 3) and Vocabulary (Phase 8) are done; Idioms is next in that region. It is also Academy Map realm #4 "Whispering Grove" in the Stitch map.
- Renderer is a **dedicated file**: `frontend/js/views-idioms.js` (1,393 lines) — no shared-file surgery needed (unlike Phases 6/8). Module is fully implemented (library + filters/search + 4-stage player + SRS review + optional AI conversations), Intermediate-gated, with real local content: **24 phrases** (11 idioms, 13 phrasal verbs); demo progress: 2 records, 1 mastered, XP 2517.
- This renderer is comparatively mature: per-stage busy guards, `AbortController` stale-request protection in the player, debounced local search, loading skeleton, error+retry. Remaining risks are styling-system integration (legacy `grove-*`/`idioms.css`), stage-tracker tab semantics, initial-load stale writes (largely benign via detached root), and backend quirks (concurrent first-pass XP double-award race; Stage-3 no-speech baseline 75).
- Recommended scope: **`frontend/js/views-idioms.js` (renderer region only) + append-only `.da-idioms*` block in `frontend/css/dragon-stitch.css`**; `frontend/css/idioms.css` untouched.

**PHASE 9 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL.**

---

## 2. Repository integrity

- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`
- **`git status --short`:**
  - ` M frontend/index.html`
  - ` M frontend/js/map-home.js`
  - ` M frontend/js/views-dragon-academy.js`
  - ` M frontend/js/views-reading.js`
  - ` M frontend/js/views-simulator.js`
  - ` M frontend/js/views-student.js`
  - ` M frontend/js/views-world-stage.js`
  - `?? docs/stitch/`
  - `?? frontend/css/dragon-stitch.css`
  - `?? frontend/img/stitch/`
  - `?? opencode.jsonc`

All Phase 1–8 uncommitted work/evidence preserved; nothing reset/cleaned/stashed/committed by this preflight.

### Relevant current hashes/sizes

| File | Bytes | SHA-256 |
|---|---:|---|
| `frontend/js/views-idioms.js` | 56,424 | `566C12A92AA19FF80947BA0C1C6948A0CD37DE96B04FD08A64D0FA093ADEF337` |
| `frontend/js/views-student.js` | 323,246 | `E33D03031DE7B8D084E721713123EE12B66C0AFDB02136E60DB22F41D5F2FA0F` |
| `frontend/css/dragon-stitch.css` | 163,296 | `5A18603FA9ABA6BBBE042B6E3E90E09BDFBA442136DDDF0920F20A8985CE02B8` |
| `frontend/js/views-reading.js` | 42,365 | `F3C4CA481B0D176056A7611A727042456F5D679B0F9987685D8DEC6037A885A4` |
| `frontend/index.html` | 7,589 | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `frontend/js/map-home.js` | 59,153 | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` |
| `frontend/js/views-dragon-academy.js` | 172,135 | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` |
| `frontend/js/views-simulator.js` | 58,510 | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` |
| `frontend/js/views-world-stage.js` | 57,711 | `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` |
| `frontend/js/app.js` | 72,443 | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` |
| `frontend/js/api.js` | 33,461 | `E4FA09471593CB9DEC63AC1D5B14E25DAB0929C8BD88EF14892FF01956C1E0C8` |
| `backend/src/routes/idioms.js` | 27,546 | `5DB715D5C76A7A35DCF915631BE207C94C619681D56EF4FF279344A10319D9D1` |

Phase 1–8 evidence/backups under `docs/stitch/dragon-academy/verification/phase-1…8/` untouched.

---

## 3. Selected module and source boundaries

- **Display names:** app "Idioms & Phrasal Grove" (`app.js:502`), title "The Whispering Grove: Idioms & Phrasal Verbs" (`app.js:544`), shell plain "Idioms & phrasal verbs — 4-stage learning with review" (`shell.js:78`), Map realm "Whispering Grove" (Stitch map desktop `:347-358`, CTA `:546-554`; in-app map destination `idioms`, progress via `Api.getIdiomsStats()` `views-dragon-academy.js:1635-1654,2421`).
- **Route / renderer key:** `idioms` → `VIEW_RENDERERS['idioms']` (`views-idioms.js:111`). Loaded by `frontend/index.html:111`.
- **Tier access:** **Intermediate+** (`app.js:375` modules map, `:502` nav `minLevel:'Intermediate'`; backend mount gate `requireModuleAccess('idioms')` at `backend/src/app.js:147`). Beginner is locked out at both layers; demo (Advanced) has access.
- **Implementation status:** fully implemented (not partial): library grid with category/type/mastery filters + debounced search (`:191-343`), 4-stage player (`:345-903`: Discover → Understand → Use → Master/recall), SRS scheduling, optional Grove Conversations (`:905-1008,1185-1257`).

### Exact boundaries for a future implementation
- **Editable:** `frontend/js/views-idioms.js` renderer region `111–1393` (helpers at `1–109` may be touched only if strictly necessary — note `escapeHtml` is exported to `window` (`:21`) and used app-wide; preserve its behavior/signature byte-for-byte).
- **Append-only:** `frontend/css/dragon-stitch.css` new `.da-idioms*` block.
- **Must remain byte-identical:** everything outside `views-idioms.js` renderer region; `frontend/css/idioms.css` (legacy `grove-*` system stays loaded; DA block overrides under `.da-idioms` scope — wrap root `grove-app` with an added `da-idioms` class at `:126`); backend/**; `api.js`/`app.js`/`shell.js`/`index.html`; shared speech files.

---

## 4. Frontend/backend architecture

### Frontend (`views-idioms.js`, 1,393 lines)
- Globals/helpers (`:14-109`): `escapeHtml` (also `window.escapeHtml`), `GROVE_CATEGORIES` (5), stateMastery labels, criteria labels, badges, date helpers, `groveHighlight`, `groveSkeleton`.
- Renderer (`:111-1393`): per-entry `state` (`expressions`, `stats`, `filter`, `player`, `detailsCache`, `dirty`); root `.grove-app` with `#grove-shell` + hidden `#grove-player-slot`.
- Data: `loadData` (`:137-169`) → `Api.getIdiomsSummary()` + `Api.getIdiomsStats()` (catch→`{}`); skeleton first; error state with Try again (`loadData(true)`).
- Library: `headerHtml` (mastered/total/due stats from real API), `controlsHtml` (category/type/mastery segmented controls + search), `filteredExpressions` (local filter+debounce `:119`), `cardHtml`/`renderGrid` (`:266-343`).
- Player: `openExpression(id)` (`:392-471`) with per-player `AbortController` + `state.player !== player` stale checks; detail cache; Stage 1 Discover (`:550-629`, dialogue/literal/figurative/register + TTS `speak()` `:1022`); Stage 2 Understand MCQ (`:630-700`) → `submitStage2` busy-guarded (`:1027-1050`); Stage 3 Use fill-blank + rewrite + spoken transcript/mic (`:701-805`, `toggleMic` `:1149+`) → `submitStage3` busy-guarded with empty-answer validation (`:1052-1097`); Stage 4 Master recall (`:806-890`) → `loadReview` (abort-aware `:1099-1119`), `submitReview` guarded incl. `reviewResult` latch (`:1121-1147`); Grove Conversations (`:905-1008,1185-1257`) scenarios + AI reply, abort-aware, submitting guard, retryable errors, **no score faked** (header comment `:7`).
- `closePlayer` (`:359-376`): aborts controllers, stops mic, reloads library if `dirty`.

### API client (`frontend/js/api.js:243-265`)
`getIdiomsSummary` (cached `/idioms`), `getIdiomsStats`, `getGroupedBaseVerbs`, `getIdiomDetails(id,{signal})`, `submitIdiomStage2(id,selectedOption)`, `submitIdiomStage3(id,payload)`, `getIdiomReview(id,{signal})`, `submitIdiomReview(id,selectedIndex)`, conversation scenarios/reply. Submits invalidate the `idioms` cache.

### Backend (`backend/src/routes/idioms.js`, 767 lines; mount `app.js:147` auth+onboarded+module gate)
- `GET /stats` (`:55`), `GET /grouped-verbs` (`:99`), `GET /` summary (`:141`), `GET /:id` details (`:242`).
- `POST /:id/stage2-understand` (`:307-388`): server-side correctness (index vs stored `correctAnswer`, range-validated). XP **+10 only on first pass** (`wasStage2Passed` idempotency, `:347-352`); SRS advance on first pass.
- `POST /:id/stage3-use` (`:392-~530`): empty submission rejected (400). Fill-blank normalized compare; rewrite contains-phrase scoring (100/70/30); speech accuracy from word diff, **default 75 baseline when no speech** (`:427`). Composite 30/40/30, pass ≥60. XP **20–30 only when the pass advances** SRS/mastery (`advanced`, `:487-493`).
- `GET /:id/review` (`:599-618`): builds shuffled meaning options (correct + distractors from other phrases).
- `POST /:id/review` (`:621-688`): grades + reschedules SRS, **XP always 0** (`:683`), but mutates progress (reviewCount/history/nextReviewDate, mastery demotion on lapse).
- `GET /:id/conversation/scenarios` (`:693`), `POST /:id/conversation/reply` (`:710-765`): AI evaluation via `idiomConversationService`; no XP, no mastery change, but creates/updates `IdiomProgress` (`lastConversationScore`, history push, easeFactor bump).
- Models: `IdiomPhrase` (expression/type Level 4–5/category/baseVerb/stage1–3 content/active) and `IdiomProgress` (unique user+expression; legacy mastery + 5-state SRS fields + history array). No `recordActivityCompletion` anywhere in this route → **no Listening-style double award**.

---

## 5. Real data availability and mutation risks

Read-only DB/API counts (no writes by this preflight):
- `IdiomPhrase` active: **24** (idiom 11, phrasal_verb 13).
- Demo (`student@lingrow.demo`): `IdiomProgress=2`, mastered=1, XP **2517**, level Advanced.

Mutation map (for verification planning — **none performed**):
| Action | Persists | XP |
|---|---|---|
| Browse/filter/search, open expression (GETs) | none | 0 |
| Stage 2 correct (first pass per expression) | progress attempts/history/SRS | **+10** |
| Stage 2 repeat correct | attempts/history increments | 0 |
| Stage 3 pass that advances | progress/SRS/mastery | **+20–30** |
| Stage 3 fail | progress/SRS reschedule | 0 |
| Review submit | reviewCount/history/SRS | 0 |
| Conversation reply | creates/updates progress + history | 0 |

Conclusion: read-only browser verification (library, filters, Stage 1, navigation) is safe without approval. Any Stage 2/3 submit needs **explicit approval** (expected XP/progress deltas above); review/conversation submits mutate progress without XP and also need approval if exercised for real. Mocked interceptions are the default-safe path.

---

## 6. Stitch reference coverage

- Project `LinGrow AI: Dragon Academy` (`projects/17402599972656584044`); 8 exports only (dashboard/map/grammar/simulator ×2). **No dedicated Whispering Grove screen.**
- Academy Map realm node exists (desktop `:347-358` "Whispering Grove / Idioms & phrasal verbs", progress chip is prototype data — do not copy; CTA `:546-554` lists sample activities/values — do not copy).
- Local artwork **exists**: `region_whispering_grove.jpg` (988,439 B in `docs/.../assets/`; copy in `frontend/img/stitch/`). May be referenced via existing local path in a future phase; no remote fetch/CDN.
- Synthesis references: Academy Map realm language, Grammar lesson (question/stage structure), Phase 8 Vocabulary (flashcard/stepper patterns), existing `grove-*` component semantics (cards, tracker, options, stage heads) restyled to DA tokens. Real stats only (mastered/total/due from `/stats`).

---

## 7. Verified defects and suspected risks

### Verified (source-evidenced)
1. **Initial-load stale write (low/mostly benign):** `loadData().then(renderShell)` has no mount-currency check; if the user navigates away mid-load, `renderShell` writes into the detached root (invisible) — but `closePlayer`'s dirty-reload (`.then(renderShell)`, `:372-374`) has the same pattern. No visual overwrite of another route expected because writes target the detached `root`, unlike Phases 6–8 shared-mount patterns. Still worth a generation guard in redesign for cleanliness.
2. **Search debounce timer not cleared on unmount** (`state.searchTimer`, `:119`): firing after nav-away re-renders detached grid — benign, same detached-root reasoning.
3. **Stage tracker a11y:** `role="tablist"` with buttons lacking `role=tab`/`aria-selected`/arrow-key pattern (`:473-493`); locked steps use `disabled` (removed from tab order, acceptable but note).
4. **Stage-3 no-speech baseline:** speech accuracy defaults to 75 with no transcript (`idioms.js:427`) — inflates composite scores/XP eligibility vs speech attempts. Pre-existing scoring quirk (backend, out of frontend scope).
5. **Concurrent first-pass XP race (suspected, backend):** Stage 2/3 XP idempotency relies on read-then-save flags (`wasStage2Passed`/`advanced`); two truly concurrent first-pass POSTs could both award. Frontend busy guards (`stage2Busy`/`stage3Busy`/`reviewSubmitting`/`convo.submitting`) prevent normal UI double-submission. Not reproducible/tested here (would require real submits).
6. **Conversation creates progress:** replying (even without opening stages) creates an `IdiomProgress` record (`:742-756`) — mutation side effect of "optional practice"; documented for verification planning.

### Positive findings (already sound — preserve)
- Busy guards on all four submit paths; `AbortController` + player-identity checks on details/review/conversation; error+retry on library load and player open; empty-answer validation server+client for Stage 3; server-side grading (no client-trusted correct index — contrast Phase 8); first-pass XP idempotency in Stage 2/3; review XP=0; conversation never fakes a score; `idioms.css` already has `:focus-visible` rings and a `prefers-reduced-motion` block (`:739`) — DA block must not regress these.

### Suspected / needs browser verification
- Mobile layout of tracker + Stage-3 three-part form (fill/rewrite/speak) at 390px; light/dark contrast of `grove-*` tokens; long-expression wrapping in cards.

---

## 8. Recommended implementation scope

1. **`frontend/js/views-idioms.js`** — renderer region only (`111–1393`; preserve `1–109` helpers incl. `window.escapeHtml`):
   - Wrap root with `da-idioms` class (at `:126`).
   - Add generation guard to `loadData` completion + dirty-reload render (defense in depth; preserve abort/busy logic).
   - Fix tracker semantics (`role=tab`, `aria-selected`, keyboard arrows optional-minimal: at least correct roles/selected state).
   - Add polite live announcements for stage changes/submit results where missing; keep existing busy/disabled behavior.
   - Preserve: all API calls/payloads, SRS/mastery semantics, XP values, conversation no-fake-score behavior, filters/search behavior, SpeechInput/SpeechOutput usage.
2. **`frontend/css/dragon-stitch.css`** — append `.da-idioms*` block restyling `grove-*` components to DA tokens (hero/header stats, cards, controls, tracker, stage panels, options, modals/empty states, skeletons), light/dark, responsive, focus-visible, reduced-motion. Optional local `region_whispering_grove.jpg` header art via existing `frontend/img/stitch/` path (verify path at implementation).

**Untouchable:** `frontend/css/idioms.css`, backend/**, `api.js`, `app.js`, `shell.js`, `index.html`, `speech.js`/`mic-ui.js`, helpers `1–109` behavior, all other renderers/files.

**Cannot fix in scope:** backend concurrent-award race, Stage-3 speech baseline, conversation progress creation, SRS scheduling rules.

---

## 9. Verification plan

- Static: `node --check frontend/js/views-idioms.js`; `git diff --check -- frontend/js/views-idioms.js frontend/css/dragon-stitch.css`; boundary proof (prefix/suffix vs backup).
- Automated: `idiomSrs.test.js`, `idiomConversation.test.js`, `gate3bModuleGates.test.js` (no backend changes); full suite if practical.
- Browser (real, read-only): library load with real 24 phrases, filters/search, open Stage 1, tracker navigation, stats accuracy; 1440/768/390 × light/dark; keyboard (cards are buttons? verify `grove-card` focusable `:248`, tracker, options); reduced motion.
- Mocked (labeled): Stage 2/3/review submits + triple-click single-flight counts, conversation reply error/retry, delayed-load nav-away race.
- Real submits **only with explicit approval**, with before/after XP + IdiomProgress counts reported (expected deltas in §5). Default plan: zero real submits.
- Confirm demo XP/progress unchanged if no real submit approved.

---

## 10. Open questions requiring approval

1. Approve selected module **Idioms / Whispering Grove** (`idioms`) as Phase 9.
2. Approve scope: `views-idioms.js` renderer region + append-only `.da-idioms*` CSS; `idioms.css` untouched; backend quirks documented, not fixed.
3. Approve frontend fixes: loadData generation guard, tracker tab semantics, live announcements (preserve existing busy/abort behavior).
4. Approve verification stance: zero real submits (mocked Stage 2/3/review/conversation) vs approving a minimal real Stage 2 first-pass (+10 XP expected on an unpassed expression — demo has 22 unstarted expressions) with before/after reporting.
5. Approve design synthesis (no dedicated Stitch screen; optional existing local `region_whispering_grove.jpg`; no prototype metrics — real `/stats` values only).

**PHASE 9 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL.**
