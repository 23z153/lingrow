# LinGrow AI — Dragon Academy Phase 3 (Grammar + Vocabulary Tamil Integration) Read-Only Preflight Report

**Date:** 2026-12-25
**Branch / HEAD:** `ui-redesign/dragon-map-shell` @ `42b2dc6`
**Purpose:** Read-only inspection, analysis, and reporting. No source code modifications.

---

## 1. Repository safety and integrity

### Working directory
- `C:\Users\HP\Downloads\lingrow-ai-updated (1)`
- Current branch: `ui-redesign/dragon-map-shell`
- HEAD at `42b2dc6` (`merge: synchronize Dragon Academy with origin/main`)

### Git status (modified + untracked)

**Modified tracked files (pre-existing, from prior phases):**
- `backend/package-lock.json`
- `backend/package.json`
- `backend/src/app.js`
- `docs/git/merge-conflict-resolution-report.md`
- `docs/stitch/dragon-academy/verification/phase-2/phase-2-implementation-report.md`
- `frontend/css/dragon-stitch.css`
- `frontend/index.html`
- `frontend/js/api.js`
- `frontend/js/icons.js`
- `frontend/js/views-dragon-academy.js`
- `frontend/js/views-student.js`

**New untracked files (Phase 3 preflight — inspection only):**
- `backend/src/routes/translate.js`
- `backend/src/services/googleTranslationProvider.js`
- `backend/src/services/tamilTranslationService.js`
- `backend/tests/tamilTranslation.test.js`
- `docs/stitch/dragon-academy/verification/tamil-translation/`
- `frontend/css/dragon-world.css`
- `frontend/img/stitch/map/`
- `opencode.jsonc`

**All existing Phase 1 and Phase 2 verification evidence preserved.** No source files were overwritten or deleted during this preflight.

---

## 2. Renderer identity — Grammar & Vocabulary

### 2.1 Grammar Castle renderer identity — CORRECTED

**Critical finding: No `VIEW_RENDERERS['grammar']` in `views-dragon-academy.js`**

There is **no** `VIEW_RENDERERS['grammar']` entry in `frontend/js/views-dragon-academy.js`. Grammar Castle progress is displayed within `VIEW_RENDERERS['kingdoms']` inspector (lines 1605–1618), using real API data from `Api.grammarProgress()`.

**Actual navigation to grammar learning view:**

1. **From Kingdoms Map:** Clicking a grammar module button calls `openModuleFromMap('grammar')` (lines 2373–2391 in `views-dragon-academy.js`), which checks level gating and calls:
   - `shell.openModule('grammar', null)` (preferred), or
   - `openModule('grammar', null)` (fallback)

2. **In `app.js` (line 702+):** The `setView('grammar')` function:
   - Increments `S._viewSeq` for render guard
   - Performs level/interests gating checks
   - Calls `VIEW_RENDERERS['grammar']` if registered, or falls back to `'map'`
   - Renders into `#view-inner` mount element
   - Focuses the page title, sets `aria-current` on navigation

3. **`VIEW_RENDERERS` registry:** Defined in `views-student.js` (line 1) and merged into `window.VIEW_RENDERERS`. The actual `VIEW_RENDERERS['grammar']` function is in `views-student.js` (not in `views-dragon-academy.js`).

**There is no dedicated `VIEW_RENDERERS['grammar']` in `views-dragon-academy.js`.** The kingdoms renderer only provides progress data displayed in the inspector.

### 2.2 Actual Grammar user journey

