# LINGROW UI PROMPT (saved working copy)

Full rules from the owner, saved on 2026-12-23. Where the original repeats
per-screen boilerplate, it is condensed here; nothing is dropped from the rules.

## 1. How to work
- Follow docs/MASTER_PLAN.md; if this file conflicts, show the conflict and ask.
- Record progress in docs/PROGRESS.md after every task.
- Branch `ui-redesign/dragon-map-shell`; never merge to main.
- One task at a time, then stop and wait for approval.
- Read a file fully before editing. List a screen's existing features before redesigning.
- Commit by file name; never `git add -A`. No secrets, temp files or dumps.
- No placeholder code, TODOs or invented data/scores.
- No API, auth, access, scoring or DB changes without approval. Never delete user data.
- Report only what was actually run or seen. If blocked, say exactly what blocks you.

## 2. First task: clean the baseline
Show git status + the diff; run the full suite (expected 52 files / 499 tests);
commit the Everyday conversations + Simulator work by name; correct
MODULE_STATUS.md (2 done, 4 partial, 7 not started); confirm a clean tree; stop.

## 3. Design principles
Clean (one purpose, one primary button), professional for placement prep,
interactive (feedback < 100 ms), calm unless a real achievement, plain names
first, next step on result screens, reveal detail on request, content first on
phones, consistent actions, honest (hide widgets without data), fantasy only in
the path/Ignis/rewards. Duolingo principles only - copy nothing.

## 4. Color
Light: primary #5B45E0, edge #3F2DB0, success #15803D, error #D62F4B, info
#0E7490, reward #FFB020 (dark text; streaks/XP/badges only), bg #F7F7FC,
surface #FFFFFF, text #1B1B3A. Keep approved dark values. Buttons keep
--btn-bg/--btn-edge in dark. Tokenize --border, --muted, --focus, --overlay and
soft status backgrounds. ~80% neutrals / 15% primary / 5% status+reward.
No gradient text, neon glow or rainbow region colors. Never color alone.
Replace hard-coded hex with tokens in every migrated file.

## 5. Type, space, shape
Fraunces for page titles only; Nunito Sans elsewhere. 14/16/18/22/28/36px, body
16px at 1.6. Labels/buttons 700, body 400. Tabular numbers. Sentence case.
68ch reading measure. Spacing 4/8/12/16/24/32/48. Radius 8 chips, 12 inputs,
16 buttons/cards, 24 sheets. 1px borders; soft shadows on raised items only.
Widths 1120 hubs / 720 practice. Lucide 20/24px at 1.75 stroke. No emojis.

## 6. Components
- **Buttons**: primary, success, reward, secondary, ghost, danger; >= 48px,
  4px bottom edge (ghost none), press -3px, loading keeps width and blocks
  double taps, disabled buttons explain why nearby.
- **Cards/rows**: a card is one unit; clickable cards have one target, 2px hover
  lift, focus and press states; rows for long lists.
- **Inputs**: visible label, 16px text, 48px high, inline error via
  aria-describedby, keep text after failure.
- **Choice options**: large rows, number keys 1-4 on desktop, selected/correct/
  wrong/locked each with icon + label.
- **Navigation**: desktop top bar; phone bottom bar (Map, Practise, Speak,
  Together, Me); active item has icon, label and indicator; practice screens
  hide the bottom bar and show Back + progress.
- **Overlays**: bottom sheet on phones, dialog on desktop; trap focus, Escape
  closes, focus returns.
- **Feedback**: toasts for brief confirmations only; feedback panel = result,
  explanation, Continue.
- **States**: loading skeleton after 300ms; slow state after 10s with Cancel or
  Retry; empty = Ignis + one sentence + one action; error = what happened, how
  to fix, Retry; offline keeps work and says it is not sent.
- Reuse components.css, practice-ui.js, turn-ui.js, mic-ui.js, ignis.js,
  loader.js. Extend; never create second versions.

## 7. Interaction and motion
Tap 120ms, panels 240ms, page/region 450ms, rewards <= 900ms; cubic-bezier(.22,1,.36,1);
transform/opacity only; path current step bounces, completed fills once; choice
settles with a small scale; correct = green panel + Ignis cheers + XP counts up;
wrong = one shake then a kind correction; completion confetti + flame, skippable;
progress bars move from old to new; mic waveform follows real volume; lists do not
replay entrance animations; prefers-reduced-motion keeps meaning; stop animations
when hidden; no sound by default.

## 8. Practice flow
Intro (goal, length, Start) -> activity (one task, progress, Exit) -> feedback
(immediate, specific, short) -> result (real score, one strength, one improvement,
next step). Exit confirms only when work is lost. Submit disabled until there is
an answer, with a hint why. Enter submits (Ctrl+Enter in long text). Release mic
and abort requests on leaving. Mic states: idle, denied, unsupported, recording,
processing, result, retry. Offer typing where the feature supports it.

## 9. Screens (34)
Each screen: list current features first, keep all of them, apply sections 3-8.
Every screen also needs loading/error/success states, phone 360px single column,
desktop at page width, and "no emojis, legacy icons, inline styles or raw hex
colors added".

