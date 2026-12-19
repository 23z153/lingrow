# Regression Test Report

## Added
- `backend/tests/discoverPlaybackMediaRoute.test.js`
  - missing `/videos/*` returns 404 JSON (not SPA HTML)
  - missing `/media/*` returns 404 JSON
  - normal SPA route still returns HTML

## Focused run
- `npx vitest run tests/discoverPlaybackMediaRoute.test.js tests/discoverPhase10.test.js tests/discoverReelUiRegression.test.js`
- **3 test files passed, 24 tests passed**

## Full suite
- `npx vitest run` (backend)
- **40 test files passed, 375 tests passed**
- Duration: 129.62s

## Existing tests
No existing assertions weakened. The prior Phase 10 env-determinism guard remained in place.
