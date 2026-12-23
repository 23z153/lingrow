# PROGRESS

Living checklist for the redesign programme. Update it as tasks complete.
Legend: `[ ]` todo · `[~]` in progress · `[x]` done (all acceptance checks passed)

## Phase 0 — Audit
- [x] `git status` and confirm the last commit
- [x] List the files in the last commit; flag secrets/temp files
- [x] Run the full test suite and record the numbers (52 files / 499 tests / 499 passed / 0 failed)
- [x] List every screen (students, teachers, admins)
- [x] List every module with done/partial/not started
- [x] List shared components
- [x] Count hard-coded colors, inline styles, emojis, old icons
- [x] List slow queries, blocking calls, large assets
- [x] Check which section-9 features already exist
- [ ] Report findings and risks (in progress)
- [ ] Approval received

## Phase 1 — Design system
- [x] Tokens (light + dark) from the approved palette
- [x] Typography and spacing scale
- [x] Component library (buttons, cards, progress, feedback, forms, nav, overlays, loaders, MicUI)
- [x] Preview page in both themes
- [x] Contrast measured for every pair
- [ ] Approval received

Notes: preview verified at 360/768/1440 in light and dark (no horizontal
scroll, no console errors). Lowest text contrast on the design-system pairs:
4.56:1 light, 4.81:1 dark.

## Phase 2 — Shell, Map, Kingdoms, Login
- [x] Shell: top strip, five destinations, active indicator, safe areas, scroll restore, title focus, session expiry, staff menus
- [x] Map: Continue, daily goal, exams, five regions, search, Path/List memory, lock sheet, per-widget loading/error
- [x] Kingdoms: region title, real progress, ordered modules, plain name first, state, locks visible
- [x] Login: centered form, labels, autocomplete, show password, caps lock, inline errors
- [x] Home dashboard: midnight hero, today's goal ring, progress stats, week chart, mastered words, recommendations, recent activity
- [ ] Approval received

Notes: no horizontal scroll at 360/390/768/1024/1440 in light and dark.
Lowest text contrast: map 4.57 light / 5.39 dark, kingdoms 5.23 / 4.98,
login 5.78 / 5.47, home 5.78 / 4.98. Phone order: hero, goal ring, progress,
quest, recommendations, recent activity, then the path.

## Phase 3 — Existing modules
### Speak
- [x] Read aloud
- [x] Everyday conversations
- [x] Simulator (tokens + regression check)
- [x] World Stage
### Build
- [x] Grammar (locked instant feedback, remove leftover icons/emojis)
- [ ] Vocabulary
- [ ] Whispering Grove (tokens)
- [ ] Weak Words
- [ ] Lessons
### Listen and read
- [ ] Listening
- [ ] Reading
- [ ] Discover
- [ ] Stories
### Together and Prove
- [ ] List modules, get approval
- [ ] Group discussion / peer practice
- [ ] Exams (colors and type only, no mascot)
### Teacher and admin
- [ ] Tables, filters, search, pagination
- [ ] Students needing help from real results
- [ ] Confirm destructive actions

## Phase 4 — New modules (each: proposal → approval → build)
- [ ] Placement test
- [ ] Smart revision
- [ ] Resume-based mock interview
- [ ] Presentation practice
- [ ] Professional writing
- [ ] Sound lab
- [ ] Placement readiness report
- [ ] Motivation features

## Phase 5 — Speech recognition
- [ ] faster-whisper service (private)
- [ ] Express upload checks
- [ ] Config-driven model/device/compute
- [ ] No expected-sentence prompt; word timestamps
- [ ] Silence handling; audio deletion
- [ ] "Reading accuracy" labelling
- [ ] Benchmark base/small/medium/large-v3-turbo
- [ ] Indian-accent test set; WER/time/memory report

## Phase 6 — Speed and scale
- [ ] Confirm real peak with the owner
- [ ] Job queue + limits/timeouts/retries
- [ ] Streaming AI, GPU workers by config
- [ ] Indexes + pagination
- [ ] Per-user rate limits, health checks, logs
- [ ] k6 load tests 25/50/100/200/300
- [ ] p95 targets verified; first bottleneck reported

## Ongoing (every module)
- [ ] Features kept · tests pass · new tests · no console errors
- [ ] Four widths, both themes, contrast re-measured
- [ ] Keyboard + reduced motion
- [ ] Forced AI failure → retry keeps the answer
- [ ] Leaving releases mic and cancels requests
- [ ] No new emojis/inline styles
- [ ] MODULE_STATUS.md matches this file
