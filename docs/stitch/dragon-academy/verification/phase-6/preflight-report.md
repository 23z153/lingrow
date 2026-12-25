# Phase 6 — Listening Observatory (Listening Ocean) Redesign Preflight

## Status
**READ-ONLY PREFLIGHT — NO IMPLEMENTATION. No source/CSS/HTML/asset/config/dependency/backend/DB/test-state changes made.**

---

## 1. Repository integrity

- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`
- **`git status --short` (observed):**
  - ` M frontend/index.html`
  - ` M frontend/js/map-home.js`
  - ` M frontend/js/views-dragon-academy.js`
  - ` M frontend/js/views-simulator.js`
  - ` M frontend/js/views-student.js`
  - ` M frontend/js/views-world-stage.js`
  - `?? docs/stitch/`
  - `?? frontend/css/dragon-stitch.css`
  - `?? frontend/img/stitch/`
  - `?? opencode.jsonc`

All are pre-existing Phase 1–5 uncommitted work/evidence; none overwritten/reset/stashed/committed.

### Phase 1–5 source hash verification (current)
| File | Bytes | SHA-256 | vs Phase 5 evidence |
|---|---:|---|---|
| `frontend/index.html` | 7589 | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` | MATCH |
| `frontend/js/map-home.js` | 59153 | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` | MATCH |
| `frontend/js/views-dragon-academy.js` | 172135 | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` | MATCH |
| `frontend/js/views-student.js` | 309799 | `5EDEF566B040C7D07471103C422065116223C69432E6D51FCF5CB7D33315A322` | MATCH (Phase 3) |
| `frontend/js/views-simulator.js` | 58510 | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` | MATCH (Phase 4) |
| `frontend/js/views-world-stage.js` | 57711 | `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` | MATCH (Phase 5 disclosure-corrected) |
| `frontend/css/dragon-stitch.css` | 135943 | `65860C54CDCE68E8DBD91DC2432F1B77B65636139E76A9F9A4618A1299F45164` | MATCH (Phase 5) |
| `frontend/css/world-stage.css` | 19429 | `077426AA25D9D80E36D5C09FEE56FAC0EC17950BB49C0448BD61B90E76339CEA` | MATCH |
| `frontend/js/speech.js` | 19619 | `B301855DC6434020B3E28F4EA40EE453EEA6BCF1F1B68ECF5ABE8E9995C0DFDF` | MATCH |
| `frontend/js/mic-ui.js` | 5953 | `8EEA74BAD792F4C9B5CA76792EB52A3303DF371E2A2F56C703DD8557FBB88DF2` | MATCH |

Phase 1–5 evidence directories exist under `docs/stitch/dragon-academy/verification/`.

---

## 2. Renderer and architecture (actual)

### Naming
- Live module id/route: **`listening`**.
- App/shell label: **"Listening Ocean"** (`frontend/js/app.js:506,552`; `frontend/js/shell.js:81,108`).
- Map/Stitch realm name: **"Listening Observatory"** (`academy-map-desktop.html:362-375`, `academy-map-mobile.html:268-276`, `views-dragon-academy.js:57-67`).
- The user request calls it "Listening Observatory"; implementation target is the existing `listening` route/module.

### Entry points / registration
- **Renderer:** `frontend/js/views-student.js:1973-2068` — `VIEW_RENDERERS['listening'] = async (mount) => { ... }` (96 lines). Lives inside the 6203-line `views-student.js` (loaded by `frontend/index.html:105`).
- **Next renderer starts:** `VIEW_RENDERERS['story']` at `views-student.js:2071`.
- **App nav:** `frontend/js/app.js:506` (`{id:'listening', label:'Listening Ocean', icon:'headphones', minLevel:'Beginner'}`), title `:552`.
- **Shell:** `frontend/js/shell.js:27` Listen region includes `listening`; module text `:81`; destination map `:108`.
- **Map:** `frontend/js/views-dragon-academy.js:57-67` region `listening-ocean` -> destination `listening`; progress card `:1695-1708` uses `overallActivity.listeningCount`.
- **API client:** `frontend/js/api.js:288-290` — `listeningClips()` GET `/listening/clips`, `submitListening(payload)` POST `/listening/attempts`.
- **Backend mount:** `backend/src/app.js:138` — `app.use('/api/listening', requireAuth, requireOnboarded, requireModuleAccess('listening'), require('./routes/listening'));`

### Existing CSS
- `frontend/css/dragon-academy.css:2413-2442` — `.ocean-waveform`, `.ocean-bar`, `@keyframes oceanWaveBounce`, `.tide-btn.active` (waveform + tide selector).
- `frontend/css/dragon-academy.css:1998-2010` — `.dragon-listening-pulse-ring` / `.mood-listening` (mascot mood, not module layout).
- `frontend/css/components.css:79-80` — `.ig--listening` (Ignis animation).
- No `.da-listening*` scope exists in `frontend/css/dragon-stitch.css`.
- Renderer uses heavy inline styles (tide selector, waveform, cards).

---

## 3. Existing functional journey (actual)

1. **Entry:** user navigates to `#listening` (shell/app/map). `setView` renders `VIEW_RENDERERS['listening']`.
2. **Load:** `const clips = await Api.listeningClips()` (`views-student.js:1974`). No loading skeleton/error/empty UI; failure would throw to global view error handling.
3. **Render list:** maps returned clips into cards (`:1988-2066`). Each card shows level pill, tide speed selector (0.75x/1.0x/1.25x), "Play audio" button, hidden waveform bars, title, question, record button, status/transcript area, result area.
4. **Audio playback:** `SpeechOutput.speak(c.script, { rate: currentSpeed, onEnd })` (`:2033-2041`). Uses browser TTS (SpeechSynthesis), **not** `clip.audioUrl` and **not** an `<audio>` element. Waveform shown while speaking.
5. **Speed:** local `currentSpeed` per card; tide buttons update rate (`:2018-2030`).
6. **Answer capture:** mic button toggles `SpeechInput.start/stop` (`:2044-2064`). No text-input fallback. No TurnUI/MicUI shared component.
7. **Submit:** on speech end with transcript, calls `Api.submitListening({ clipId: c._id, answerTranscript: finalTranscript })` (`:2056`). Shows "Grading…" then score pill + feedback.
8. **Retry:** "tap to try again" after result; re-recording submits a **new attempt** (no client dedupe/idempotency). "Show different audio clips" reloads whole view (`:2067`).
9. **No resume/progress-per-clip UI:** no indication of previously attempted clips; no completion markers.

