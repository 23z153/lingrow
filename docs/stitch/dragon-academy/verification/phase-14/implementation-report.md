# Phase 14 — Speaking Volcano / Read Aloud Implementation + Verification Report

- **Date:** 2026-12-25
- **Module:** Speaking Volcano / Read Aloud (`read-aloud`), Speak region
- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2` (unchanged; no commits)
- **Mode:** Approved two-file frontend redesign; all practice/passage/weak-word API traffic was mocked in Playwright; learner data was inspected read-only before and after.
- **Evidence directory:** `docs/stitch/dragon-academy/verification/phase-14/`
- **Implementation status:** Complete within approved scope; all static, preserved-test, mocked browser (25/25), matrix, and data-integrity checks passed. See §15 for the single formal verdict.

---

## 1. Scope and changed files

Only the two approved source files were modified:

| File | Change | Result |
|---|---|---|
| `frontend/js/views-student.js` | Replaced only the `/* ---------------------------- READ ALOUD` through pre-`VOCABULARY` block (lines 259–1277) with the new `.da-readaloud` renderer and logic | 373,903 bytes; all bytes before the READ ALOUD marker and from the VOCABULARY marker onward are byte-identical to the pre-edit backup |
| `frontend/css/dragon-stitch.css` | Append-only Phase 14 section at EOF, introduced by `/* Phase 14 — Speaking Volcano / Read Aloud */` | 219,265 bytes; exact 190,096-byte backup prefix preserved; 29,169 appended bytes |

New Phase 14 evidence added under `docs/stitch/dragon-academy/verification/phase-14/`:

- `screenshots/` (17 PNGs + `browser-results.json`)
- `learner-data-after.json`
- `post-edit-integrity.json`
- `implementation-report.md` (this report)

No changes were made to `app.js`, `api.js`, `speech.js`, `mic-ui.js`, `practice-ui.js`, `shell.js`, `index.html`, backend files, assets, tests, dependencies, configuration, or earlier phase evidence. No commits, resets, stashes, checkouts, or clean operations were performed. All temporary verification scripts and staged outputs outside the repository were deleted before completion.

---

## 2. Backups and hashes

Pre-edit backups retained in `phase-14/`:

| Backup | Bytes | SHA-256 |
|---|---:|---|
| `views-student.js.20261225-153216.bak` | 335,705 | `8348EF79DBF42E0366EDD03463429FE268E0D9AF33BCA4E63030C202C3EEEA6C` |
| `dragon-stitch.css.20261225-153216.bak` | 190,096 | `F8D64B63EDBD85C1F8C9331D044D1AA53CB832428B762EFB51CAD4622D7676DC` |

Post-edit target hashes and boundary proof:

| Target | Result |
|---|---|
| `frontend/js/views-student.js` | 373,903 bytes; SHA-256 `a758cfc2283caf797361c5993c426727b75a1fb8c1910c06149971141ef4a9bd` |
| Read Aloud block | bytes 14,451–64,521 (50,071 bytes); SHA-256 `5a7c80083c8e99f6f0a8a1b52c60996f6a9cc1661246660ebefe1ac5d26c5075` |
| Protected JS prefix (0–14,450) | SHA-256 `26ef0386acc12d40fbcb2126d8a3e53597b1338da7f6429755291c560ce93cb6` — matches preflight boundary hash |
| Protected JS suffix (from byte 64,522) | SHA-256 `c61e3e4d5d305f3a4d6883b0ad522fbd32b72d28e97c4dc3a91b98e4c2c68d3b` — matches preflight boundary hash and backup suffix bytes |
| `frontend/css/dragon-stitch.css` | 219,265 bytes; SHA-256 `45be99c06fc09117c9a9e24e6b4d3376636c4779ec22a30f4c3b7ad2ac78bb6c` |
| CSS appended segment | 29,169 bytes; SHA-256 `0cd82d5fe09b909ebd26dba23e4066e2e35ea035ed7df5b7b71eb552a6c04067`; exact backup prefix; marker appears once at the append boundary |
| CSS selector scope audit | 194 selector lines in the appended segment, 0 outside `.da-readaloud` / `[data-theme="dark"] .da-readaloud` (keyframes `da-ra-*` excluded) |

Protected-file preservation checks all passed:

- 11 pre-edit protected files from `pre-edit-integrity.json` unchanged (app/api/speech/mic-ui/practice-ui/shell/index/backend routes).
- 43 non-target baseline files (frontend renderers/assets/CSS and backend routes/middleware) unchanged.
- Phase 13 backups unchanged (2/2 hashes).
- Prior phase evidence inventories `phase-2` through `phase-13` unchanged (12/12 file/dir counts).
- `post-edit-integrity.json` records all 18 integrity checks as `true`.

---

## 3. Design and visual implementation

- **Direction:** *Speaking Volcano — Ember Stage*: cinematic arena hero using the existing local `frontend/img/stitch/region_speaking_arena.jpg` accent over Midnight/Cobalt gradients, coral/amber ember accents, and calm library/workspace surfaces for high-legibility reading.
- **Tokens/typography only:** Existing Dragon Academy tokens and fonts — Instrument Sans (display), Manrope (body/UI), Red Hat Mono (mono/eyebrow/meta). No Sora, no invented colors, no new assets or external media.
- **Light/dark:** Light surfaces and text use `#F4F7FB` / `#FFFFFF` / `#10172A`; dark uses `#0B1220` / `#151F32` / `#F4F7FB`, verified as distinct computed values in the theme matrix.
- **Library:** Hero with eyebrow, H1 “Speaking Volcano”, honest count chip derived only from returned passage count, actions for “Customize interests” and “Show different passages”, and a responsive passage-card grid (desktop multi-column, mobile single column). Cards show real title/level/interest/word count/source/reading-time metadata only when present; missing metadata uses safe labels (e.g. “Untitled passage”) and never invents word counts, timestamps, or percentages.
- **States:** Four-card shimmer skeleton with `aria-busy`; explicit load error card with retry; genuine empty-state card with real refresh action; loaded catalogue only from API data.
- **Workspace:** Passage title/metadata/source or license, comfortable reading surface and typography, accessible `Passage X of Y` position (no fabricated reading-percentage progress), previous/next with disabled boundary states, Return to library, Listen/Stop, microphone control host, live transcript, and result host.
- **Result:** Server-derived score ring/accuracy/fluency bars, pace chip only when returned, server `xpGain` chip only when provided (`+N XP` or `0 XP`), optional Ignis mascot, word-by-word chips with accessible labels and non-color-only legend, optional server suggestion/tip, and “Read again” / “Choose another passage” actions.
- **Responsive/motion:** Mobile-first layouts; no horizontal overflow at 1440, 768, or 390 px; visible keyboard focus rings; `prefers-reduced-motion` disables skeleton shimmer, smooth scrolling, and collapses transitions.
- **Icon rendering:** `.da-readaloud svg.lucide { fill: none; }` overrides the global `svg { fill: currentColor }` so line icons render as intended (matrix verifies computed `fill: none`).

