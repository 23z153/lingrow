# Auto-Approval Implementation

## Backup
`C:\Users\HP\AppData\Local\Temp\opencode\backups\lingrow-ai-auto-approval-20261217-230943` — 631 files, Manifest SHA256 `7EC1D2C2F31893A31E5270ADCFD1FF9C58AA5F9F5838024B391B7622A00804F7`. Branch `security/phase9-staging-operational-readiness` @ `712d768`. `.env` untouched; 13+ eligible reels and all moderation/quarantine records preserved (none deleted).

## Design: one-time trust, per-video verification forever
Channel registration (admin-only) sets `isTrusted=true` with automation **off** by default. An administrator then explicitly enables `autoApproveEnabled` / `autoPublishEnabled` (UI confirmation dialog + guarded PATCH + audit). Only then may future uploads from that channel auto-approve/publish — and only when **every** existing check passes (registered+active channel, verified metadata, public, duration ≤180s & ≥preferred bounds, embed explicitly confirmed, valid playback ref, safety/quality, trusted learning-video policy, no duplicate, classification confidence, exactly one allocation category).

## Key code (`backend/src/services/discover/ingestionPipeline.js`)
- `applyAutomationGates({recommendedStatus, channel, globalAutoPublish})` — single policy point used by trusted-uploads discovery, RSS polling, topic discovery (via channel map), and verification sweep:
  - validation ≠ APPROVED → unchanged honest outcome (NEEDS_REVIEW/QUARANTINED/REJECTED/UNAVAILABLE).
  - channel manual mode → NEEDS_REVIEW/QUARANTINED (`manual_approval_required`).
  - auto-approve only → APPROVED/ELIGIBLE (held; feed guards exclude ELIGIBLE).
  - auto-approve + auto-publish → APPROVED/PUBLISHED.
  - no channel (unregistered search result) → legacy global behavior.
- `stampAutomationApproval` — `approvedAt`, `autoApprovedAt`, `autoApprovalReason=trusted_channel:<id>;decision`.
- `bumpChannelCounters` — per-channel totalAutoApproved/totalPublished/totalReview/totalRejected.
- `auditAutomationDecision` — system-actor `AUTO_APPROVED` audit (plus existing AUTO_PUBLISHED/VIDEO_QUARANTINED).
- Classification honesty preserved: published YouTube items remain `VERIFIED_SHORT_FORM_LEARNING_VIDEO`; `VERIFIED_YOUTUBE_SHORT` is never claimed without vertical+trusted evidence.
- Feed guards: recommendation query excludes `pipelineStatus:ELIGIBLE`; `isVideoEligibleForStudentFeed` likewise. Manual admin Approve now sets `pipelineStatus=PUBLISHED`.

## Discovery/scheduler use
Existing scheduler only (no second scheduler): topic discovery (4h), availability (12h), RSS channel polling + trusted uploads discovery on `pollIntervalMs` (30m), distributed DB locks + in-process flags prevent concurrent duplicates; dedupe by (sourceType, externalId) candidate/video makes re-runs idempotent (live run: 50 duplicates skipped, 0 double-created). Provider calls use bounded `withBackoff` (existing) and quota-capped batching (videos.list ≤50/call).

## Live counts after this change
- BBC Learning English: auto-approve ON, auto-publish ON (recorded policy, §CHANNEL_POLICY_REPORT). Counters backfilled: auto-approved/published 12.
- freeCodeCamp.org: trusted, automation OFF (manual), review 25.
- Student feed: 14 eligible (2 INTEREST incl. fixtures, 12 ENGLISH BBC), all previously playable reels still playable.
- A controlled trusted discovery run post-change: 2 channels polled, 50 duplicates skipped, 0 new uploads pending — automation decisions will stamp `AUTO_APPROVED` (system) on the next genuinely new eligible upload (covered live-path by tests with stubbed provider).

## Tests
New `backend/tests/discoverAutoApproval.test.js` (12 tests). Full suite: **42 files / 394 tests passed**. Two Phase 10B fixtures updated to explicitly opt into automation (assertions unchanged) to match the new mandatory opt-in policy.