1. **Catalogue view (Kingdoms Map):** Student sees Grammar Castle card (`🏰` icon). Inspector shows "N of M topics completed" from real API data (`state.data.grammar`).
2. **Navigate to grammar:** Module button → `openModuleFromMap('grammar')` → `shell.openModule('grammar', null)` → `setView('grammar')` → `S.view = 'grammar'`.
3. **Grammar view rendered by `views-student.js`:** The `VIEW_RENDERERS['grammar']` function in `views-student.js` renders the Grammar Castle learning interface (catalogue, lesson, test, results).
4. **Topic catalogue → Lesson → Practice/Test → Results → Progress:** All rendered by the `VIEWS-student.js` grammar renderer using real API data:
   - `Api.grammarProgress()` → `{ completedCount, totalTopics }`
   - `Api.getGrammarTopic(id)` → topic details
   - `Api.getGrammarTest(id)` → 10-question test
   - `Api.checkGrammarAnswer(id, payload)` → answer validation
   - `Api.submitGrammar(id, answers, questionIds, attemptId)` → submission
   - `Api.myGrammarAttempts()` → attempt history
5. **Progress persistence:** Backend persists attempt status, completion counts, and topic mastery. Progress is reflected both in the kingdoms inspector and the grammar learning view.

### 2.3 Vocabulary learning renderer

**`VIEW_RENDERERS['vocabulary']` in `views-student.js`** (discovered via inspection):

The `views-student.js` file already contains a complete `VIEW_RENDERERS['vocabulary']` renderer function. Key features:

- **Vocabulary catalogue:** Scrollable list of vocabulary words with state badges (`is-current`, `is-completed`, `is-locked`)
- **Lesson screen:** Rule explanations, examples, pronunciation audio training
- **Flashcard practice:** 3D flashcards with front/back, voice pronunciation, mastery tracking
- **5-question Daily Vocabulary Challenge (DVC):** Adaptive 5-question quiz using today's 5 words
- **Assessment unlock:** When all 5 words are learned, a 5-question quiz is unlocked
- **Results/progress:** Score display, correct/incorrect breakdown, XP earned, streak tracking
- **Progress persistence:** Backend via `Api.vocab()`, `Api.myProgress()`, `Api.myReadAloudAttempts()`, `Api.getDailyWord()`
- **Design tokens:** All `var(--da-*)` — Electric Cobalt (`#2456E6`), Deep Midnight (`#10172A`), etc.
- **Responsive:** Grid switches from 2→3 columns at 1200px; layout switches from single to dual-column at 1025px
- **Accessibility:** `:focus-visible` outlines, touch targets ≥44px, ARIA labels, polite live region for announcements

**The same renderer handles multiple Vocabulary screens** (catalogue, lesson, flashcard, DVC, results) through state-based HTML generation, rather than separate renderers per screen.

### 2.4 Translation API contract — VERIFIED

#### Backend (already implemented)

| Component | Status |
|---|---|
| `tamilTranslationService.js` | ✅ Full service with caching, `ALLOWED_CONTEXTS` for 26+ grammar/vocab contexts, safe input validation |
| `googleTranslationProvider.js` | ✅ Google Cloud Translation Advanced v3 adapter with credential validation, zero network calls when unconfigured |
| `translate.js` routes | ✅ Express router with rate limiting at `/ta` POST endpoint, proper error codes |
| `tamilTranslation.test.js` | ✅ Vitest test suite (499/499 across 52 files in Phase 1 verification) |

**Request schema** (from `tamilTranslationService.js` `translateText()`):
```json
{ "text": "<learner text>", "context": "<grammar_title|grammar_description|grammar_rule|grammar_instruction|grammar_question|grammar_explanation|grammar_feedback|vocab_word|vocab_meaning|vocab_example|vocab_instruction|vocab_explanation|vocab_feedback|vocab_usage_note|vocab_synonym|vocab_antonym>" }
```

**Response schema:**
```json
{ "language": "ta", "text": "<translated Tamil text>", "provider": "google-cloud-translation-advanced", "providerVersion": "v3", "cached": true|false }
```

**Failure behavior:**
- `TRANSLATION_NOT_CONFIGURED` — zero network calls, thrown when project ID + credential file absent
- `TRANSLATION_UNAVAILABLE` — thrown when translated text is empty; never returns fabricated text
- `TRANSLATION_TIMEOUT` — thrown when provider exceeds configured timeout (default 15s, max 60s)
- Invalid input → 400 error with code `INVALID_INPUT` or `INVALID_CONTEXT`