---

## 4. Functional changes and preserved behavior

- **Catalogue loading:** Calls `Api.passages(null, refresh)` and `Api.getInterestTaxonomy().catch(() => ({ categories: [] }))`; keeps `Api.passages` cache semantics. Refresh/empty-retry/load-retry request `refresh=true` where previously intended. Duplicate renderer invocation disposes the prior instance and reuses the API cache without duplicate DOM roots or live regions.
- **No fabricated fallback content:** Empty response renders no cards and no fallback passages; blank passage text shows a safe note instead of an empty region.
- **Selection:** Mouse, Enter, and Space on card buttons open the passage; selected card gets `aria-current="true"`; focus moves to the passage heading. Re-selecting the already open card restores heading focus.
- **Navigation:** Previous/next enforce boundaries and focus/announce position; Return to library and back-to-Speak preserve `backView: 'speak'` through the existing shell/back mechanism.
- **Narration lifecycle:** Listen/Stop toggles `aria-pressed` and label; speaks real passage text via `SpeechOutput.speak` with `onEnd`; stops on passage change, return to library, programmatic/hash/popstate navigation, and disposal. Natural `onEnd` resets only the current narration instance; stale callbacks are ignored by sequence/session guards.
- **Recording lifecycle:** Uses existing `MicUI` (`markup`, `startWaveform`, `stopWaveform`, `classifyError`, `supported`) and `SpeechInput.start` with existing options. Prevents simultaneous recordings/listening in the workspace. Handles unsupported/denied/recording/processing/retry/result states, interim transcript updates, stop watchdog, duplicate `onEnd`, mic permission denial recovery, and navigation cancellation. Existing mic permission/error messaging classes are preserved.
- **Submission safety:** Single-flight `submitting` guard blocks duplicate clicks, retries, Enter repeats, and duplicate speech `onEnd` callbacks. Submit controls disabled while processing; all workspace/library actions are disabled during pending grading. Failure restores retry with the original payload. On navigation, late async responses are ignored (no result render, no local XP, no weak-word POST). No XP is awarded or hardcoded client-side.
- **Server contract preserved:** Reads original fields `pronunciationScore ?? accuracy ?? derived wordScores`, `fluency ?? accuracy`, `pace`, `pronunciationSuggestions || feedback`, and `wordScores`; displays result/history as before. `progression` is ignored as in the original renderer. `addStudentXP(xpGain)` is called only after a current successful response when `xpGain > 0`; `Api.postWeakWordsBulk` is called only after current success for `bad`/`ok` words.
- **Navigation cleanup without editing `app.js`:** The read-aloud block installs a temporary wrapper around existing `window.setView` at mount, calls its disposal before delegating to the original, and restores the original function on disposal. It also listens for capture-phase navigation clicks plus `popstate`, `hashchange`, `pagehide`, `beforeunload`, and DOM removal via `MutationObserver`; a cleanup hook is stored on the mount. Disposal cancels active recording/waveform, stops narration, disconnects listeners, and clears the hook.
- **Optional reading-progress percentage:** Intentionally omitted because no real per-passage progress source exists; only the true `Passage X of Y` position is shown.

