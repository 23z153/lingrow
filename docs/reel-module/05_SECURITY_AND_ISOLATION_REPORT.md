# 05 — Security, Validation & Isolation Report

**Method:** live HTTP tests (`stage2-interactions.mjs`, `stage3-security.mjs`, `pending-check.mjs`) against
`http://127.0.0.1:5000` using demo/QA tokens, plus direct MongoDB inspection for isolation and clamp checks.
All Discover routes are mounted under `/api/v1/discover` in `backend/src/routes/discover.js`.

## 1. Authentication & Authorization

| Test | Result |
|---|---|
| Anonymous `GET /feed` | **401** `{"error":"Missing auth token"}` |
| Anonymous `GET /saved` | **401** |
| Anonymous `GET /progress` | **401** |
| Anonymous `GET /videos/abc` | **401** |
| Tampered/invalid JWT | **401** `Missing auth token` |
| Student `GET /admin/analytics` | **403** `Not authorized for this action` |
| Teacher-only / admin-only routes | Guarded with `requireRole('teacher','admin')` / `requireRole('admin')`; verified in route inventory and existing suites |
| Non-onboarded demo students (`student2`, `student.b`, …) on `/feed` and `PUT /interests` | **403** (expected onboarding gate) |

Write endpoints (`PUT /interests`, interactions, save/report, booster quiz/speaking/vocab-save, admin mutations)
are wrapped with `writeLimiter`.

## 2. Input Validation & Injection Resistance

| Payload | HTTP | Response |
|---|---|---|
| Invalid cursor `?cursor=not-a-valid-objectid` | 400 | `Invalid pagination cursor` |
| Invalid video ID `abc` | 400 | `Invalid video ID` |
| Bogus interaction type | 400 | `Invalid interaction type` |
| Missing interaction type | 400 | `Invalid interaction type` |
| Report without reason | 400 | `reason is required` |
| Vocab-save empty word | 400 | `word is required` |
| Moderation `?status=BOGUS` | 400 | `Invalid status filter` |
| NoSQL operator `?status[$ne]=APPROVED` | 400 | `Invalid status filter` |
| Admin create missing `externalId`/`playbackRef`/`title` | 400 | required-fields error |
| Admin create duplicate `externalId` | 409 | `Duplicate video (sourceType + externalId already exists)` |
| Admin create with `status: {$ne:...}` override attempt | rejected/not stored as override (409 duplicate path when reusing ext id; status set server-side to PENDING before validation) |
| Admin create with `durationSeconds: {$gt: 5}` | **400** after DEF-R3 fix (`durationSeconds must be a number`); previously **500** |
| Admin create with unsafe `playbackRef` | 400 | `Unsafe or invalid playbackRef URL` |
| `limit=999` | 200 | clamped to 38 remaining items (max page bound enforced) |
| `limit=0` | 200 | default page size used |

Mongoose schema enums/validation backstop many fields; DEF-R3 closed the numeric-cast 500 on the admin create
route (see report 06).

## 3. SSRF & Unsafe Media References

Admin create `playbackRef` validation (`isSafeMediaRef`) tested with 7 malicious/unsafe references — all **400**:

1. `http://localhost/x`
2. `https://127.0.0.1/x`
3. `http://169.254.169.254/x` (cloud metadata endpoint)
4. `https://user:pass@evil.com/x` (embedded credentials)
5. `javascript:alert(1)`
6. `https://192.168.1.5/x` (private IP)
7. `//evil.com/x` (protocol-relative)

A safe relative reference `/videos/x.mp4` was accepted (201).

Client-side defense-in-depth in `frontend/js/discover/discover-player.js`:
- `html5_video`: only relative `/...` (not `//`) or `https://` refs are rendered; otherwise
  "Blocked unsafe video playback reference."
- `youtube_iframe`: `externalId` must match `/^[A-Za-z0-9_-]{11}$/` or an unavailable message is shown.
- YouTube embed URL is constructed from the validated ID; uses `youtube.com/embed/<id>` and fallback
  `youtube-nocookie.com/embed/<id>` with fixed query parameters (no user-controlled URL injection).
- Feed responses contain only safe playback references (checked in implementation: "all feed items have
  playbackType/html5_video and safe playbackRef" PASS).

## 4. Cross-Student Isolation

Tested with two onboarded QA students (`reelqa1@lingrow.demo`, `reelqa2@lingrow.demo`) and a shared video:

| Check | Result |
|---|---|
| Student 1 likes/saves video | 200; counts increment |
| Student 2 likes/saves same video | 200; own userState `liked:true, saved:true`; counts tracked separately per user |
| Student 1 `GET /videos/:id` after student 2 actions | `userState` remains `{liked:false, saved:false, notInterested:false, completed:false}` |
| Student 2 marks another video `not_interested` | Only student 2's interaction doc has `notInterested:true`; student 1's remains `false` |
| DB `discovervideointeractions` | Separate documents keyed by `(user, video)` — verified by direct Mongo read |
| Saved list / progress endpoints | Scoped by `req.user._id`; UI Progress tab reflects only the signed-in student |

**Result: PASS — no cross-student state leakage observed.**

## 5. Moderation & Eligibility Enforcement (security aspects)

- Admin approve without verified permission + verified short-form evidence → **400**
  `Cannot approve video without verified permission and short-form evidence`.
- 3 distinct reports on an APPROVED video → video status automatically set to `NEEDS_REVIEW` and removed from feed.
- Pending (`autoApprove:false`) and invalid videos (zero/200 s duration, non-vertical, non-English language)
  remain PENDING/NEEDS_REVIEW and never appear in the student feed.
- Admin reports listing (`GET /admin/reports?status=OPEN`): verified returning 6 OPEN reports (later 7 after
  additional QA reports), including the report submitted via the browser UI (`reason: playback_broken`,
  `details` present). An initial 0-item observation was transient/stale and did not reproduce.
- Frontend secret hygiene: existing test `tests/discoverPhase10C.test.js` asserts frontend assets contain no API key
  material; no API keys were added or exposed during QA.

## 6. Data Exposure

- Feed/detail items strip internal-only fields (e.g., validation/evidence/ranking internals); audit verified `0`
  leaked fields across 5/10/15/20/30 allocation batches.
- Video detail returns only client-safe fields plus the caller's own `userState`.

## 7. Residual Risks / Observations

- Admin create route is privileged; remaining non-numeric fields (e.g., `aspectRatio`, `playbackType`) rely on
  Mongoose validation and could also yield 400/500 differently; only `durationSeconds` was observed returning 500
  and fixed. Recommend a shared DTO validator for admin inputs in future hardening.
- Rate-limit thresholds are existing configuration and were not load-tested to exhaustion.
- YouTube IFrame playback depends on third-party `youtube.com` availability and owner embed permissions; error
  states are handled with explicit messages.
