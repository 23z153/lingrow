# Phase 11 — Student Journey Report

Method: API-level integration tests (new `phase11Integration.test.js`), existing per-module suites (full run 338/338), staging harness (45/45), and browser journeys at 5 viewports. Page-render alone was never counted as feature success — each step below required API + persistence evidence.

| Journey step | Verdict | Evidence |
|---|---|---|
| Login (seeded student) | ✅ PASS | Browser login at 5 viewports (~1.7–1.9s to dashboard); API login 200 in 87ms |
| Session persistence + refresh | ✅ PASS | Harness: rotation issues new cookie, old-token reuse 401; frontend silent refresh-retry coded (`api.js`) |
| Logout + invalidation | ✅ PASS | Harness refresh-after-logout 401; Phase 10D race script logout-during-pending → login visible, app inactive |
| Profile / `/auth/me` | ✅ PASS | 200 with token, 401 without/expired (expired-token test) |
| Onboarding | ✅ PASS | onboardingLevels suite (50 tests) + gate suites in full run |
| Interest selection + persistence | ✅ PASS | PUT→GET round-trip test (Phase 11); browser preferences flow in harness |
| Learning goals | ✅ PASS | UserInterest goals persisted; booster XP test uses goals |
| Dashboard + module navigation | ✅ PASS | Browser: dashboard renders all roles/viewports; module suites green |
| AI tutor + memory isolation | ✅ PASS | Tutor history user-isolation test; tutorLiveTask/memory suites; live Ollama classification (10D bench) |
| Vocabulary/Grammar/Listening/Reading/Writing/Situational | ✅ PASS | Dedicated suites in full run (grammar, vocab, weakwords, idioms, listening, story, situational) |
| Pronunciation/speaking | ◐ PARTIAL | ReadAloudAttempt flow + teacher comments tested (P11); Web Speech capture itself is browser-native, not exercised headless |
| Simulator / World Stage / Debate / GD / Peer | ✅ PASS | simulation/worldStage/debatePhase1/Practice/Rebuttal/Rotation/XpBadges/gdRoom suites green |
| Discover feed + 60:40 + playback | ✅ PASS | Phase 10/10B/10C suites; browser: pill + navigation + YT player states (playing/cued) at 3 viewports |
| English Booster + XP | ✅ PASS | Quiz XP awarded once (replay = 0), reflected in **main** `User.xp` (P11 test) — no duplicate/disconnected XP |
| Progress persistence across sessions | ✅ PASS | Progress suites + harness restart-login persistence |
| Notifications | ✅ PASS | User-scoped list (isolation test); daily-word answer duplicate-guarded |
| Return visit / session recovery | ✅ PASS | Harness restart + race-script relogin cycles |

No student-journey P0/P1 defects remain open. Speech-capture (microphone) is the only step not exercisable in headless automation (browser-native API; server-side attempt handling is tested).