### What does NOT exist (source-confirmed)
- No real audio file playback (`audioUrl` field exists in model but is never used by frontend).
- No transcript reveal/captions toggle.
- No question choices/multiple-choice; answer is free spoken response graded against script/question.
- No text answer fallback.
- No per-clip completion/progress state.
- No pagination/filters beyond backend level sampling.
- No explicit empty state (empty array would render blank list with only header).

---

## 4. API and backend contracts

### Route: `backend/src/routes/listening.js`
- `GET /clips` (`:11-48`): auth + `requireMinXP(0, 'Listening Comprehension')`. Determines target level from query or highest unlocked (`:13-16`). Student level gate via `canUserAccessLevel` (`:18-25`, 403 with `locked/requiredLevel/unlockedLevels`). Samples 5 active clips for target level; falls back to any active level, then any clips (`:28-42`). Returns raw clip array.
- `POST /attempts` (`:50-88`): auth. Body `{ clipId, answerTranscript }`. Loads clip (404). Student level gate against `clip.level` (`:56-63`). Scores via `scoreListening` (`:65`). Creates `ListeningAttempt` (`:66`). Awards XP `Math.round(5 + result.score/10)` (`:68-69`). Records progression `activityType/category: 'listening'` (`:71-82`, errors swallowed). Returns `201 { attempt, progression }`.

### Models
- `ListeningClip` (`backend/src/models/ListeningClip.js`): `title` required, `level` Beginner/Intermediate/Advanced default Intermediate, `accent` default General American, `audioUrl` default '', `script` required, `question` required, `department` default General, `source` scraped/curated default curated, `active` default true indexed, timestamps.
- `ListeningAttempt` (`backend/src/models/ListeningAttempt.js`): `user` ref User required indexed, `clip` ref ListeningClip required, `answerTranscript` required, `score` Number, `feedback` string, timestamps.