1. **Map** - Continue, daily goal, upcoming exams, five regions; search any
   module; remembered Path/List toggle; locked step opens an unlock sheet;
   current step scrolled into view; hide the exam banner with no exams;
   #dashboard still redirects here.
2. **Kingdoms** - region title, progress, ordered modules; tap to open;
   completed check; locked visible; no modules -> link back to map; unlock
   rules unchanged.
3. **Adventures** - active quest first; short step timeline; resume to next
   step; completed collapse; no quests -> suggest daily practice; real rewards.
4. **World Stage** - topic, prepare timer, stage, report; countdown before
   recording; clear time remaining; Stop asks once; report opens category by
   category; mic denied explains how to allow; timing/report logic unchanged.
5. **Discover** - one item per phone view / list beside player on desktop;
   swipe or buttons; captions when available; pause off screen; labelled
   actions; no videos -> retry and back; never autoplay sound.
6. **Tutor** - conversation with a fixed composer; suggested questions; stop or
   retry a reply; copy an answer; scroll to latest only when at bottom; AI
   offline keeps the message and retries; render AI text safely.
7. **Weak words** - due today first then all; one word per review; hear/say/
   type; next review date; filter by state; nothing due -> brief celebration;
   spaced repetition unchanged.
8. **Idioms** - today set, search, library; flip for meaning; example below;
   save and review; filter categories; no match -> clear search; keep Grove
   features.
9. **Grammar** - searchable topics, lesson, test, result; levels filter; Check
   locks the answer; explanation after checking; dots show progress; expired
   attempt -> start again and say why; server grading unchanged.
10. **Vocabulary** - today words, categories, quiz; card with sound and
    example; mark viewed; quiz unlocks after viewing; result lists missed
    words; nothing new -> offer review; unlock logic unchanged.
11. **Read aloud** - passage, mic, result; choose passage; word highlights;
    tap a word to hear it; retry the same passage; unsupported browser explains
    options; label the score reading accuracy.
12. **Listening** - player then questions; replay and speed; 10s skip back; one
    question at a time; transcript only when rules allow; audio fails -> retry
    without losing answers; scoring unchanged.
13. **Reading** - reading column then questions; A-/A+; scroll progress; return
    to the passage from a question; no texts -> back to region; 68ch measure.
14. **Situational** - situation card, one turn per screen; choose situation;
    speak or type; feedback per turn; summary; AI fails -> keep answer and
    retry; reuse turn-ui.js.
15. **Story** - prompt, composer, feedback; load prompts in small batches;
    draft survives the session; word count; record if supported; no prompts ->
    retry; report payload size before API changes.
16. **Simulator** - hub, setup, turns, report; keep history/replay; hints on
    request; visible timer; expandable report sections; AI fails -> restore the
    answer; already redesigned: align only.
17. **Peer practice** - lobby, waiting, live, ended; cancel while waiting; turn
    and timer where data exists; obvious mute; GD and 1-on-1 tabs; lost
    connection -> reconnecting state; test with two users.
18. **Debate** - motion, side, turns, verdict; prepare timer; character/time
    counter; collapse old arguments; verdict by criteria; AI fails -> keep the
    argument; scoring unchanged.
19. **Progress** - summary, skills, badges, history; tap a skill for detail;
    time range only if data supports it; charts have text equivalents; new user
    explains how data appears; no invented trends.
20. **Lessons** - ordered list, reader, completion; resume; section progress;
    next lesson; no lessons -> back to Build; completion rules unchanged.
21. **Exams** - list, instructions, one question, review, submit; navigator;
    mark for review; autosave status; time remaining; confirm submit; offline
    warns and keeps answers; no mascot/confetti/scoring change.
22. **Profile** - identity, preferences, security; inline edit; save result;
    theme/sound/sign out; failed save keeps edits; validation unchanged.
23. **Onboarding** - one question per screen; back and progress; skip only
    where allowed; placement explained; resume after refresh if supported;
    levels logic unchanged.
24. **Interest onboarding** - chips; count selected; minimum stated; edit later
    from Me; list fails -> retry or skip if allowed; same saved fields.
25. **Teacher dashboard** - summary, filters, student table; sort/search; open
    detail; rows stack on phones; no students -> how to add; own classes only.
26. **Teacher exams** - list, editor, results; step-by-step editor; preview
    before publish; confirm release; no exams -> create the first; release
    modes unchanged.
27. **Teacher GD** - sessions, live view, review; clear status; confirm ending;
    feedback form; no sessions -> create one; permissions unchanged.
28. **Admin users** - search, filters, table; pagination if the API supports
    it; confirm role changes; show the result; no match -> clear filters; no new
    powers.
29. **Admin content** - type tabs, list, editor; preview; unsaved warning;
    confirm delete; empty type -> add item; delete behaviour unchanged.
30. **Admin health** - status list with last-checked time; refresh; expand
    error detail; status has icon + text; check fails -> unknown, not healthy;
    never show secrets.
31. **Login** - centred form; show password; caps-lock warning; loading button;
    focus the first error; wrong details -> one generic message; auth unchanged.
