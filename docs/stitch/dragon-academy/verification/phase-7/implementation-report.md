# Phase 7 — Reading Sanctuary / Scholar's Citadel Redesign
## Implementation + Verification Report

## Final status
**PHASE 7 CONDITIONALLY VERIFIED**

Implementation is complete within the approved 2-file scope. Real browser verification passed for route/feed (real empty state), responsive matrix, keyboard/reduced-motion, and — via clearly labeled mocked passage fixtures — reader, glossary, MCQ answering, submit-guard, results, progress, and navigation-race behavior. A real passage submit could **not** be performed because the local DB contains **0 approved ReadingPassages** (seeding would be a forbidden DB write). No real attempts were created and demo XP is unchanged. Backend submit idempotency was **not** fixed (frontend guard only).

---

## 1. Pre-edit integrity / protection

- Branch: `ui-redesign/dragon-map-shell`
- HEAD: `16d6a922648cee2d8e1eaebb0df7be50e80e0da2` (unchanged)
- Pre-edit `git status --short`: pre-existing Phase 1–6 set (`M index.html, map-home.js, views-dragon-academy.js, views-simulator.js, views-student.js, views-world-stage.js`; `?? docs/stitch/, dragon-stitch.css, frontend/img/stitch/, opencode.jsonc`).
- Backups created before edits:
  - `docs/stitch/dragon-academy/verification/phase-7/views-reading.js.20261225-112109.bak` (39,491 bytes)
  - `docs/stitch/dragon-academy/verification/phase-7/dragon-stitch.css.20261225-112109.bak` (152,041 bytes)
- Source matched preflight: `VIEW_RENDERERS['reading']` at `views-reading.js:811-813`; renderer structure/lines as reported. No material drift.
- Text-corruption check: file is valid UTF-8 (0 replacement chars; no `dY` mojibake in file bytes). Garbled strings seen in preflight console output were PowerShell decoding artifacts, not file content. No copy rewrites were needed/applied.

## 2. Exact scope (only approved files changed)

1. `frontend/js/views-reading.js` — surgical edits inside the Reading renderer/helpers only:
   - Added renderer-local generation guard (`_viewGen`/`_nextGen`/`_isCurrent`, `readingState._gen`) protecting async `renderFeed`, `openPassage`, `renderProgress`, word lookup, submit, and error handlers from stale mount updates after navigation. `closeActivePassage` invalidates pending work.
   - Added `da-reading` root class to all reading shells (8 templates), loading skeletons, passage-open loading state, and feed/progress error states with **Try again** retry buttons.
   - Added single-flight submit guard (`readingState._submitting`): disables submit buttons and shows `Submitting…` while in flight, ignores repeated clicks, restores controls in `finally` (recoverable errors keep the attempt usable).
   - Preserved all API contracts/payloads: `readingFeed`, `readingPassage`, `readingStart`, `readingAbandon`, `readingSubmit({attemptId, answers, readingTimeSeconds, lookedUpWords})`, `readingWordLookup`, `readingFlag`, `readingFeedback`, history/progress. No scoring/XP logic changed.
   - Verification caught and fixed a patch error during testing: the main `#reading-submit-btn` listener had been dropped in the first patch pass (detected via mocked submit count=0, then restored and re-verified count=1 with results rendering).
2. `frontend/css/dragon-stitch.css` — appended only `PHASE 7 — READING SANCTUARY / SCHOLAR'S CITADEL` `.da-reading*` block (light/dark vars, hero, cards, paper, question panel, options, dots, word modal, skeletons, focus-visible, responsive, reduced-motion). No Phase 1–6 CSS modified.

