# Phase 10 — Security and Child-Safety Notes

## Access control (verified by tests)

- Trusted-channel management, quarantine inspection, sources, jobs, and moderation are **admin-only** (`requireRole('admin')`); student/teacher attempts return 403 (tested).
- Feed/video/save/report/booster remain student-gated (auth + onboarding + module access); saved/progress data is per-user (`req.user._id` scoping unchanged); teacher progress remains section-scoped.
- Feed serializer continues to strip internal fields (`approvedBy`, `createdBy`, `rejectionReason`, `reportCount`, `__v`). New fields exposed to students (`shortFormStatus`, `allocationCategory`, `pipelineStatus` via admin only) carry no moderation internals.

## Automated publishing safety model

AI classification is **never** treated as a safety guarantee:

1. Only **admin-registered trusted channels** are polled — arbitrary YouTube is never crawled.
2. Validation gates (all must pass to publish): source permission, embed authorization, license expiry, verified short-form status, configured duration bounds, orientation, language allow-list, availability, duplicate detection, blocked-term/age-suitability screen, and **classification confidence ≥ threshold (default 0.80)**.
3. Anything uncertain is quarantined for admin inspection (`GET /admin/quarantine`), with `ContentAuditLog` entries for auto-publish/quarantine decisions (`AUTO_PUBLISHED`, `VIDEO_QUARANTINED`, `CHANNEL_POLLED`).
4. Student reports increment `reportCount`; teachers/admins retain report handling and can reject/remove content at any time (existing moderation endpoints).
5. **No XP is awarded for watching, liking, or subscribing to YouTube videos.** XP flows only from completed English Booster activities (existing services, unchanged).

## Input hardening

- Channel IDs validated (`UC[\\w-]{22}`) at API and schema layers; video IDs validated (11-char) in frontend player and feed parsing.
- RSS fetching: HTTPS only, redirects refused, 10s timeout, 2MB cap, strict Atom-shape validation; malformed entries skipped. No HTML scraping anywhere.
- Classifier prompt explicitly frames metadata as untrusted data (prompt-injection resistance); model JSON is schema/enum/range-validated before use, with deterministic rule fallback when Ollama is offline. The classifier judges title/description (or *authorized* transcript when present) — it never claims to have watched the video (`limitationsNote` is stored).
- All new state is config-validated at boot (`discoverConfig`): bad ratios/durations/thresholds throw instead of silently degrading.

## Age/privacy limitations (unchanged, documented honestly)

- The User model has **no age field**; no age-group feed configuration exists, and none was invented. Do not expose an unrestricted YouTube-backed feed to minors without a deployment-level age/policy decision by the institution.
- Embedded playback uses the `youtube-nocookie` host (reduces tracking cookies when no YouTube session exists); students should not sign in to YouTube inside the embedded player. LinGrow collects no YouTube credentials.
- Discover interactions store only LinGrow-side signals (views/likes/saves/progress); no viewing data is sent back to YouTube beyond the embed itself.