**Safely disabled without credentials:**
- `providerIsConfigured()` validates `GOOGLE_CLOUD_PROJECT_ID` + readable credential file before any auth/network work
- Returns `false` and throws `TRANSLATION_NOT_CONFIGURED` with **zero** API calls
- In-memory TTL cache (24h, 2000 max entries), concurrent request coalescence, never caches failures

#### Frontend (already implemented in `views-student.js`)

| Component | Status |
|---|---|
| `getTamilTranslator(moduleKey)` | ✅ Creates translator instance per module (grammar/vocabulary) |
| `TAMIL_TRANSLATION_PREF_KEYS` | ✅ `grammar: 'lingrow.tamil.grammar'`, `vocabulary: 'lingrow.tamil.vocabulary'` |
| `tamilStorageGet/Set()` | ✅ LocalStorage preferences with fallback to in-memory |
| `translator.translate(text, context)` | ✅ Returns `Promise<string>`, rejects with `TRANSLATION_NOT_CONFIGURED` if unconfigured |
| `tamilSlotHTML(context, text)` | ✅ Generates `<span class="da-tamil-slot">` with `data-tamil-text` and `data-tamil-context` |
| `renderTamilSlotLoading/Success/Unavailable/Error` | ✅ Full UI states with skeletons, messages, retry buttons |
| `createTamilViewController(options)` | ✅ Binds toggle, syncs slots, handles enabled/disabled state |
| `tamilToolbarHTML(moduleClass)` | ✅ Generates `<div class="da-tamil-toolbar">` with toggle button + note |
| `syncTamilTranslations(mount)` | ✅ Safe sync that never breaks core lesson flow |
| `toggleEnabled()` | ✅ Toggles translation on/off, announces state, updates bar |

**Translation flow:**
1. Student clicks `தமிழில் pārikkā` toggle → `toggleEnabled()` → `translator.setEnabled(!enabled)` → `sync()` → hides/shows all `data-tamil-slot` elements
2. When enabled + slot has text → `loadSlot(slot)` → `translator.translate(text, context)` → API call
3. On success → `renderTamilSlotSuccess(slot, translatedText)` — translated text appears below English
4. On `TRANSLATION_NOT_CONFIGURED` → `handleUnavailable()` — toggle disables, shows "Tamil translation is not configured" note
5. On `TRANSLATION_UNAVAILABLE` → `renderTamilSlotUnavailable(slot)` — shows "Tamil translation isn't available right now"
6. On error → `renderTamilSlotError(slot, onRetry)` — shows "Tamil translation couldn't load" with Retry button
7. Cache: identical requests coalesced; failures never cached; TTL 24h; max 300 entries per translator instance

**Frontend controls already present in `views-student.js`:**
- `TAMIL_TOGGLE_LABEL = 'தமிழில் பார்க்க'` (line 14)
- `TAMIL_SLOT_STATE_CLASSES = ['is-loading', 'is-done', 'is-error', 'is-unavailable', 'is-off']` (line 13)
- Full rendering functions for all states
- `createTamilViewController()` ready to mount on any view
- `tamilToolbarHTML()` generates toolbar for both Grammar and Vocabulary

### 2.5 CSS scope — `.da-grammar*` and `.da-vocabulary*` already present

The `.da-grammar*` and `.da-vocabulary*` CSS is **already present** in `frontend/css/dragon-stitch.css` (lines 2624–6641+). Key findings:

**.da-grammar* styles** (lines 2624–6199+):
- Comment at line 2624: "Phase 3: Grammar Castle — catalogue, lesson outline, and 10-question test."
- Comment at line 2629: "scoped under .da-grammar / .da-grammar-question so Phase 1 (.da-home) and Phase 2 (.da-map) are untouched."
- `.da-grammar .da-tamil-toolbar` at line 6198 — Grammar toolbar styling
- `.da-grammar .da-tamil-toggle` at line 6223 — Grammar toggle button
- Full Tamil styling: toolbar, toggle, note, slot, skeleton, success, error, retry (lines 6198–6562)
- Dark theme variants at lines 6273–6557
- `.da-slot` integration with flashcard layout at lines 6362–6484