32. **Shell** - top strip and navigation; streak/XP open detail; back keeps
    scroll; instant theme switch; session expired -> sign in and return; role
    menus unchanged.
33. **AI tutor drawer** - side drawer or bottom sheet; keeps the conversation;
    knows the current screen if supported; close returns focus; AI offline ->
    retry; hidden during exams if rules say so.
34. **Level lock and toasts** - sheet for locks, toast region; exact unlock
    step with a link; toasts dismissible, max three; unknown rule -> say locked,
    never guess; access rules unchanged.

## 10. Accessibility
Full keyboard use with visible focus; heading order and landmarks; text
contrast 4.5:1 (large text and controls 3:1); tap targets >= 44px; names on
icon buttons; polite announcements for loading/results/errors; focus moves to
the new page title; 200% zoom keeps content; captions/transcripts where allowed.

## 11. Responsive and performance
360/390/768/1024/1440 no horizontal scroll; 100dvh + safe areas; keyboard must
not hide the composer; tables stack; smooth on low-end Android; lazy-load heavy
view scripts after proposing how (no build step); lazy images/video; never block
the first screen on slow calls; each dashboard widget loads/fails alone.
Report before changing backend: story prompts 2.5 MB, daily challenge up to
80 s, weak words 12 s, unpaginated grammar list.

## 12. Legacy cleanup
Baseline: 2,289 inline styles, 476 emojis, 118 Bootstrap Icons, 809 hex colors.
Report the four counts before/after per migrated screen. Move styles to classes
(runtime values may use CSS custom properties). No !important. Split
views-student.js one screen at a time, tests after each split. Remove an icon or
font library only when no usage remains.

## 13. Phases (one per approval)
1. **Design system** - tokens and components only; build
   docs/ui-redesign/style-preview.html with every component and state in both
   themes; do not restyle app screens; stop for approval.
2. **Shell and map** - Shell, Map, Kingdoms, Login.
3. **Speak** - World Stage, then align Read aloud, Simulator, Situational.
4. **Build** - Grammar, Vocabulary, Weak words, Lessons, Idioms.
5. **Listen and read** - Listening, Reading, Story, Discover.
6. **Together and Prove** - Peer practice, Debate, Exams, Adventures.
7. **Me and first use** - Progress, Profile, Tutor, drawer, onboarding, locks, toasts.
8. **Teacher and admin** - the six staff screens.
9. **Quality pass** - accessibility, responsive, performance, leftover legacy.
Inside a phase: commit one screen at a time; stop safely between screens.

## 14. Checks and report
Full suite after each screen (never skip or weaken a test); both themes at the
listed widths; no console errors. Report commits, test numbers, feature
checklist, contrast figures, legacy counts, failures, and everything not
verified (real mic, real phone, screen reader). Give screenshots or exact steps.
Then stop.

## 15. Exact wording
Buttons: "Start", "Continue", "Check answer" (quizzes), "Send"
(conversations), "Next", "See result", "Try again", "Exit practice", and the
named dangerous action ("Delete item", never "OK").
Messages: "Loading your lessons", "Draco is thinking", "This is taking longer
than usual", "You are offline. Your answer has not been sent", "We could not
send your answer. It is still here", "Microphone access is off. Allow it in
your browser settings", "Speech input does not work in this browser. Try
another browser or type", "We could not hear you. Move closer and record
again", "Please sign in again", "Finish <required step> to unlock this",
"Nothing to review today", "Correct", "Not quite. The answer is <answer>".

## 16. Component state checklist (show all on the preview, both themes)
- Primary / secondary / danger buttons: default, hover, focus, pressed,
  loading, disabled.
- Text field: empty, filled, focus, error, disabled.
- Text area: empty, filled, focus, error, near-limit.
- Choice row: default, hover, focus, selected, correct, wrong, locked.
- Path step: locked, available, current, completed.
- Navigation item: default, hover, focus, active.
- Card: default, hover, focus, pressed, locked.
- Progress bar: empty, partial, complete.
- Feedback panel: correct, wrong, neutral.
- Mic button: idle, denied, unsupported, recording, processing, result, retry.
- Toast: success, error, information.
- Sheet/dialog: opening, open, closing.
- Skeleton: loading, slow, failed.
- Ignis: idle, listening, thinking, cheering, encouraging, empty.

## 17. Manual checks (owner will do)
Phone: map Continue; rotate during a quiz; keyboard in a conversation; deny then
allow the mic; leave while recording and check the mic indicator; airplane mode
before sending; dark mode on every main screen.
Laptop: one quiz with the keyboard only; 200% zoom on map and exam; two tabs on
the same grammar question; reduced motion through a lesson. Provide URL, test
role and exact steps, never passwords.

## 18. Definition of done
Task works start to result; earlier features still work; states reachable or
listed untested; full suite passes; widths and themes checked; contrast
reported; no new legacy debt; PROGRESS.md and MODULE_STATUS.md match reality;
commits by name and a clean tree; the owner has been told what to check by hand
and the work has stopped.
