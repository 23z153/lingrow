# Regression Test Report

## New tests — `backend/tests/discoverAutoApproval.test.js` (12 tests)
1. New channel defaults manual (flags off, untrusted).
2. Admin registration → trusted, automation still off.
3. Auto-approve enable requires trust (400); disable cascades auto-publish off + admin audit `auto_approval_disabled`.
4. Student PATCH automation → 403.
5. Auto-approve+auto-publish: eligible 60s embeddable short → APPROVED/PUBLISHED, `VERIFIED_SHORT_FORM_LEARNING_VIDEO`, approvedAt/autoApprovedAt/reason/sourceChannelId stamped, `AUTO_APPROVED`+`AUTO_PUBLISHED` system audits, channel counters=1, visible in student feed.
6. Auto-approve only: APPROVED/ELIGIBLE held → absent from feed + detail 404.
7. Manual mode: valid video → NEEDS_REVIEW/QUARANTINED, totalReview=1.
8. Inactive channel: not polled (provider never called).
9. Never-approve matrix: 900s long-form, 0s missing duration, embeddable=false (UNAVAILABLE), safety-flagged title (REJECTED) — none APPROVED.
10. Duplicate upload idempotent across cycles (1 video record).
11. Provider abort/timeout: recorded in providerErrors + channel lastError, no crash, no video.
12. Concurrent cycles: exactly one skipped, one video created.

## Existing-suite impact (disclosed, no weakening)
- `discoverPhase10B.test.js`: two RSS fixtures now explicitly opt the channel into automation (`isTrusted/autoApproveEnabled/autoPublishEnabled:true`) — same assertions (classification, APPROVED/PUBLISHED, strict-feed visibility). Required by the new mandatory per-channel opt-in policy.
- All other suites unchanged.

## Runs
- Focused new + Phase10B: **19 passed**.
- Full backend Vitest (final): **42 test files passed, 394 tests passed** (132s+140s runs; baseline before this task 41/382, +12 new tests).
- Live verification: admin dashboard screenshot (`screenshots/admin-channel-automation.jpeg`), student feed loading/playing (`screenshots/student-reel-feed.jpeg`, first reel playing, feed totalEligible=14), live trusted discovery run idempotent (50 duplicates, 0 errors), channel history endpoint returns migration + automation audits.

## Remaining limitations
- Live end-to-end auto-approval of a brand-new upload awaits the next genuine BBC upload (latest 25 already ingested); the identical code path is covered by stubbed-provider tests and by the 12 pre-policy BBC publications backfilled as counters.
- `VERIFIED_YOUTUBE_SHORT` remains unattainable without official Shorts evidence (honest LEARNING_VIDEO labeling preserved).