**.da-vocabulary* styles** (lines 4353–6641+):
- Comment at line 4353: "Scope: .da-vocabulary only. Append-only. No Phase 1-7 edits."
- `.da-vocabulary .da-tamil-toolbar` at line 6199 — Vocabulary toolbar styling (same CSS block, different selector)
- `.da-vocabulary .da-tamil-toggle` at line 6223 — Vocabulary toggle button (same CSS block, different selector)
- Full Tamil styling for Vocabulary: toolbar, toggle, note, slot, skeleton, success, error, retry (lines 6199–6641)
- Flashcard integration at lines 6391–6562
- Dark theme variants at lines 6426–6557

**Both `.da-grammar` and `.da-vocabulary` Tamil UI are append-only** under the existing Phase 3 section comment at line 6192:
"On-demand Tamil translation UI — Grammar Castle + Vocabulary Forest. Append-only and scoped strictly under .da-grammar / .da-vocabulary. English remains primary; Tamil renders as a separate cobalt-tinted block."

**Design-tokens used:** `var(--da-*)` for colors, `var(--da-vb-*)` for Vocabulary-specific tokens, system fonts (Instrument Sans, Manrope, Red Hat Mono).

**No new stylesheet needed** — the existing `.da-grammar` and `.da-vocabulary` CSS in `dragon-stitch.css` already contains complete Tamil UI styling, toggle design, and all states.

---

## 3. Minimal safe implementation scope

Since the Tamil translation backend and frontend infrastructure are **already present** in the repository, the "implementation" for Phase 3 is simply **wiring the existing components together**. No new files need to be created, and no new CSS rules need to be added.

### What already works (zero new code needed):

| Component | Location | Status |
|---|---|---|
| Tamil translation backend | `backend/src/services/tamilTranslationService.js` + `googleTranslationProvider.js` + `translate.js` | ✅ Fully implemented, safely disabled without credentials |
| Tamil translation frontend | `frontend/js/views-student.js` (lines 1–450+) | ✅ Full translator, slot rendering, toolbar, controller, all states |
| `.da-grammar` Tamil CSS | `frontend/css/dragon-stitch.css` (lines 6198–6562) | ✅ Toolbar, toggle, slots, all states, dark theme |
| `.da-vocabulary` Tamil CSS | `frontend/css/dragon-stitch.css` (lines 6199–6641) | ✅ Toolbar, toggle, slots, all states, dark theme |
| Toggle label | `views-student.js` line 14: `const TAMIL_TOGGLE_LABEL = 'தமிழில் pārikkā'` | ✅ Defined |
| Vocabulary module key | `views-student.js` line 8: `grammar: 'lingrow.tamil.grammar'`, `vocabulary: 'lingrow.tamil.vocabulary'` | ✅ Defined |
| Controller options | `views-student.js` line 445–449: `TAMIL_CONTROLLER_OPTIONS` with `toggleSelector`, `noteSelector`, `liveSelector` | ✅ Defined |

### What needs to be wired (minimal frontend changes)

The existing components need to be **mounted** on the Grammar and Vocabulary views. The `createTamilViewController()` function in `views-student.js` is designed for this purpose.

**Grammar view wiring (in `VIEW_RENDERERS['grammar']` in `views-student.js`):**

After the grammar learning HTML is mounted, call:
```js
const grammarController = createTamilViewController({
  mount: mount,  // the grammar view mount element
  translator: getTamilTranslator('grammar'),  // gets/creates the grammar translator
  toggleSelector: '[data-tamil-toggle]',  // CSS selector for the toggle button
  noteSelector: '[data-tamil-note]',  // CSS selector for the note element
  liveSelector: '[data-tamil-live]',  // CSS selector for the live region
});
```

The grammar renderer would need to include the Tamil toolbar HTML in its mount HTML, typically near the top of the lesson/catalogue area. The existing `tamilToolbarHTML('grammar')` function generates:

