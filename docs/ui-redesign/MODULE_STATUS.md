# MODULE STATUS — Speak, Build, Listen/read

Legend: **Done** = redesigned with the practice framework and passing checks ·
**Partial** = some criteria met · **Not started** = unchanged legacy screen.

Criteria: one-task flow (goal → activity → instant feedback → next step) ·
states (loading / empty / error / success) · Lucide icons only · no emojis.

| Region | Module | Route | One-task flow | States | Lucide icons | No emojis | Overall |
|---|---|---|---|---|---|---|---|
| Speak | Read aloud (Speaking Volcano) | `read-aloud` | Done | Done | Done | Done | **Done** |
| Speak | Everyday conversations (Conversation Village) | `situational` | Not started | Partial (empty/error/result) | Not started | Partial (section is emoji-free) | **Not started** |
| Speak | Communication simulator | `simulator` | Not started | Partial (load/empty/error/result) | Not started (41 legacy icons) | Not started (3) | **Not started** |
| Speak | Public speaking (World Stage) | `world-stage` | Not started | Partial (load/empty/error/result) | Not started (36 legacy icons) | Not started (4) | **Not started** |
| Build | Grammar | `grammar` | Partial (progress dots, per-question server-locked instant feedback, result summary; explanation now shown after each check) | Partial (load/empty/error/result) | Partial (2 legacy icons) | Partial (13) | **Partial** |
| Build | Vocabulary | `vocabulary` | Not started | Partial (empty/error/result) | Not started | Not started (24) | **Not started** |
| Build | Whispering Grove | `idioms` | Done (4-stage) | Done (load/error/result, empty state) | Done | **Done (0)** | **Done** |
| Build | Weak Words Lab | `weakwords` | Not started | Partial (load/empty/error/result) | Not started | Not started (18) | **Not started** |
| Build | Curriculum Scrolls | `lessons` | Not started | Partial (empty/error) | Not started | Done (0) | **Not started** |
| Listen/read | Echo Caverns (Listening) | `listening` | Not started | Partial (error/result) | Not started | Partial (1) | **Not started** |
| Listen/read | Scholar's Citadel (Reading) | `reading` | Partial (68ch measure, body font, A−/A+ and audio speed) | Done (load/empty/error/result) | Partial | Partial (9) | **Partial** |
| Listen/read | Discover Realm | `discover` | Not started | Done (load/empty/error) | Not started (6 legacy icons) | Partial (feed 0; booster 5; admin 2) | **Not started** |
| Listen/read | Stories | `story` | Not started | Partial (error/result) | Not started | Not started (7) | **Not started** |

Summary: **2 done · 3 partial · 8 not started** of 13 modules.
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

- Speak: Conversation Village, Simulator, World Stage (mic states + emoji/icon
  cleanup + one-task wrappers).
- Build: Vocabulary, Weak Words, Lessons (and Grammar's remaining emoji/icons).
- Listen/read: Listening, Discover, Stories (and Reading's remaining emoji).
