# Audit and Moderation Report

## Audit model
`ContentAuditLog` gained action `AUTO_APPROVED`. Automated decisions write:
- `AUTO_APPROVED` (actorRole=system) — every gate-approved video (published or held), details: decision, pipelineStatus, channelId, autoApprovalReason, source, triggeredBy (admin id if admin clicked run, else null).
- `AUTO_PUBLISHED` / `VIDEO_QUARANTINED` (existing, now system actor for channel cycles) — details include decision + channelId + triggeredBy.
- Cycle summaries: `INGESTION_RUN` / `CHANNEL_POLLED` with automationDecisions counters.
- Channel policy changes: `SOURCE_UPDATED` (admin actor) with `details.op` ∈ channel_trusted/untrusted, auto_approval_enabled/disabled, auto_publication_enabled/disabled, channel_paused/resumed; migration enablements recorded as system entries with reason + migrated:true.

Video records carry `approvedAt`, `autoApprovedAt`, `autoApprovalReason` (`trusted_channel:<id>;decision`), `sourceChannelId`, exactly one `allocationCategory` (INTEREST/ENGLISH via existing classification + channel English flag). No API keys or signed URLs are written to audit details (provider errors sanitized `key=***`).

## History endpoint/UI
`GET /api/v1/discover/admin/channels/:id/history` returns latest 30 audit entries for the channel (targetId or details.channelId); dashboard History button renders them inline (action, actor role, time, op/decision). Live-verified: BBC history shows migration enablements + publish/quarantine events.

## Immediate disable paths (all tested)
- Dashboard toggles (confirm on enable): auto-approve off cascades auto-publish off; audit written.
- Pause channel (`isActive=false`): scheduler skips it entirely.
- Untrust channel: automation force-disabled in same PATCH.
- Manual fallback remains: moderation queue Approve (sets APPROVED+PUBLISHED with admin audit) / Reject for NEEDS_REVIEW items such as manual-mode holds.

## Moderation safety
Uncertain inputs never auto-approve (tested): long-form >180s, duration 0/unknown, embeddable=false/private, safety-flagged titles, duplicates, provider abort/timeout. Student feed visibility verified: held ELIGIBLE items excluded from feed + detail 404; published items appear in the correct pool with 60:40 preserved (existing allocation tests + live feed 14 eligible, page allocation 2I/4E with honest INTEREST depletion).