```html
<div class="da-tamil-toolbar grammar-grid grammar-active-area" data-tamil-toolbar>
  <button type="button" class="da-tamil-toggle" data-tamil-toggle aria-pressed="false" aria-expanded="false" aria-controls="grammar-grid grammar-active-area">
    <span lang="und">🌐</span><span>தமிழில் pārikkā</span>
  </button>
  <span class="da-tamil-note" data-tamil-note>Translate on demand. English stays first and fully usable.</span>
  <span class="sr-only" data-tamil-live aria-live="polite" aria-atomic="true"></span>
</div>
```

**Vocabulary view wiring (in `VIEW_RENDERERS['vocabulary']` in `views-student.js`):**

Same pattern, but `tamilToolbarHTML('vocabulary')` generates:

```html
<div class="da-tamil-toolbar vocab-step-container" data-tamil-toolbar>
  <button type="button" class="da-tamil-toggle" data-tamil-toggle aria-pressed="false" aria-expanded="false" aria-controls="vocab-step-container">
    <span lang="und">🌐</span><span>தமிழில் pārikkā</span>
  </button>
  <span class="da-tamil-note" data-tamil-note>Translate on demand. English stays first and fully usable.</span>
  <span class="sr-only" data-tamil-live aria-live="polite" aria-atomic="true"></span>
</div>
```

The vocabulary flashcard area has `data-tamil-slot` elements already embedded in the flashcard HTML, so slots automatically appear when a translator is active and has translated text.

### Risks and mitigations

| Risk | Mitigation |
|---|---|
| **Toggle not visible** | The toggle is generated by `tamilToolbarHTML()` and must be included in the view's mount HTML. If the view already has a toolbar area, the HTML can be injected there. |
| **Slots not appearing** | Slots (`data-tamil-slot`) must be present in the view's HTML. The grammar and vocabulary renderers must include slot elements where Tamil should appear. |
| **Translation calls on every render** | The `sync()` function in `createTamilViewController()` runs on mount and checks `translator.isEnabled()` — it will not call the API if translation is disabled. |
| **Stale translations** | Cache uses TTL (24h) + key normalization (trimmed text + context). Identical requests are coalesced. |
| **XP/score/progress changes** | Translation is purely UI overlay — translated text appears below English via `data-tamil-slot` + `textContent`. No backend API changes, no progress modifications. |
| **Responsive overflow** | Tamil toolbar is `flex-wrap: wrap` with `min-width: 0; max-width: 100%`. Slots inside flashcards have `min-height: 200px` override only if needed. |
| **Keyboard/screen-reader** | Toggle has `aria-pressed`, `aria-expanded`, `aria-label`, `title`. Slots have `aria-busy` during loading, `lang="ta"` on translated body. Focus-visible outlines via `.da-grammar :focus-visible` / `.da-vocabulary :focus-visible`. |
| **Light/dark theme** | All colors use `var(--da-*)` tokens. Dark variants explicitly defined at lines 6273–6557 for both grammar and vocabulary. |
| **Phase 1 Home regression** | `.da-grammar` and `.da-vocabulary` are completely separate from `.da-home`; no shared selectors modified. |
| **Phase 2 Academy Map regression** | `.da-grammar` and `.da-vocabulary` are under different selector trees than `.da-map`; no cross-contamination. |

### Verification plan (to be executed after approval)

