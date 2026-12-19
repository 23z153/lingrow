# Regression Tests

New: `backend/tests/discoverReelUxPerf.test.js` (8 tests)
- Back button → `setView('dashboard')` + CSS present.
- Share action: `navigator.share` + clipboard fallback, wired handler.
- Tap-to-toggle: stage closest + button exclusion + `togglePlay`.
- Prefetch window: metadata preload, poster preload, YT preconnect-once, cleanup; block contains **no** `renderPlayer`/player construction.
- Poster window prune/restore via `dataset.thumb`.
- Abort plumbing: `api.js` signal passthrough, `discover-api` signal param, session `AbortController` + abort-on-destroy + `AbortError` ignore, feed call passes signal.
- Single `renderPlayer` call site preserved.
- Compound feed index `{status,language,pipelineStatus,publishedAt}` registered on Video schema.

Updated (disclosed): `discoverReelUiRegression.test.js` DEF-R5 regex widened to accept the added `signal` option in the `getFeed` call — same intent (cursor pagination), strictly stronger coverage via the new suite.

Runs:
- Focused Reel/UX/infinite/auto-approval: **35 passed**.
- Full backend Vitest (final): **44 files / 408 tests passed**. No tests weakened or deleted.
