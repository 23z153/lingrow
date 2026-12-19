# Channel Policy Report

## Schema (`TrustedChannel`)
Added (all backward-compatible defaults): `isTrusted=false`, `autoApproveEnabled=false`, `autoPublishEnabled=false`, `lastSuccessfulDiscoveryAt`, `lastDiscoveryStatus (idle|running|success|failed|skipped)`, `lastDiscoveredVideoAt`, `totalAutoApproved`, `totalPublished`, `totalReview`, `totalRejected`. Existing `isActive`, `lastPolledAt/lastSuccessAt/lastStatus/lastError/totalDiscovered` retained and mirrored.

## Registration = one-time trust decision
`POST /admin/channels` (admin only) sets `isTrusted=true`, automation OFF. Search results are never auto-registered. Enabling automation is a separate explicit PATCH (UI confirm dialog), guarded: auto-approve requires trusted; auto-publish requires auto-approve; disabling auto-approve cascades auto-publish off; untrusting a channel disables both immediately. Every toggle writes a `SOURCE_UPDATED` audit with `details.op` (auto_approval_enabled/disabled, auto_publication_enabled/disabled, channel_paused/resumed, channel_trusted/untrusted) by the acting admin.

## Existing channels (evaluated 2026-12-17, changes recorded in audit log)
| Channel | Trust | Auto-approve | Auto-publish | Rationale |
|---|---|---|---|---|
| BBC Learning English `UCHaHD477h-FeBbVh9Sh7syA` | true | **ON** | **ON** | Official English-learning channel; 12 existing uploads already passed full Data-API duration/embed/classification/validation and play in feed; future uploads still gated per-video (long/uncertain → quarantine). |
| freeCodeCamp.org `UC8butISFwT-Wl7EV0hUK0BQ` | true | OFF | OFF | Latest uploads are predominantly long-form courses (25 in review, 0 eligible); manual review retained until it publishes short-form series. Duration rules never bypassed. |

Counters backfilled from actual records (BBC published 12/review 14→15 after scheduler; FCC review 25). `sourceChannelId` backfilled on existing BBC/FCC videos (26/25) for sweep mapping. No existing channel settings were silently changed — each has a system audit entry with reason + `migrated:true`.

## Dashboard (shared panel, screenshot `screenshots/admin-channel-automation.jpeg`)
Per channel: name, ID, active/paused, trusted, auto-approve ON/OFF, auto-publish ON/OFF, last discovery, last successful discovery, status, new candidates, auto-approved, published, to-review, rejected, last error. Controls: Enable/Disable auto-approve (confirm), Enable/Disable auto-publish (confirm), Pause/Resume, Poll RSS, Run discovery now (panel button), History (inline audit list).