---

## 5. API contracts and payloads

| Client call | Endpoint | Payload / behavior | Browser verification |
|---|---|---|---|
| `Api.passages(null, refresh)` | `GET /api/practice/passages` (`refresh=1` when refreshed) | Array of passage objects; cache TTL preserved | Intercepted in all sessions; fixture with 3 passages; refresh/empty retry asserted `refresh=1`; no real request escaped |
| `Api.getInterestTaxonomy()` | `GET /api/profile/interests/taxonomy` | `{ categories: [...] }`; failure falls back to empty categories | Intercepted with fixture labels (`Science & Space`, `Nature`) |
| `Api.submitReadAloud(payload)` | `POST /api/practice/attempts` | Exact keys `{ passageId, transcript, seconds }`; `seconds` positive integer; expects `{ attempt, xpGain, progression }` | Asserted exact key set, values, method, and endpoint in grading-success; mocked 201/500 responses |
| `Api.postWeakWordsBulk(payload)` | `POST /api/weakwords/bulk` | Exact keys `{ words, source: 'read-aloud' }`; only `bad`/`ok` words from successful current response | Asserted on success, zero-XP success, omitted-XP success, and retry success; zero calls on failure/stale/navigation |
| `SpeechOutput.speak/stop`, `SpeechInput.start/stop`, `MicUI.*` | Browser local APIs / existing app globals | Existing interfaces only; no new helpers/endpoints | Stubbed in page context for deterministic tests; real `MicUI.startWaveform` denied path tested with patched `getUserMedia` rejection |
| `addStudentXP(gain)` | Existing local UI helper | Called only for current successful response with finite `xpGain > 0` | Spied; asserted `[17]`, `[37]`, `[6]`, `[9]`, `[5]`, and no calls for zero/omitted XP/failure/stale |

No real backend scoring/POST request was issued by verification. The production login used the real `/api/auth/login` endpoint and normal read-only boot APIs to reach the authenticated app shell; all practice, attempt, weak-word, and taxonomy endpoints under test were fulfilled by Playwright route fixtures.

---

## 6. Accessibility

- Persistent visually hidden live region `#da-readaloud-live` with `role="status"`, `aria-live="polite"`, `aria-atomic="true"`; announces loading, load count, load/empty/selection/recording/processing/narration/submission/result/retry/error states.
- Headings: single `h1` per view (`Speaking Volcano`), section/panel/result headings; programmatically focusable headings (`tabindex="-1"`).
- Controls are native `button` elements with explicit `type="button"`; back control text includes “Back to Speak”; cards have accessible labels including title and level.
- Explicit labels/names for Listen/Stop (`aria-pressed` + accessible label), microphone action (`aria-label` state-specific), Previous/Next, Return to library, refresh, interests, and result actions. Disabled states use native `disabled` attributes.
- Passage card selection works with keyboard Enter/Space and focuses the passage heading; navigating by next/prev announces `Passage X of Y: Title`.
- Focus restoration: library heading after load/retry, passage heading after selection/navigation, retry button after load/scoring errors, result card after success, microphone after “Read again”. Retry controls are focused so repeated Enter is guarded.
- Live-region errors/result messages verified; error/empty/loading cards do not double-announce via extra `role="alert"`/`role="status"`.
- Visible keyboard focus ring verified (`outline-style: solid`, width ≥ 2px) on a keyboard-focused action; reduced-motion honored (`animation-name: none`, `scroll-behavior: auto`, collapsed transitions).
- Transcript uses a polite live region; word-by-word feedback uses accessible `aria-label` text per word and a text legend (Correct/Near match/Missed), not color alone. Result score ring has `role="img"` and accessible score label.

