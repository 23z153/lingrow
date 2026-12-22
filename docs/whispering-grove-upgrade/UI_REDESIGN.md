# UI REDESIGN — Whispering Grove

## 1. Design direction

A quiet enchanted-forest identity layered on a modern learning app: forest green, sage, warm ivory and muted gold; generous whitespace; short labels; one purpose per screen. No fantasy-game chrome, no repeated instructions, no decorative statistics.

Design tokens live in a scoped block (`.grove-app`) inside `frontend/css/idioms.css`, with `[data-theme="dark"]` overrides. The module inherits the app typography (`--font-display` / `--font-body`) and does not override global styles.

Palette (light → dark):

| Token | Light | Dark |
|---|---|---|
| `--grove-forest` | `#1f4d3a` | `#9cc3aa` |
| `--grove-sage-soft` | `#e9f1ea` | rgba sage 12% |
| `--grove-ivory` | `#faf8f1` | `#101d17` |
| `--grove-gold` | `#b98a2f` | `#d8b264` |
| `--grove-surface` | `#ffffff` | `#16241d` |
| `--grove-ink` | `#1d2b24` | `#e7efe9` |

## 2. Screens

### Grove library (`#grove-shell`)
- Compact header: eyebrow "Whispering Grove", title, subtitle "Learn expressions. Speak naturally.", three stat pills (mastered / total / due).
- Controls: search, type segment (All / Idioms / Phrasal verbs), mastery select, category chips.
- Expression cards show only: expression, type badge, short meaning, mastery state dot, category (+ base verb for phrasal verbs, review-due flag).
- Responsive auto-fill grid (min 255 px cards).

### Expression journey (`#grove-player-slot`)
- Top bar: back button, type/level/category badges, mastery state, "💬 Conversation practice" entry.
- Compact tracker: Discover → Understand → Use → Master with done/current/available/locked states.
- Stage panels (see `LEARNING_FEATURES.md`).

## 3. Components

Buttons (primary/ghost/gold/danger), segmented control, chips, badges, mastery dots, MCQ options with selected/correct/wrong states, feedback blocks (ok/bad/warn), progress bars, score ring (conic-gradient), chat bubbles, scenario cards, textareas, inline validation check, spinner, skeletons, empty states.

## 4. Interaction & motion

- Only lightweight fade/slide on panel changes, hover lift on cards and a spinner.
- `@media (prefers-reduced-motion: reduce)` collapses all Grove animations/transitions to ~0.
- No animation blocks input; nothing waits on motion.
- Keyboard: everything actionable is a native `button`/`input`/`select`/`textarea`; `:focus-visible` rings are defined for every control; `aria-pressed` reflects toggle states.

## 5. Responsive verification

Verified by loading the app in sized iframes against the running server and checking `scrollWidth` vs `clientWidth` plus any element extending past the viewport:

| Viewport | Overflow | Elements past edge | Player panel width | Tracker labels |
|---|---|---|---|---|
| 360×800 | no | none | 326 px | current only |
| 390×844 | no | none | 356 px | current only |
| 768×1024 | no | none | 740 px | all 4 |
| 1440×900 | no | none | 1096 px | all 4 |
| 1920×1080 | no | none | 1096 px | all 4 |

Mobile rules: tracker labels collapse to the current step, action buttons stretch, dialogue speaker column narrows, conversation score centers.

## 6. Browser verification (live app)

Against the running server at `http://localhost:5000` (desktop app browser):

- Grove library rendered 24 cards and 6 category chips; header/stat pills correct.
- Search "midnight" → 1 card; category "Daily Life & Social" → 5 cards.
- Opened "Call it a day": Stage 1 dialogue (3 lines, expression highlighted), tracker `current/available/locked/locked`.
- Stage 2: submit disabled until selection; correct answer → success feedback; continue enabled.
- Stage 3: fill chip + rewrite; inline "✓ Includes…" validation; result 93/100 with per-part bars, model answers, +29 XP.
- Stage 4: recall challenge loaded (4 options), correct answer → state advanced Familiar → Strong, next review shown, interval 7 days.
- Grove Conversations: 6 scenarios (category-relevant first), reply evaluated by the live local model in ~3 s → score 65, criteria bars, feedback, better example, partner follow-up.
- Console errors: none. Horizontal overflow: none at the app viewport (912 px).
