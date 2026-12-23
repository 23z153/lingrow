# MODULE STATUS — Speak, Build, Listen/read

Legend: **Done** = redesigned with the practice framework and passing checks ·
**Partial** = some criteria met · **Not started** = unchanged legacy screen.

Criteria: one-task flow (goal → activity → instant feedback → next step) ·
states (loading / empty / error / success) · Lucide icons only · no emojis.

| Region | Module | Route | One-task flow | States | Lucide icons | No emojis | Overall |
|---|---|---|---|---|---|---|---|
| Speak | Read aloud (Speaking Volcano) | `read-aloud` | Done | Done | Done | Done | **Done** |
| Speak | Everyday conversations (Conversation Village) | `situational` | Done (choose → phrases → one prompt per screen → result → next) | Done (loading/empty/error+retry/result; Ignis thinking on submit; mic states on the speaking card) | Done for the module screens (Lucide only) | Done for the module screens | **Done** |
| Speak | Communication simulator | `simulator` | Done (one turn per screen, hint drawer, per-turn feedback, report with next step) | Done (loading/empty/error + AI thinking + all mic states + result) | Done (0 legacy icons in this file) | Done (0 in this file) | **Done** |
| Speak | Public speaking (World Stage) | `world-stage` | Done (hub → setup → prepare → stage → processing → report) | Done (loading/error, mic states, end failure + retry, slow message) | Done (0 legacy icons) | Done (0) | **Done** |
| Build | Grammar | `grammar` | Done (search + level filter, lesson, test with progress dots, server-locked checks, result review, expired-attempt recovery) | Done (loading/empty/error/result) | Done (0 legacy icons) | Done (0) | **Done** |
| Build | Vocabulary | `vocabulary` | Not started | Partial (empty/error/result) | Not started | Not started (24) | **Not started** |
| Build | Whispering Grove | `idioms` | Done (4-stage) | Done (load/error/result, empty state) | Done | **Done (0)** | **Done** |
| Build | Weak Words Lab | `weakwords` | Not started | Partial (load/empty/error/result) | Not started | Not started (18) | **Not started** |
| Build | Curriculum Scrolls | `lessons` | Not started | Partial (empty/error) | Not started | Done (0) | **Not started** |
| Listen/read | Echo Caverns (Listening) | `listening` | Not started | Partial (error/result) | Not started | Partial (1) | **Not started** |
| Listen/read | Scholar's Citadel (Reading) | `reading` | Partial (68ch measure, body font, A−/A+ and audio speed) | Done (load/empty/error/result) | Partial | Partial (9) | **Partial** |
| Listen/read | Discover Realm | `discover` | Not started | Done (load/empty/error) | Not started (6 legacy icons) | Partial (feed 0; booster 5; admin 2) | **Not started** |
| Listen/read | Stories | `story` | Not started | Partial (error/result) | Not started | Not started (7) | **Not started** |

Summary: **6 done · 1 partial · 6 not started** of 13 modules.
Together and Prove were not started, per instruction.

## Corrections (2026-12-23)

- **Discover · no emojis** changed from "Done (0)" to **Partial**: the 0 count covered only
  `discover-feed.js`; `discover-booster.js` has 5 and `discover-admin.js` has 2.
- **Read aloud · states** confirmed **Done**: loading comes from the page skeleton
  (`setView`), the empty state covers "no passages", the mic component exposes
  denied/unsupported/recording/processing/retry, and the result panel covers success and
  scoring errors. The section scan under-reports because the practice functions live
  outside the `VIEW_RENDERERS` block.
- Emoji counts for `views-student.js` modules are renderer-section counts; helper
  functions defined elsewhere in the file can add a few more. Counts for whole-file
  modules (weak words, idioms, reading, discover, simulator, world stage) are exact.

## Contrast re-measurement on changed screens (WCAG, rendered elements)

| Screen / element | Light | Dark |
|---|---|---|
| Read aloud: page title, subtitle, passage, card titles, mic label, footers | 6.31–17.15 | (shell tokens unchanged) |
| Grammar: buttons, pills | 4.57–18.43 | |
| Reading: prose (68ch), pills, tabs, chips | 8.02–15.44 | 8.60–13.61 |
| Map/hubs: nav, cards, headings, muted text (measured in Phase 3) | 6.31–17.15 | 7.47–16.27 |

