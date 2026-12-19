# Trusted Channel Report

## Workflow implemented/repaired
Existing registry (`TrustedChannel`, admin CRUD + RSS poll) already supported register/disable/poll. Gaps repaired:
- `GET /api/v1/discover/admin/channels/search?q=&maxResults=` — returns real public channels via Data API with `registered` flags. Admin-only; 503 when Data API disabled/unconfigured. Search never auto-registers.
- `POST /api/v1/discover/admin/channels/discover` — quota-efficient trusted uploads discovery (`playlistItems.list`), admin-only, clamped `perChannel` 1–50.
- `runTrustedChannelDiscoveryCycle` in ingestionPipeline (+ scheduler timer on the existing poll interval): dedupe → candidate → Data-API classification → permission (with trusted evidence) → classification → `validateVideoForPublish` → publish/quarantine. Audit-logged (`CHANNEL_POLLED`, source `data_api_trusted_uploads`); quota recorded on the YouTube VideoSource row.
- Admin UI (System Health → Discover panel): channel search box, real results with subscriber counts, per-result “English” checkbox + explicit **Register channel** button, registered list with Enable/Disable + Poll RSS, “Discover uploads from trusted channels” button, ingestion history (discovered count, last status). Screenshot: `screenshots/admin-trusted-channels.jpeg`.

## Channels registered (explicit admin decisions after inspection, never invented IDs)
| Channel | Channel ID (from API) | Identity inspected | Videos discovered | Published |
|---|---|---|---:|---:|
| BBC Learning English | `UCHaHD477h-FeBbVh9Sh7syA` (@bbclearningenglish, 11.3M subs) | Official BBC English-learning channel; `isEnglishChannel=true` | 25 | 11 |
| freeCodeCamp.org | `UC8butISFwT-Wl7EV0hUK0BQ` (@freecodecamp, 12M subs) | Official programming-education channel; INTEREST | 25 | 0 (latest uploads are long courses → quarantined, correct) |

## Verification distinction
- Discovery ≠ trust: only these two admin-registered channels are trusted.
- Trusted + Data-API duration/embed verified → `VERIFIED_SHORT_FORM_LEARNING_VIDEO` may publish via the trusted-evidence orientation waiver in validation (vertical explicitly unconfirmed; no VERIFIED_YOUTUBE_SHORT claim).
- Untrusted search results with the same classification remain NEEDS_REVIEW (regression-tested).
- The two previously quarantined videos (`c0m6yaGlZh4`, `rJ1Qao09CFI`) remain quarantined — not approved to fill the feed.
