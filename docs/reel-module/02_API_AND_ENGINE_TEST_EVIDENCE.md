# 02 — API & Recommendation Engine Test Evidence

All tests were driven against the live server `http://127.0.0.1:5000` using Node scripts
(`C:\Users\HP\AppData\Local\Temp\opencode\reede\stage*.mjs`) with real JWT auth and the dev MongoDB.
Test student `student@lingrow.demo` (Advanced, onboarded, interests `python`) was used for allocation;
`reelqa1` / `reelqa2` were used for interaction/security isolation.

## 1. 60:40 Allocation — `GET /api/v1/discover/feed`

Eligible pool: 38 deterministic admin-created fixtures (Interest + English) plus real playback fixtures.

| `limit` | Items returned | INTEREST (60%) | ENGLISH (40%) | Expected | Duplicates | Internal field leaks | `allocation` metadata |
|---|---|---|---|---|---|---|---|
| 5 | 5 | 3 | 2 | 3 / 2 | none | 0 | correct |
| 10 | 10 | 6 | 4 | 6 / 4 | none | 0 | correct |
| 15 | 15 | 9 | 6 | 9 / 6 | none | 0 | correct |
| 20 | 20 | 12 | 8 | 12 / 8 | none | 0 | correct |
| 30 | 30 | 18 | 12 | 18 / 12 | none | 0 | correct |

Example allocation object returned with `limit=5`:
```json
{
  "interestRatio": 0.6,
  "englishRatio": 0.4,
  "interestCount": 3,
  "englishCount": 2,
  "interestQuota": 3,
  "englishQuota": 2,
  "strictVerifiedShortsOnly": true
}
```

**Result: PASS.** Every tested quota matched exact 60:40 with no duplicate video IDs and no internal/backend-only fields in items.

> Note: other demo students in the legacy script (`student2`, `student.b`, …) returned 403 because they are
> not onboarded (expected `requireOnboarded` behavior); the QA students (`reelqa1`, `reelqa2`) were onboarded and used.

## 2. Cursor Pagination & Prefetch

- `limit=5` pages walked with returned `nextCursor` until depletion:
  cumulative totals at 5 / 10 / 15 / 20 / 30 items were all exact 60:40; 38 items total, globally unique IDs.
- `limit=50`: returns remaining items with `incompleteBatch: true`, `depletedCategories: ["INTEREST","ENGLISH"]`.
- `limit=999`: clamped, 38 items (never exceeds max).
- `limit=0`: HTTP 200 (default applied).
- Invalid cursor (`?cursor=not-a-real-cursor`): HTTP 400 `{"error":"Invalid pagination cursor"}`.

**Result: PASS.**

## 3. Eligibility & Validation

Live API checks against admin create/approve flow and feed:

| Case | Observed | Expected |
|---|---|---|
| Admin create with `autoApprove: false` | 201, `status: PENDING`, excluded from student feed | PENDING + excluded |
| Admin create with `autoApprove: true` valid Lingrow short | 201, `status: APPROVED`, appears in feed | APPROVED |
| `durationSeconds: 0` | 201, `NEEDS_REVIEW`, excluded | not APPROVED |
| `durationSeconds: 200` (> short-form bound) | 201, `NEEDS_REVIEW`, excluded | not APPROVED |
| `isVertical: false` | 201, `NEEDS_REVIEW`, excluded | not APPROVED |
| `language: 'fr'` | 201, `NEEDS_REVIEW`, excluded | not APPROVED |
| Admin approve on unverified/ineligible video | 400 `Cannot approve video without verified permission and short-form evidence` | rejected |
| 3 user reports on an APPROVED video | Video transitions to `NEEDS_REVIEW` and disappears from feed | moderation removal |
| All feed items playback safety | Only `html5_video`/`youtube_iframe` with safe `playbackRef` | no unsafe refs |

Regression scripts: `pending-check.mjs`, `stage3-security.mjs`.
**Result: PASS.**

## 4. Student Interactions

Executed via `stage2-interactions.mjs` against a real approved video (`reel-real-mp4-flower`):

| Check | Evidence |
|---|---|
| `GET /videos/:id` | 200; internal fields stripped; `userState` defaults all `false` |
| Like | 200; `liked: true`; `likeCount` +1; persisted on next detail fetch |
| Repeat like (idempotent) | 200; `likeCount` unchanged |
| Unlike | 200; `liked: false`; `likeCount` back to previous |
| Save | 200 `saved:true`, `saveCount` +1 |
| Repeat save (idempotent) | 200; `saveCount` unchanged |
| Unsave | 200 `saved:false`, `saveCount` back to previous |
| Report | 201 `status: OPEN`, `reportId` returned |
| Report without reason | 400 `reason is required` |
| Booster get | 200; 3 vocab items, 2 sentence patterns, 2 quiz questions, speaking prompt |
| Booster quiz correct | 200; +20 XP first time; replay gives `xpAwarded: 0` (`first:false`) |
| Booster quiz wrong answers (separate check) | 200; +10 XP with accuracy 0; replay 0 XP |
| Booster speaking | 200; score 84; +15 XP first time; replay 0 XP |
| Vocab save | 200 `saved:true`, +5 XP first time; replay 0 XP |
| Vocab save empty word | 400 `word is required` |
| `GET /progress` | 200; words/quiz accuracy/speaking/XP/saved count updated |
| `GET /saved` | 200; contains saved video |
| `GET /videos/abc` | 400 `Invalid video ID` |
| `POST /interact` bogus/missing type | 400 `Invalid interaction type` |
| `watchSeconds` clamping | DB verified: interaction stored `630` (= clamp(99999)=600 + 30) and another `640` — bounded/capped as designed |

**Result: PASS.**

## 5. Performance

`GET /api/v1/discover/feed?limit=5` timed over 10 sequential requests against live server:

| min | median | p95 | max |
|---|---|---|---|
| 7 ms | 8 ms | 11 ms | 19 ms |

A separate fresh request returned in 8 ms with 5 items + `nextCursor`.
Browser-side re-render timing (`setView('discover')` → card, booster, player mounted):
**28 ms** each; Discover shell node count 105; network requests: feed 8–11 ms, booster 6–7 ms, interact 7–8 ms.

**Result: PASS.**