All measured text now meets 4.5:1. The reading controls previously failed
(1.57 and 2.77) and were fixed in `reading.css` by using the product tokens.

## Notes on the criteria

- **Grammar instant feedback (new):** `GET /api/grammar/:id/test` now also returns a server-side
  `attemptId` (2-hour expiry). `POST /api/grammar/:id/check` locks the first checked answer and
  returns `isCorrect`, `correctOption` and `explanation` only after the lock; repeats are
  idempotent (two tabs included). Final scoring reads locked answers from the server, so
  resubmitting different answers cannot change the score. The UI shows the explanation after
  each check and disables the options.
- Emoji counts were measured per module section (renderer range) with a
  Unicode Extended_Pictographic scan; for read-aloud the practice functions live
  outside the renderer range, so its count is taken from the rewritten block
  (0 emoji, Lucide only).
- "Legacy icons" counts Bootstrap Icons (`bi bi-*`) still embedded in the
  module markup.
- Grammar's per-question explanation cannot be shown before submitting without
  a new backend endpoint; the frontend-only rule blocks that.

## Not done in this pass (remaining work)

- Speak: Conversation Village, Simulator (mic states + emoji/icon
  cleanup + one-task wrappers).
- Build: Vocabulary, Weak Words, Lessons (and Grammar's remaining emoji/icons).
- Listen/read: Listening, Discover, Stories (and Reading's remaining emoji).

## Simulator pass (2026-12-23)

Features preserved (all still present): hub metrics; 5 environments; history + replay; scenario list
(level, best score, characters, goals); config modal (character, level, feedback mode, voice/text,
duration, objective); live session (timer, exit, finish, chat, learning feedback cards, hint drawer
with starters, mic + text input); turn sending; auto-finish on timeout; report (gauge, 6 category
scores, delivery metrics, strengths, recommendations, mistakes, full replay, retry, next); replay
from history.

Changed: Lucide icons only (41 legacy icons replaced, 0 `bi` left in the file); 0 emoji (including
the AI typing indicator); per-turn focus with an "Earlier turns" disclosure; MicUI states
(idle/denied/unsupported/recording/processing/result/retry) with a real-volume waveform; Ignis
idle/listening/thinking in the live screen and cheering/encouraging on the report; double sends
blocked; the text answer is restored on failure and a Retry action re-sends the turn; the in-flight
turn is aborted, the mic released and the timer stopped when leaving the screen
(`SimulatorCleanup` from `setView`); AI/seed text is stripped of emoji before display.

Still not done: many inline styles remain in this file; a full keyboard-only walkthrough and a real
microphone were not available. Contrast measured on the hub and report: 6.1916.61 (light),
3.9916.52 (dark) ? one failure (`.sim-env-subtitle` 3.99) fixed to `var(--color-text-muted)`.

## Everyday conversations pass (2026-12-23)

Features preserved: scenario list (category, level, best score, phrase/prompt counts, context); situation card;
key phrases with speaker, audio, explanation and pro tips; roleplay prompts with options; submit scoring;
per-answer feedback with the recommended answer; retry; back to scenarios.

Changed: Lucide icons only for the module screens; no emoji (the old ??/??/?/? text is gone); shared TurnUI
(thinking row, retry panel, mic mount, composer) also used by the Simulator; one prompt per screen with
progress dots; mic speaking practice on the phrase card with MicUI states; Ignis thinking while the
submit runs; the answers are kept when the submit fails and a Retry action resubmits them; leaving the
screen aborts the request and releases the mic (`SituationalCleanup` from `setView`); no double submits.

Forced-failure check (browser, API stubbed to reject once): error panel appears, the selected answer is
kept, Retry succeeds after the stub is removed. The same check passes for the Simulator turn.

Widths 360/390/768/1440 in both themes: no horizontal overflow. Contrast: light 5.78-16.61,
dark 6.58-15.05 (all >= 4.5).

## World Stage pass (2026-12-23)

Features preserved: hub stats and speaking level; 5 stages with atmosphere/badges/topics;
history with report replay; setup (topic + suggested topics, speaking mode, difficulty,
audience size, time limit, voice/typing, feedback timing); prepare countdown with skip;
live stage (timer with auto-finish, pause, exit, audience and sentiment, pace pill, live
transcript, mic + real-volume waveform, typing fallback, floor question with text-to-speech
and an answer box); processing; report (overall score, grade, audience approval, the same
8 weighted dimensions, delivery metrics, strengths, priority improvement, every improvement
note, grammar corrections, vocabulary upgrades, progress + exercises, full transcript with
listen); try again and next.

Changed: 108 → 2 inline styles (both runtime `--pct` values); 36 → 0 legacy icons;
4 → 0 emojis; Ignis thinking/cheering/encouraging; MicUI states with the exact recovery
wording and a real-volume waveform; one confirmation sheet for Stop and Exit; a double
Stop opens one sheet; the transcript and the last unsent segment are kept on failure with
Retry; the end-scoring call can be retried without losing the transcript; a slow message
appears after 10 seconds; the mic, timer, speech playback and pending responses are
released when leaving the screen (`WorldStageCleanup` from `setView`).

Verified in the browser: full flow to a real report; mic denied then allowed; 4s of silence
→ retry message; leaving while recording releases the mic; forced end failure → Retry →
report; long transcript at 360px wraps and scrolls without sideways scroll; widths
360/390/768/1024/1440 both themes with no overflow. Contrast: hub 5.02 (light) / 5.39 (dark),
setup 6.19, live 4.81 / 4.81, report 5.78 / 6.23 - no failures.

Not verified: a real physical microphone, a screen reader, and real 200% browser zoom
(width checks emulate the reduced viewport).

## Phase 3B Speak cleanup (2026-12-23)

- **Everyday conversations:** 0 inline styles before and after (module was already
  class-based); result feedback contrast 4.21 -> 4.57 (bad-answer text moved to
  `--color-error-text`, feedback card to `--color-surface`); long answers wrap at 360;
  `SituationalCleanup` is now actually called by `setView`, so leaving aborts the
  in-flight submit. Mic denied/allow, failure keeps answers, retry sends once.
- **Simulator:** 79 -> 9 inline styles, all runtime custom properties
  (`--score-color`, `--grade-color`, 6 x `--pct`, `--filler-color`); 0 legacy icons,
  0 emojis. Report keeps the overall gauge first and moves delivery, strengths,
  recommendations, mistakes and replay into `<details>`. Two hub contrast failures
  fixed (streak metric 1.83, environment disclaimer 4.33) and the dark filler stat
  moved to 4.6+. Verified: double Send = 1 request; forced turn failure kept the
  470-char answer and Retry sent it once more; AI reply rendered; 360/768/1440 no
  horizontal overflow.
- **Read aloud:** word-by-word feedback chips failed (1.55-4.07:1); text is now
  `--color-text` with the state shown by a soft background and underline. Passage,
  mic and result views: 5.83 lowest light, 4.98 lowest dark, no failures.

## Phase 4 Grammar pass (2026-12-23)

Features preserved: 243-topic list; progress header; search across title, category,
unit, description and order; status filter; 10-per-page pagination; sequential locks;
lesson with video or rule summary; 10-question test from the server attempt
(`attemptId`); per-question server-locked Check with explanation; progress dots;
server-side final scoring; result with score, pass mark, XP, answer review;
next topic, retake and back.

Added: level filter, "Clear filters" action on the empty state, keys 1-4 to choose
and Enter to check/continue/submit, and an expired-or-submitted attempt panel
(410/409) that explains what happened and starts a new attempt.

Counts for this module: inline styles 97 -> 1 (a runtime `--pct`), emojis 39 -> 0,
legacy icons 10 -> 0, hex colors 1 -> 0.

Verified in the browser: 243 topics, 10 per page, 25 pages; Advanced filter = 62;
search no-match -> Clear; page 2; lesson; 10 questions with 40 options; keyboard
choice + Enter check locked 4 options with feedback; real result 20% with 10
review rows; expired attempt -> new attempt -> 10 fresh questions. Widths
360/390/768/1024/1440: no horizontal overflow. Contrast: lesson 5.78, test 5.78
light / 4.91 dark, result 5.02 light / 4.91 dark. No console errors outside the
forced-failure stubs.

Not verified: a screen reader, a real 200% browser zoom, and two real tabs on the
same grammar question (the expired-attempt path was tested with a 410 stub).