---

## 7. Automated tests and verification results

### Static / preserved tests

| Check | Result |
|---|---|
| `node --check frontend/js/views-student.js` | PASS (exit 0) |
| `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css` | PASS (exit 0) |
| `npx vitest run tests/speakingVolcano.test.js tests/gate3bModuleGates.test.js` in `backend/` | PASS — 2 files, 23 tests passed (targeted test DB/memory setup; no real practice submission) |
| Boundary/CSS/protected-file integrity script (`post-edit-integrity.json`) | PASS — 18/18 checks; 0 unexpected changes |

### Mocked Playwright scenarios (25/25 PASS)

Environment: Chromium `chromium-1260` at `C:/Users/HP/AppData/Local/ms-playwright/chromium-1260/chrome-win64/chrome.exe`, Playwright via `backend/node_modules/playwright-core`, app at `http://127.0.0.1:5000`, fresh authenticated browser context per scenario, all `/api/**` routed/guarded, practice/passage/attempt/weak-word/taxonomy endpoints served fixtures.

| # | Scenario | Result | Evidence detail |
|---:|---|---|---|
| 1 | `loading-skeleton` | PASS | 4 skeleton cards, library `aria-busy=true`, hero heading, loading live announcement, no real cards while pending; resolves to 3 fixture cards |
| 2 | `safe-catalogue` | PASS | 3 fixture cards, real title, “Untitled passage” fallback, actual count, no undefined/null, Lucide fill `none`, optional metadata only, duplicate-init leaves 1 root/1 live region and reuses cache |
| 3 | `empty-state` | PASS | Genuine no-passages heading/body, 0 cards, 0-count chip, no role duplication, refresh sends `refresh=1`, still no fallback passages |
| 4 | `load-error-retry` | PASS | 503 error card shows server message, retry focused/enabled, retry loads 3 fixtures and restores focus to library heading |
| 5 | `passage-selection` | PASS | Mouse + Enter + Space selection, real text/title, `Passage 1 of 3`, boundary disabled states, metadata/blank text safety, same-index focus |
| 6 | `prev-next` | PASS | Prev/next positions 1→2→3 and back, boundary disabled clicks ignored, title focus and live announcements |
| 7 | `narration-toggle` | PASS | Listen sets `aria-pressed=true`, label/text Stop, speaks real passage text with `onEnd`; second click stops and resets; natural `onEnd` resets |
| 8 | `passage-change-cancels-narration` | PASS | Next/prev/navigation stop narration; sequence guards; 3 starts total, dispose stop invoked |
| 9 | `recording-states` | PASS | Idle→recording→processing→result, interim transcript, one recognition start, Listen disabled while recording/processing, live announcements |
| 10 | `mic-permission-failure` | PASS | Real `MicUI.startWaveform` `NotAllowedError` path → denied state/label/hint/live message, no recognition start/grading; retry after grant starts once; navigation cancels |
| 11 | `grading-success` | PASS | Exact payload `{ passageId:'p1', transcript, seconds:1 }`, server 88%/82%/124 wpm/+17 XP rendered, score bars, words, suggestion, result focus/live, one `addStudentXP(17)`, weak-word payload `['lantern','glowed']` source `read-aloud` |
| 12 | `grading-failure-retry` | PASS | 500 shows error card + message + live message, retry focused/enabled, no XP/weak words; retry sends identical payload, then renders server result and calls XP/weak words once |
| 13 | `double-click-guard` | PASS | Duplicate retry click/dispatch while pending sends exactly one additional request; retry disabled; one XP call after resolve |
| 14 | `enter-duplicate-guard` | PASS | Focused retry + repeated Enter while pending yields one request; disabled control; one XP call after resolve |
| 15 | `single-flight-pending` | PASS | Duplicate speech `onEnd` and forced duplicate events yield one POST; prev/next/back/listen/mic/cards/refresh/interests disabled while pending; live announcement; all controls restored after result |
| 16 | `honest-server-xp` | PASS | Unique server `xpGain:37` shown/announced and mirrored; response `progression.xpAwarded:999` ignored; no `+20` hardcode |
| 17 | `zero-xp-response` | PASS | `0 XP` chip shown, no “+0 XP”, no `addStudentXP`, local XP unchanged, weak words still sent, truthful live announcement |
| 18 | `missing-optional-xp` | PASS | Response without `xpGain` renders result with no XP chip/text/announcement and no XP call; weak words still posted |
| 19 | `navigation-during-async-load` | PASS | After navigating to Speak while passages pending, late response ignored; view stays Speak, no read-aloud DOM/cards revived |
| 20 | `navigation-during-grading` | PASS | After navigating away during pending grading, late response ignored; no result card, no XP call, no weak-word POST, Speak remains |
| 21 | `focus-live-announcements` | PASS | Live region attrs, loading/loaded/selection announcements, focus restoration, button types/labels, single h1, visible focus ring, keyboard selection |
| 22 | `reduced-motion` | PASS | Media query matched, skeleton animation `none`, scroll behavior `auto`, transitions collapsed; workspace still renders |
| 23 | `responsive-theme-matrix` | PASS | 1440/768/390 × light/dark: no horizontal overflow in library or workspace; Instrument Sans/Manrope; no Sora; icon fill `none`; distinct light/dark surfaces |
| 24 | `recording-cancel-on-navigation` | PASS | Back to Speak disposes listeners/wrapper, stops `SpeechInput` + waveform, restores `window.setView`, clears cleanup hook; late `onEnd` ignored with zero grading/weak-word/XP calls |
| 25 | `console-page-error-audit` | PASS | 29 sessions audited: 0 unexpected console errors, 0 page errors, 0 failed requests; 4 expected mocked HTTP 500/503 browser resource logs from intentional failure fixtures |

