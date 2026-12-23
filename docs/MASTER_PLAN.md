# LinGrow AI — MASTER PLAN

Working agreement for the redesign programme. One phase at a time, in order, stopping for approval at the end of each phase.

## 0. How to work
- Act as a senior full-stack engineer and product designer on LinGrow AI.
- Read this whole document before changing anything.
- `docs/PROGRESS.md` tracks every phase and task as a checklist.
- Work on one phase at a time, in order. Stop at the end of each phase and wait for approval.
- "Continue" means: read PROGRESS.md and start the next unfinished task.
- Inside a phase, commit after each module or logical unit.
- Never mark a task done unless all its acceptance checks pass.
- If blocked, say exactly what blocks you and what you need.
- If an instruction conflicts with the code, say so before choosing.
- Do not guess how a feature works: read the code first.
- Report facts only. Say what was not tested.

## 1. Project context
- LinGrow AI (Dragon Academy Edition) teaches English communication, pronunciation and speaking.
- Users: college students in India; teachers and admins.
- Fantasy Dragon Academy theme; mascot Ignis.
- Backend: Node, Express, MongoDB + Mongoose.
- AI: local Ollama model, DeepSeek where needed.
- Speech: browser recognition + Whisper fallback.
- Branch: `ui-redesign/dragon-map-shell`.
- Last reported test run: 52 files / 499 tests passing (re-verified in Phase 0).
- Confirm each point in the code before relying on it.

## 2. Rules that always apply

### 2.1 Safety of code and data
- No merging to main. No force push. No history rewrite.
- Never delete or modify live data.
- Never run tests/scripts against the live database.
- Ask before migrations; provide backup and rollback.
- Never commit `.env` files, keys, tokens, recordings or personal screenshots.
- Never `git add -A` without reading `git status`. Stage files by name.

### 2.2 Behaviour that must not change
- All existing features keep working.
- Authentication and module access checks stay.
- The 50% unlock rule stays.
- XP logic stays unless a phase says otherwise and it is approved.
- Locked grammar answers: the first checked answer counts.
- Exam logic and snapshots are not touched.
- Any new or changed API is proposed first, then waits.

### 2.3 Code quality
- Reuse shared components; never copy them into modules.
- No new inline styles, no `!important`.
- No new libraries without asking (size + licence).
- Free-to-run software only.
- Small functions, clear names.
- Remove dead code only after proving nothing uses it.
- Escape all user and AI text before display.
- Validate every input on the server.

## 3. Phase 0: audit
- `git status`; confirm the last commit succeeded.
- List the files in the last commit; flag secrets or temporary files.
- Run the full test suite; record the numbers.
- List every screen for students, teachers, admins.
- List every module as done / partial / not started.
- List shared components (`components.css`, `ignis.js`, related files).
- List hard-coded colors, inline styles, emojis, old Bootstrap Icons.
- List slow queries, blocking calls, large assets.
- Check which section 9 features already exist.
- Change no application code.
- Report findings and risks, then stop.

## 4. Phase 1: design system
See the full brief in the conversation; summary:
- Energetic, clear, grown-up; not a children's app; game-learning principles without copying.
- Light and dark token sets (see the conversation for exact values).
- White text on primary/success/error fills; dark `#101828` text on accent/reward; never color alone.
- Existing fonts; body ≥16px; ~68ch reading measure; 4/8/12/16/24/32/48 spacing; 16px radius; two shadow levels.
- Component inventory: buttons (all variants, ≥48px, 4px bottom edge), cards, progress (bar/ring/dots/XP), feedback, forms, navigation, dialog/toast/tooltip/tabs/chips/badge/avatar, skeleton/dots/empty, MicUI.
- Acceptance: one preview page with every token and component in both themes, contrast measured, approval before applying.

## 5. Animation and interaction
- Screen enter: fade + slide up 12px, 250ms.
- Cards stagger 60ms, finish <600ms.
- Press: down 3px, 100ms. Hover lift 2px, pointer devices only.
- Progress bars scaleX 500ms. Goal ring draws once (stroke-dashoffset is the one allowed exception). XP counts up once <1s.
- Map: current step pulses; finished step pops once.
- Correct: green panel slides up + Ignis cheers. Wrong: short shake, then the right answer kindly.
- Lesson complete: confetti + streak flame, skippable. Badge unlock: one short reveal, skippable.
- AI thinking: Ignis thinking + visible status.
- Mic waveform follows real volume.
- Never block clicks/typing while animating. Transform/opacity only (ring exception).
- Respect `prefers-reduced-motion`. Pause loops when the page is hidden.
- No mascot or effects on exam screens. Sounds optional, off by default.

## 6. Ignis and artwork
- Original inline SVG, one consistent style; states idle/listening/thinking/cheering/encouraging/empty, distinguishable at 64px.
- One small illustration per module. Decorative art hidden from screen readers. Small SVGs, reused shapes.
- If the art looks weak, say so and suggest a design student.