### Scoring service
- `scoreListening` (`backend/src/services/llmService.js:536-572`): heuristic base score from word overlap/count; then optional local Llama JSON override (`score`,`feedback`); fallback engine label `LinGrow-Llama3-Local-Engine (100% Private Offline)`. Clamps score 0-100.

### Progress integration
- `backend/src/routes/progress.js:51-58,111-120` counts `ListeningAttempt` docs for today (dragon mission "Dive into Listening Ocean", target 1, +20 XP reward, destination `listening`).
- `backend/src/routes/progress.js:147-159` also uses `listeningCount` in overall progress logic.
- `backend/src/app.js:138` applies module access gate `requireModuleAccess('listening')`.

---

## 5. Data and progress integrity

- **Persistence:** `ListeningAttempt` stores user/clip/answerTranscript/score/feedback/timestamps. No update endpoint; each submission creates a new record.
- **XP:** awarded immediately on each attempt (`awardXP`, +5 to +15 by score). **No duplicate-submission guard / idempotency key / "first attempt only" guard** in route — repeated submissions create more attempts and award more XP (pre-existing behavior, not redesign scope).
- **Progression:** `recordActivityCompletion` called per attempt; swallowed on error.
- **Access control:** module gate at mount (Beginner+) plus per-request level check on clips and attempts.
- **No session/attempt resume model:** stateless clip list + create-attempt only.
- **No stored audio playback position/progress.**

**Do not alter backend behavior during redesign.**

---

## 6. Stitch reference mapping

### Available Stitch evidence
- Project: `LinGrow AI: Dragon Academy` (`projects/17402599972656584044`) per local Stitch records.
- Exported screens (8): dashboard/map/grammar/speaking-simulator desktop+mobile only.
- **No dedicated Listening Observatory/Listening Ocean screen export exists.**
- Academy map contains Listening Observatory realm node (desktop `:362-375`, mobile `:268-276`) with title "Listening Observatory", subtitle "Accent & lecture briefings", icon headphones, progress 42% (prototype value), CTA "Enter Observatory". Image ref `region_listening_observatory.jpg` is external/missing in local assets (per README/asset inventory).

### Design synthesis (proposed, not invented Stitch values)
- Reuse Dragon Academy tokens/components already in `dragon-stitch.css` / `tokens.css`: cobalt/midnight/coral/amber, Sora/DM Sans/JetBrains Mono, card radii, `.da-*` surface patterns, Ignis, Lucide, PracticeUI/MicUI/Loader patterns.
- Map realm concept -> "Listening Observatory / Ocean" hero: dark ocean-observatory header, clip cards as "signal briefs" / listening stations.
- Preserve existing tide speed control and waveform concepts but restyle to DA tokens.
- **Do not** copy prototype metrics (42%, "Product Keynote Briefing", "+40 XP" etc.) into product UI.
- Missing asset: `region_listening_observatory.jpg` has no local embedded copy; avoid dependency on it (use CSS/gradient/iconic hero consistent with DA system).

---

## 7. Proposed exact implementation scope (smallest safe)

### Recommended scope (Phase 6A, frontend-only)
1. **`frontend/js/views-student.js`** — refactor only the `VIEW_RENDERERS['listening']` block (currently `:1973-2068`) into a DA-styled renderer. Keep route key `listening`, keep API calls/payloads unchanged (`Api.listeningClips()`, `Api.submitListening({clipId,answerTranscript})`). Add `da-listening`/`da-listen-*` class hooks. Preserve TTS playback via SpeechOutput and speech capture via SpeechInput. Add text-answer fallback (uses same `answerTranscript` field) for accessibility/parity; no new API. Add explicit loading/empty/error/retry UI states. No backend changes.
2. **`frontend/css/dragon-stitch.css`** — append only a new Phase 6 block scoped to `.da-listening*` (after Phase 5 block). No edits to existing Phase 1–5 blocks.

### Files that must remain untouched
- `backend/**` (routes/models/services/progression/XP)
- `frontend/js/speech.js`, `frontend/js/mic-ui.js`, `frontend/js/turn-ui.js`, `frontend/js/practice-ui.js`, `frontend/js/app.js`, `frontend/js/shell.js`, `frontend/js/api.js`, `frontend/index.html`
- `frontend/js/views-world-stage.js`, `views-simulator.js`, `views-dragon-academy.js`, `map-home.js`
- other renderers inside `views-student.js` outside listening block
- `frontend/css/world-stage.css`, `frontend/css/components.css`, `frontend/css/dragon-academy.css` (legacy waveform/tide classes can remain; new DA-scoped styles override where needed)