**Totals:** 25/25 PASS, 0 FAIL, 0 NOT TESTED in the browser suite. Full machine-readable results: `screenshots/browser-results.json` (`summary: { total: 25, passed: 25, failedCount: 0, failed: [], notTested: [] }`).

---

## 8. Browser matrix

| Viewport | Themes | Checks | Result |
|---|---|---|---|
| 1440 × 900 | Light, Dark | Library and opened workspace no document/body/panel/control overflow; correct theme attr; fonts; icons; opaque cards; 3 cards; real passage opens | PASS (both) |
| 768 × 1024 | Light, Dark | Same library/workspace overflow + computed style checks | PASS (both) |
| 390 × 844 | Light, Dark | Same mobile library/workspace overflow checks; touch-layout and bottom-nav overlay inspected in screenshots; no horizontal overflow | PASS (both) |

Computed theme evidence from matrix scenario:

- Light: card background `rgb(255, 255, 255)`, root text `rgb(16, 23, 42)`.
- Dark: card background `rgb(21, 31, 50)`, root text `rgb(244, 247, 251)`.

Screenshots inspected visually for library desktop/mobile light/dark, reading desktop/mobile light/dark, recording, result, loading, error, empty, and dark matrix: hero/card/icon/font rendering, layout, readable passage surface, controls, and result presentation match the approved direction.

---

## 9. Screenshot and evidence inventory

Directory: `docs/stitch/dragon-academy/verification/phase-14/screenshots/`

| File | Bytes |
|---|---:|
| `browser-results.json` | 23,959 |
| `empty-1440-light-mocked.png` | 517,541 |
| `error-1440-light-mocked.png` | 510,270 |
| `grading-failure-1440-light-mocked.png` | 176,851 |
| `library-1440-light-mocked.png` | 545,242 |
| `library-390-dark-mocked.png` | 226,039 |
| `library-390-light-mocked.png` | 228,973 |
| `loading-1440-light-mocked.png` | 502,356 |
| `matrix-1440-dark-mocked.png` | 509,198 |
| `matrix-1440-light-mocked.png` | 527,195 |
| `matrix-768-dark-mocked.png` | 317,988 |
| `matrix-768-light-mocked.png` | 325,829 |
| `reading-1440-light-mocked.png` | 550,551 |
| `reading-390-dark-mocked.png` | 226,793 |
| `reading-390-light-mocked.png` | 229,520 |
| `recording-1440-light-mocked.png` | 210,861 |
| `reduced-motion-1440-light-mocked.png` | 498,091 |
| `result-1440-light-mocked.png` | 169,843 |