Not changed: `frontend/css/reading.css`, backend/**, `api.js`, `index.html`, `app.js`, `shell.js`, `speech.js`, `mic-ui.js`, other Phase 1–6 files, deps/lockfiles.

## 3. Before/after hashes and sizes

| File | Before bytes | Before SHA-256 | After bytes | After SHA-256 |
|---|---:|---|---:|---|
| `frontend/js/views-reading.js` | 39,491 | `44E774F5E71B2AECE480857CB1BDFBA79CCB0E27BEE06A33CD25B62D7E9BEB2B` | 42,365 | `F3C4CA481B0D176056A7611A727042456F5D679B0F9987685D8DEC6037A885A4` |
| `frontend/css/dragon-stitch.css` | 152,041 | `65860C54…` (Phase 6 state `062A058A…`) | 158,738 | `9E7C8A1974B88491370F6909E08F9F4156C9616C59F1EA41D351C75E29D74945` |

Note: pre-Phase-7 `dragon-stitch.css` hash was `062A058A12A472FE7BE0D8C8765C90DDC697D1388616221C023C9BE96E769B98` (152,041 B, Phase 6 result); backup preserves that exact state.

Diff stat (tracked JS): `views-reading.js | 59 +/− (49 insertions, 10 deletions)` (plus append-only CSS block). Note the main-submit listener restoration is included; net JS change remains surgical.

## 4. Protected Phase 1–6 hashes (unchanged)

| File | SHA-256 |
|---|---|
| `frontend/index.html` | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `frontend/js/map-home.js` | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` |
| `frontend/js/views-dragon-academy.js` | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` |
| `frontend/js/views-simulator.js` | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` |
| `frontend/js/views-world-stage.js` | `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` |
| `frontend/js/views-student.js` | `E9756210A23A5C39E5DE420794F0B8FD1A2836DA2F13D12881EDB6A604FF5D87` |
| `frontend/css/reading.css` | `1450857762AD1DA290F5E804A325FA802C6F61E9AB59B6CDC98F1190BF1C1717` (unchanged) |
| `frontend/js/app.js` | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` |
| `frontend/js/shell.js` | `AECC4D22C4A7C21B60DE5FED594DDB661ECC72AFC2DB70DB6DA477BFD9812D52` |
| `frontend/js/api.js` | `E4FA09471593CB9DEC63AC1D5B14E25DAB0929C8BD88EF14892FF01956C1E0C8` |
| `backend/src/routes/reading.js` | `196FB3B785A18204261A5371E3B7942F8BEB2F7B90E19F4029CDF7C84A8C5296` |
| `backend/src/services/readingService.js` | `4A0C9F3F6BC3131DDE71EAEA87BEBBA03704B0958CD73AE867F6C9F2BE8C691A` |

## 5. Automated / static checks

| Check | Result |
|---|---|
| `node --check frontend/js/views-reading.js` | PASS |
| `git diff --check -- frontend/js/views-reading.js frontend/css/dragon-stitch.css` | PASS |
| `npx vitest run tests/readingCitadel.test.js tests/gate3bModuleGates.test.js` (in `backend/`) | PASS (2 files, 25 tests) |
| Full backend suite | Not rerun (no backend changes; last full pass Phase 5 gap closure 52/499) |

## 6. Browser verification (Playwright Chromium, local app)

### Real-API evidence
- Route `#reading` renders `.da-reading` — PASS.
- Real `GET /api/reading/feed` returns **0 items** (tier 5/C1 adaptive; DB count of approved passages = **0**, verified read-only). Empty state renders ("conquered every available passage" / Show Full Feed) — PASS as real empty-state evidence. Screenshot: `feed-1440-light-real-empty.png`.
- Because there are no approved passages, **no real passage open/start/submit was possible without seeding data (forbidden DB write)**. No real attempt was created.

### Mocked-fixture evidence (explicitly mocked; no DB writes)
Fixture passage/feed/word/submit routes were intercepted in-browser. These prove renderer behavior/handlers, not real API data:
- Mocked feed card → mocked passage open → reader renders (paper, glossary buttons, question panel) — PASS.
- Font +/- and TTS Listen toggle respond (headless state only; audio not acoustically verified) — PASS (limited).
- Mocked glossary lookup opens modal; Escape closes — PASS.
- Answer all MCQs (first option each, Next navigation) — PASS (screenshot `reader-answered-1440-light-mocked.png` shows 4/4 answered, selected states, DA styling).
- **Duplicate-submit guard:** triple JS click on submit during a delayed mocked submit produced **exactly 1** submit request; results rendered once from mocked response — PASS (mocked boundary only).
- Progress tab renders (real progress/history endpoints with empty data) — PASS.
- **Race tests (delayed mocked feed/passage + navigate to `#listening`):** destination Listening view remained; stale Reading shell/reader did not overwrite it — PASS for both. Caveat: Playwright sync route-handler delay blocks the driver thread, so the intermediate loading-shell observation was timing-limited (`loading=False, shell=True`); the load-bearing stale-overwrite assertions passed.

### Matrix / a11y
- Feed screenshots 1440/768/390 × light/dark — no horizontal overflow (diff=0) — PASS.
- Mocked mobile reader (390 light) renders — PASS.
- Keyboard: Tab focus sample visible (`outline: solid` on focused control) — PASS (sample).
- Reduced motion: `prefers-reduced-motion: reduce` matched; DA skeleton/transition rules suppress animation — PASS (media + CSS; skeleton absent in loaded feed so animation-name check limited).
- Critical page errors: 0.
- Screenshots/results: `docs/stitch/dragon-academy/verification/phase-7/screenshots/` (`browser-results.json` plus `feed-*`, `reader-*`, `glossary-*`, `results-*`, `progress-*`, `race-*`).

## 7. Demo account impact

- Before: `xp=2517, readingAttempts(total/completed/inProgress)=0/0/0`.
- After: identical `xp=2517, 0/0/0`.
- **No real Reading attempt created. No XP change.** (First browser attempt also made no writes: feed empty, open click timed out before any start call.)

## 8. Known limitations / deferred (pre-existing, not fixed here)

- Backend `submitPassageAttempt` has no completed-attempt/idempotency guard: replaying a completed attempt can regrade, re-award XP, and inflate passage stats. Frontend single-flight guard mitigates accidental double-clicks only; full idempotency needs a backend fix (out of scope, not claimed).
- Local DB has 0 approved passages, so real passage/submit/history-with-data flows remain unverified against real content.
- TTS listened state verified in headless Chromium only (no audible output check). No microphone involved in Reading.
- Word modal has no full focus trap (Esc/close/focus-to-close present).
- Missing local `region_reading_sanctuary.jpg` asset (not introduced; DA CSS-only hero).

## 9. Rollback

1. Restore `docs/stitch/dragon-academy/verification/phase-7/views-reading.js.20261225-112109.bak` → `frontend/js/views-reading.js`.
2. Restore `docs/stitch/dragon-academy/verification/phase-7/dragon-stitch.css.20261225-112109.bak` → `frontend/css/dragon-stitch.css`.
3. Run `node --check frontend/js/views-reading.js` and `git diff --check -- frontend/js/views-reading.js frontend/css/dragon-stitch.css`.
4. Confirm protected hashes unchanged.

## 10. Final integrity

- Only the two approved source files changed (`views-reading.js` tracked-modified; `dragon-stitch.css` untracked append).
- `reading.css` hash unchanged. No backend/API/DB/schema/deps/lockfile changes. No new session/attempt/XP changes.
- No unrelated uncommitted changes overwritten. No commit created.
- Final `git status --short` adds only `M frontend/js/views-reading.js` to the pre-existing Phase 1–6 set.

**PHASE 7 CONDITIONALLY VERIFIED** — remaining gaps are the empty local passage catalog (no real submit possible) and the unfixed backend submit idempotency (documented, out of scope).
