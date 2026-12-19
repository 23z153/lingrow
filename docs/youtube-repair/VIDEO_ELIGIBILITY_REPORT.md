# Video Eligibility Report

## Eligibility rules (preserved)
Student feed eligibility is enforced server-side (`videoValidationService` / `isVideoEligibleForStudentFeed` + feed query constraints): approved status, valid short-form status under strict verified rules, verified permission/embed/short-form evidence as required, duration/vertical/playback safety constraints, not expired/quarantined/rejected.

## Newly fetched YouTube candidates
| Video ID | Title | Duration | Vertical | Short-form status | Pipeline/status | Feed eligible |
|---|---|---:|---:|---|---|---:|
| `c0m6yaGlZh4` | What is Artificial Intelligence? | 100s | No | `VERIFIED_SHORT_FORM_LEARNING_VIDEO` | `QUARANTINED` / `NEEDS_REVIEW` | **No** |
| `rJ1Qao09CFI` | What is AI? Artificial Intelligence Explained | 211s | No | `NOT_SHORT_FORM` | `QUARANTINED` / `NEEDS_REVIEW` | **No** |

## Existing YouTube fixture
| Video ID | Title | Duration | Vertical | Status | Feed eligible |
|---|---|---:|---:|---|---:|
| `M7lc1UVf-VE` | YouTube IFrame playback fixture (API demo video) | 60s | Yes | `APPROVED` / `PUBLISHED` / `VERIFIED_SHORT` | **Yes** (existing fixture) |

## Counts (after controlled ingestion run)
- YouTube candidates: 2
- YouTube videos total: 3
- Eligible YouTube videos: 1 (existing fixture only)
- New YouTube videos entering student feed: 0 (correct)

## Decision
No eligibility rules were changed. Newly discovered YouTube videos remain quarantined/not eligible because they do not meet strict vertical short-form reel requirements. They must not be force-approved.