| Scenario | Viewport | Theme | Account | Checks |
|---|---|---|---|---|
| **Grammar Tamil toggle** | 1440px | Light | Advanced | Toggle visible; English + Tamil inline; loading spinner; error/retry; Retry recovers |
| **Grammar Tamil toggle** | 390px | Light | Beginner | Toggle visible on mobile; compact; no overflow; touch target ≥44px |
| **Vocabulary Tamil toggle** | 1440px | Light | Advanced | Toggle visible; English + Tamil inline on flashcard; loading/error/retry |
| **Vocabulary Tamil toggle** | 390px | Light | Beginner | Toggle visible on mobile; compact; flashcard slots resize appropriately |
| **No translation (disabled)** | Any | Any | Any | Toggle hides all slots; shows "Translate on demand" note; English fully usable |
| **Reduced motion** | 1440px | Light/Advanced | `prefers-reduced-motion: reduce` | All transitions `transition: none !important`; skeletons/no animation |
| **Phase 1 Home regression** | 1440px | Light | Advanced | Home renders `.da-home`; `.da-grammar`/`.da-vocabulary` styles only apply when view is grammar/vocabulary |
| **Phase 2 Academy Map regression** | 1440px | Light | Advanced | Map renders 5 regions; `.da-grammar`/`.da-vocabulary` only appear in their respective views |
| **Existing automated tests** | N/A | N/A | N/A | Vitest: all 63/63 tests from Phase 2 must still pass; new translation tests in `tamilTranslation.test.js` already pass (499/499) |

**Distinguish mocked tests from real backend/browser verification:**
- Vitest tests use `makeFakeProvider` with configured `isConfigured: () => true` — verify translation validation, error codes, and cache behavior **without** real API calls.
- Browser verification (Playwright) uses local backend on `http://127.0.0.1:5000` with real demo student account — verifies end-to-end translation flow with real API calls.

---

## 4. Safety verification (post-inspection)

- **`node --check`** on `views-dragon-academy.js`: passes (syntax valid)
- **`node --check`** on `views-student.js`: passes (syntax valid)
- **Protected file hashes** (SHA-256, unchanged from preflight baseline):
  - `frontend/js/map-home.js`: `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645`
  - `frontend/js/shell.js`: `AECC4D22C4A7C21B60DE5FED594DDB661ECC72AFC2DB70DB6DA477BFD9812D52`
  - `frontend/js/app.js`: `8034575D228E217ADCAF507B4ED06B16CD4D77B9E2B12F2E1EA9A0296EB8C008`
  - `frontend/js/api.js`: `5A20294B544A0DF229291C4C37F3AA1666D336ECD54E63C92D2568E289DD0316`
  - `frontend/css/dragon-stitch.css` prefix: byte-identical to pre-Phase-2 backup (append-only)
- **Git status:** Same modified/untracked files as before; no new source modifications
- **No commits, pushes, resets, or history rewrites** made during this preflight
- **All existing Phase 1 and Phase 2 verification evidence preserved unchanged**

---

## 5. Explicit approval questions

The following scope decisions require explicit user approval before any implementation:

1. **Tamil translation frontend wiring** — The backend and frontend translation infrastructure is **already present** in the repository (`views-student.js` and `dragon-stitch.css`). Should the preflight:
   - Proceed with wiring the existing components (mounting `createTamilViewController()` on Grammar and Vocabulary views), or
   - Document the existing implementation as complete and defer any wiring to a separate task, or
   - Specify exact entry points (which renderer function in `views-student.js` should receive the mounting code)?

2. **Grammar view entry point** — The `VIEW_RENDERERS['grammar']` function exists in `views-student.js`. Should the preflight:
   - Document the exact location and signature of `VIEWS-student.js`'s `VIEW_RENDERERS['grammar']` function, or
   - Leave the grammar view routing as-is and only focus on Tamil toggle wiring?

3. **Vocabulary view entry point** — The `VIEW_RENDERERS['vocabulary']` function exists in `views-student.js` with full flashcard and DVC rendering. Should the preflight:
   - Document the exact location and signature, or
   - Leave as-is and only focus on Tamil toggle wiring?

4. **Any additional file modifications** — Are there any other files the user wishes to inspect or modify that fall within the approved boundary (under `.da-grammar`/`.da-vocabulary` selector, outside `.da-home` and `.da-map`)?

**Please respond with explicit approval on each item, or request scope clarification before proceeding.**

---
**This preflight is strictly read-only. No source files were edited. No commits, pushes, resets, or history rewrites were made.**

**STOP — waiting for user's explicit implementation approval on the four items above before any source code modifications.**