### Behavior to preserve
- Route `#listening`, nav/map entry points, Beginner module access.
- `Api.listeningClips()` / `Api.submitListening()` contracts unchanged.
- TTS playback of `clip.script` at selectable speed.
- SpeechInput answer capture and submission of transcript.
- Score/feedback display from server response.
- "Show different audio clips" refresh.
- No backend XP/progression/gating changes.

### Rollback
- Revert only the listening renderer block in `views-student.js` and the appended `.da-listening` CSS block in `dragon-stitch.css`; keep Phase 1–5 untouched.

---

## 8. Risks and known defects

### Pre-existing (do not fix in redesign unless explicitly approved)
- **XP farming / no attempt idempotency:** POST `/attempts` awards XP and records progression on every submission (`listening.js:68-82`); no dedupe/first-completion guard.
- **No real audio playback:** `audioUrl` unused; TTS reads script (also reveals content). Product mismatch if real audio is expected.
- **Speech-only answer path:** no text fallback; unsupported browsers get toast but no alternative.
- **Random clips/no stable completion:** each load samples random clips; no "already attempted" markers.
- **No loading/empty/error states** in renderer.
- **Inline styles** and old ocean/tide visual language.
- **Large shared file risk:** `views-student.js` is 6203 lines; surgical edit required.
- **LLM scoring variability:** score depends on local Llama availability; heuristic fallback is coarse.

### Redesign risks
- Breaking SpeechInput/SpeechOutput handlers while restructuring DOM.
- Accidentally changing request payloads (`clipId`, `answerTranscript`).
- CSS leakage into other views (mitigate with `.da-listening` scope).
- Mobile overflow from tide controls / transcript area.
- Accessibility regressions (button names, live regions, focus).

---

## 9. Browser verification plan (for implementation phase)

- Static: `node --check frontend/js/views-student.js`; `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css`.
- Automated: listening-related backend tests (if present), plus full backend regression suite (`cd backend && npx vitest run`) to confirm no regressions.
- Browser (real, local app): login as documented Advanced demo (credentials not printed), open `#listening`, verify clip load, play TTS, change tide speed, submit spoken answer (simulated/mocked speech input only; no real mic) and/or text fallback if added, verify score/feedback render, refresh clips, check empty/error handling via controlled mock, verify 1440/768/390 light+dark, keyboard focus, reduced motion.
- Confirm no XP/session side effects beyond expected single attempt(s) created by the test flow (report count/delta). Do not claim no DB writes if a real submit is performed.

---

## 10. Rollback plan

- Backup `views-student.js` and `dragon-stitch.css` before edit.
- Revert only the listening renderer block and appended `.da-listening` CSS block.
- Re-run `node --check` and targeted tests.
- Confirm hashes for Phase 1–5 files unchanged.

---

## 11. Approval checklist

- [ ] Approve module identity: redesign existing `listening` route ("Listening Ocean") as "Listening Observatory" DA-styled view (no new route).
- [ ] Approve scope: **`frontend/js/views-student.js` listening block only** + **append-only `.da-listening*` block in `frontend/css/dragon-stitch.css`**.
- [ ] Approve preserving TTS-based playback (`SpeechOutput.speak(script)`) — no real audio player / no `audioUrl` behavior change.
- [ ] Approve adding text-answer fallback (same `answerTranscript` payload) for accessibility (optional but recommended).
- [ ] Approve no backend/XP/gating/attempt-dedupe changes (record pre-existing XP-per-attempt issue as known).
- [ ] Approve verification: real browser text/simulated-speech flow may create ListeningAttempt/award XP; will be reported with before/after counts.
- [ ] Confirm no Stitch dedicated listening screen exists; approve DA-token synthesis (no prototype 42%/sample activity fake data).

**Recommendation:** proceed with Phase 6A frontend-only redesign scoped to the listening renderer in `views-student.js` + append-only `dragon-stitch.css`, after explicit approval. Highest-risk area is the shared 6203-line `views-student.js` edit and preserving SpeechInput/SpeechOutput behavior.

**WAITING FOR USER APPROVAL — NO SOURCE FILES MODIFIED.**