## 7. Phase 2: shell, Home and map
- Navigation: Home, Learn, Speak, Progress, Profile; bottom bar on phones, side menu on desktop; current location clear; every existing screen reachable.
- Home: hero with Ignis + Continue, goal ring, streak, XP/level, today's quest, module cards with art/progress, recent result + next step, friendly empty state. Real data only.
- Academy map: winding path, region art, states locked/available/current/completed, locked steps explain how to unlock, accessible list view, scroll position kept.
- Acceptance: Home first, approval; then shell and map.

## 8. Phase 3: existing modules
For every module: goal + expected time; one task per screen; instant feedback where rules allow; result with one strength + one improvement; clear next step; keep answers on failure; block double submits; cancel requests and release the mic on leaving; loading/empty/error/success states.

- Speak: read aloud (passage, sample, record, replay, reading accuracy), everyday conversations, simulator (already redesigned: apply tokens, check regressions), world stage.
- Build: grammar (keep locked instant feedback; remove leftover emojis/old icons), vocabulary, whispering grove (match tokens), weak words, lessons.
- Listen/read: listening, reading (keep text size/audio speed), discover, stories.
- Together/Prove: list modules first; GD/peer need turns, mute, leave, reconnection; exams get colors/type only, no mascot; stop before editing and get approval.
- Teacher/admin: calm, data-focused, tables/filters/search/pagination, students needing help from real results, confirm destructive actions.

## 9. Phase 4: new modules
Check whether each exists first; propose screens, data model, API, scoring, hardware cost; wait for approval; build one at a time.

1. Placement test (short test across skills, suggested path, retake after a period).
2. Smart revision (past mistakes/weak words at spaced intervals; daily set).
3. Resume-based mock interview (upload/type resume; questions about it; feedback; consent, validation, deletion; resume text is untrusted model input).
4. Presentation practice (timed talk; pace/pauses/structure; never claim filler counts the recognizer drops).
5. Professional writing (emails, leave requests, cover letters; highlight + explain; revise/compare).
6. Sound lab (difficult sounds, word pairs; clear speech not accent; score only with a real phoneme model).
7. Placement readiness report (skill radar, strengths, gaps, next steps; explain calculations; never predict a job).
8. Motivation features (badges/milestones, Ignis grows, opt-in class challenges/leaderboard, first vs latest recording only with consent).

## 10. Phase 5: speech recognition
- faster-whisper in a private local Python service.
- Browser MediaRecorder (WebM + MP4). Express checks login, type, size, length before forwarding.
- No browser speech recognition by default.
- Model/device/compute type from config; language en; task transcribe; VAD filter on; `condition_on_previous_text=false`; `word_timestamps=true`.
- Never send the expected sentence as a prompt.
- Return transcript, words, timestamps, probabilities, duration.
- Silence/unclear audio: ask to record again, no low score.
- Delete audio after processing unless the student agreed to keep it.
- Label read-aloud results as reading accuracy, not pronunciation.
- Ignore case/punctuation; accept British and American spellings.
- Benchmark base.en, small.en, medium.en, large-v3-turbo; test with consented Indian-accented English; report WER, time per clip, memory.

## 11. Phase 6: speed and scale
- Up to 1,000 accounts; design for 300 concurrent (confirm the real peak).
- Job queue for speech/AI; concurrency limits, timeouts, retries, per-user limits; show waiting state; stream AI replies; GPU workers by config; retry failed jobs elsewhere; keep queue/DB/AI private and authenticated.
- Several Node processes with shared state where needed; missing indexes; pagination; per-user rate limits; health checks; queue/wait/error logs.
- k6 load tests at 25/50/100/200/300 users with real AI; p95 targets: pages <1s, speech <10s, AI <20s; errors <1%; report the first bottleneck. Test servers only.

## 12. Security and privacy
- Authorization (incl. record ownership) on every route.
- Validate uploads by content, not name.
- Prevent injection and unsafe queries.
- Never log passwords, tokens or full transcripts.
- Tell students what is recorded and why; disclose vendor text sharing (DeepSeek etc.); allow deleting recordings.
- Run a dependency audit; report serious findings.

## 13. Accessibility and devices
- Text contrast ≥4.5:1; large text and control edges ≥3:1.
- Keyboard access + visible focus. Labels for every input/icon button.
- Announce results/errors to screen readers. Touch targets ≥48px.
- No horizontal scroll at 360/390/768/1440. Safe areas respected. Smooth on low-end Android.
- Lazy-load module code and art if the setup allows.

## 14. Checks after every module
- Every feature listed before editing still works.
- Full test suite passes; new behaviour has tests.
- No console errors. Both themes at all four widths.
- Contrast measured again (not copied).
- Keyboard and reduced motion checked.
- Forced AI failure shows retry and keeps the answer.
- Leaving releases the mic and cancels requests.
- No new emojis or inline styles.
- PROGRESS.md and MODULE_STATUS.md agree.

## 15. Report format
- Commits and contents.
- Test files, tests, passes, failures.
- Feature checklist per module.
- Contrast figures and screenshots.
- What failed.
- What could not be verified.
- What to check on a real phone.
- The next task.
