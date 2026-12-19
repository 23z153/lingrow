# Phase 11 — Test & Browser Evidence

## Automated suites
- Baseline (Phase 10D final, same code): **35 suites / 332 tests, 0 failed/skipped**.
- Phase 11 additions: `tests/phase11Integration.test.js` (6 tests: standalone-endpoint auth, expired token, teacher assigned-class scoping incl. comment, admin gates, tutor/notification isolation, interests+booster-XP→main-XP consistency).
- **Final full suite: 36 suites / 338 tests, 0 failed, 0 skipped, 358.42s, exit 0.**
- **Staging harness (45 checks): 45/45** on final tree (one interim run had 4 transient DNS console-error failures on teacher/admin browser scenarios; isolated probe was clean (0 console errors, 0 failed requests) and the rerun passed 45/45 — recorded as environmental, not hidden).
- Static/syntax: `node --check` on all touched JS files; `git diff --check` clean.

## Browser evidence
- 15 role×viewport journeys (1440×900, 1366×768, 768×1024, 390×844, 360×800): login→dashboard all pass, student Discover pill present, 0 page errors, no horizontal overflow.
- Playback (Phase 10C/10D scripts, retained): desktop playing ×2, tablet/mobile API-ready with correct IDs; screenshots in `%TEMP%`.
- Race scenarios (Phase 10D script): immediate nav, rapid switching, rapid next, logout-during-pending, relogin cycles — pass desktop+mobile.

## Evidence classification
Live: RSS fetch, Ollama inference (10D bench), YouTube playback states, local API timings. Mocked: Data-API failure matrix (10C), stub-model classification rows. Unit-only: evidence classification matrix, allocation math via API tests on seeded data. Not tested: live keyed Data API (no key), Docker build (no Docker), microphone speech capture (browser-native), email SMTP delivery (not configured).