Coverage: library desktop/mobile, reading desktop/mobile, recording, result, loading, error, empty, light/dark, all 3 responsive widths, reduced motion, and grading failure. All PNGs were captured in mocked browser sessions; the word `mocked` is included in every filename so evidence cannot be mistaken for real learner submissions. No prior-phase evidence was overwritten.

---

## 10. Mocked vs real verification

| Area | What was real | What was mocked/simulated |
|---|---|---|
| App shell/auth | Real running local server `http://127.0.0.1:5000`, real login UI/API once to create authenticated storage state, fresh contexts reused that storage state; real Chromium DOM/CSS/layout/fonts/focus | — |
| Practice/passages | Real renderer and real `Api` client code paths | `GET /api/practice/passages*`), `GET /api/profile/interests/taxonomy`, `POST /api/practice/attempts`, `GET /api/practice/attempts/me`, `POST /api/weakwords/bulk`, and any other `/api/practice/*` were intercepted by route handlers and served fixture responses. No real passage fetch/write-on-read occurred. |
| Grading | Response rendering and client state transitions exercised with deterministic fixtures (`attempt`, `xpGain`, optional omitted `xpGain`, failure 500, pending gates) | No real `POST /api/practice/attempts` reached backend; no DB writes, no real scoring. |
| Weak words | Client payload construction/trigger timing asserted | No real `POST /api/weakwords/bulk` reached backend; no WeakWord mutation. |
| TTS/narration | Control lifecycle, real text passed to `SpeechOutput.speak`, stale callback guards | `SpeechOutput` stubbed in page context; no audible TTS or audio-device verification. |
| Microphone/STT | `MicUI.markup`/state machine and real `MicUI.startWaveform` permission-rejection branch with patched `getUserMedia` `NotAllowedError` | Successful recording/transcript/`onEnd` paths use `MicUI.startWaveform`, `SpeechInput`, and `SpeechOutput` stubs; no real microphone audio capture/recognition. |
| Layout/theme/a11y | Real Chromium layout at 1440/768/390, real CSS media queries/theme attributes, real keyboard events, real focus/ARIA DOM assertions | Fixtures for passage metadata/text/scores; screenshots are synthetic fixture content, not demo learner live data. |
| Learner database | Read-only Mongoose snapshots before/after | No database mutations; after snapshot matches before invariants. |

**No real submission or persistence occurred.** Console/page audit: 29 sessions, 0 unexpected console errors, 0 page errors, 0 failed requests; 4 expected browser resource-error logs came from our intentional mocked 503/500 fixtures in load-error/retry/double-click/Enter tests.

---

## 11. Learner data before/after (read-only)

Source: `learner-data-before.json` and `learner-data-after.json` (read-only Mongoose queries; `capturedAt` differs only).

| Invariant / metric | Before | After | Match |
|---|---:|---:|---|
| Demo email / role / level | `student@lingrow.demo` / `student` / `Advanced` | same | YES |
| Demo XP | 2517 | 2517 | YES |
| Demo onboardingCompleted / unlockedLevels | true / `["Beginner"]` | same | YES |
| `ReadAloudAttempt` total / demo | 1 / 1 | 1 / 1 | YES |
| `Passage` total / active | 3116 / 3116 | 3116 / 3116 | YES |
| `ReadingPassage` total / approved | 0 / 0 | 0 / 0 | YES |
| `StoryAttempt` total / demo | 0 / 0 | 0 / 0 | YES |
| Demo `ChallengeProgress` total / read-aloud / passage keys | 4 / 0 / 0 | 4 / 0 / 0 | YES |
| Demo `WeakWord` total | 8 | 8 | YES |
| WeakWord by source counts | read-aloud 4, manual 2, simulator 1, world-stage 1 | identical counts | YES |
| `users` / `passages` / `readaloudattempts` collections | 37 / 3116 / 1 | 37 / 3116 / 1 | YES |

Note: the Mongo aggregate array order for `demoWeakWords.bySource` differed between snapshots (unordered aggregation); per-source counts are identical. No learner/catalog mutation occurred.

---

## 12. Deferred backend defects (not fixed; documented)

Per approved scope and preflight, these remain out of scope and are not claimed fixed:

