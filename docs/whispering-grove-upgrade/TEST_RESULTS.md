# TEST RESULTS — Whispering Grove

## 1. Final full-suite run

```
Test Files  51 passed (51)
     Tests  486 passed (486)
  Duration  226.88s
```

Command: `npm test` (Vitest + Supertest + in-memory/local MongoDB) in `backend/`.

After the final Stage 2 scheduling guard was added, the Grove suites were re-run:

```
Test Files  3 passed (3)
     Tests  46 passed (46)
```

No existing test was deleted, skipped or weakened. Original idioms tests (7) still pass unchanged.

## 2. New regression coverage (39 tests)

| Requirement | Where |
|---|---|
| SRS transitions, intervals, caps, failures, determinism | `tests/idiomSrs.test.js` (15) |
| Conversation success, server-side overall score | `tests/idiomConversation.test.js` |
| Conversation invalid AI output / out-of-range scores | same |
| Conversation timeout (slow promise + model abort) | same |
| Conversation empty reply (AI never called) | same |
| Conversation auth + Intermediate-tier restriction | same |
| `parseEvaluation` / `computeOverall` / `containsExpression` units | same |
| Summary listing shape | `tests/idioms.test.js` (appended describe) |
| Detail endpoint does not leak grading keys | same |
| Stage 2 grading + XP idempotency + no SRS double-advance | same |
| Stage 2 invalid option | same |
| Stage 3 empty submission rejected, empty fill never correct | same |
| Master recall challenge grading + rescheduling | same |
| Legacy progress document compatibility | same |
| Beginner-tier module access (403) | same |

## 3. Live verification (running server)

- Stage 2: first correct answer `xp=10, state=learning`; repeat `xp=0` (idempotent).
- Master review: correct → `state=strong, interval=7d, nextReviewDate` set.
- Grove Conversations with the live local model: `overall=62/65`, validated criteria, feedback and better example returned in ~3 s; a slow call produced a clean retryable `504 CONVERSATION_TIMEOUT` (no score).
- Content seed: `Adding 8 new ... Grove now has 24 expressions` (existing entries untouched).

## 4. Known pre-existing issue

`tests/discover.test.js > Duplicate (sourceType, externalId) video creation is rejected with 409` failed once in an intermediate run, passed in isolation and passed in the final full run. It is a flake in the Discover module, unrelated to Whispering Grove.

## 5. Browser verification

See `UI_REDESIGN.md` §5–6 and `FINAL_REPORT.md` §8. No console errors, no horizontal overflow at 360×800, 390×844, 768×1024, 1440×900, 1920×1080.