1. Missing module-level backend access gate for `read-aloud` on `/api/practice` (frontend gating only; `requireMinXP(0)` is non-discriminating).
2. Write-on-read / external scraping in `GET /api/practice/passages` and scheduler-driven `Passage` writes.
3. Duplicate first-completion XP (route `awardXP` + progression-engine first-time `awardXP`; response exposes only base `xpGain`).
4. Repeat-attempt XP farming / no backend idempotency on `POST /api/practice/attempts`.
5. Insufficient passage authorization on `POST /api/practice/attempts` (only level check; no active/ownership/module check; no transcript/audio proof).
6. Weak-word bulk endpoint lacks idempotency/rate controls and client still swallows bulk errors after success (`catch(() => {})`).
7. Missing local STT dependency (`@xenova/transformers`), leaving `/api/practice/transcribe` fallback broken in this install.
8. Client-side in-flight grading POST cannot be aborted (`Api.post` has no AbortSignal in this scope); stale response is ignored after navigation, but a real HTTP request already in flight would still reach the server. This is documented as a limitation; it was mocked in verification.
9. Result `progression` payload is ignored as in the original renderer; server-side progression/XP divergence remains a backend concern.
10. Backend scoring remains heuristic/server-side; no acoustic evaluation was added or tested.

---

## 13. Limitations and untested items

- **Real microphone, SpeechRecognition, and audible TTS** were not exercised with physical audio devices; all successful recording/transcript/narration paths used stubs. Only the real permission-denial branch of `MicUI.startWaveform` was exercised with a rejected `getUserMedia` patch.
- **Real grading persistence/XP/progression/badges/weak-word writes** were not exercised. All `/api/practice/attempts*`, `/api/practice/passages*`, `/api/weakwords/bulk`, and taxonomy calls were intercepted; read-only DB snapshots confirm no learner data changed.
- **In-flight request abort limitation:** Because `Api.submitReadAloud` cannot be cancelled via `AbortController` without editing out-of-scope shared API code, navigating away marks the instance disposed and ignores the late result (no render, XP, or weak-word calls), but does not physically abort an already-sent HTTP request. This is covered by mocked pending-response tests.
- **Read again / Choose another passage controls** are implemented with focus/state reset/render behavior in the result markup; the 25-scenario suite verified their presence and result action semantics indirectly (focus/result/read-again code review), but did not add separate click-through scenarios for those two buttons beyond the required suite list.
- **Real browser TTS voice availability, autoplay policies, audio hardware, and acoustic accuracy** may vary by browser/device and remain untested here.
- **No dedicated Stitch Read Aloud screen exists**; visual implementation follows the approved design-system-based direction, not a dedicated export.
- **Screenshot date/state:** evidence screenshots use mocked fixture passages (`The Lantern Keeper`, `Untitled passage`, `Empty Draft`) and mocked scores/XP; they are labeled `mocked` and must not be read as live learner data.

---

## 14. Rollback procedure

If rollback is required, restore only the two approved files from the immutable backups in `docs/stitch/dragon-academy/verification/phase-14/` using file copy (not git reset/stash/checkout/clean):

1. Copy `views-student.js.20261225-153216.bak` over `frontend/js/views-student.js`.
2. Copy `dragon-stitch.css.20261225-153216.bak` over `frontend/css/dragon-stitch.css`.
3. Run `node --check frontend/js/views-student.js`.
4. Recompute SHA-256 and confirm the restored targets match:
   - `views-student.js`: 335,705 bytes, `8348EF79DBF42E0366EDD03463429FE268E0D9AF33BCA4E63030C202C3EEEA6C`
   - `dragon-stitch.css`: 190,096 bytes, `F8D64B63EDBD85C1F8C9331D044D1AA53CB832428B762EFB51CAD4622D7676DC`
5. Confirm all other baseline/protected hashes and prior evidence remain intact; only Phase 14 evidence files need to be removed if explicitly approved.

This rollback is by copy only and preserves all uncommitted Phase 1–13 work. No rollback was needed during implementation.

---

## 15. Verdict

**PHASE 14 CONDITIONALLY VERIFIED**

All approved-scope implementation, preservation, accessibility, responsive/theme, mocked browser (25/25 scenarios), static, targeted test (23/23), and read-only learner-data checks passed. The condition is the intentionally unexercised real microphone/TTS/grading-persistence path and the documented non-abortable in-flight POST limitation, plus deferred backend defects listed in §12; no Phase 15 or backend fix was performed.
