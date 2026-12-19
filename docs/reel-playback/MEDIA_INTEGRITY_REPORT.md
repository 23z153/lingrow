# Media Integrity Report

## Scope
Checked Discover HTML5 video records and the current student feed.

## Affected record
| Field | Value |
|---|---|
| _id | `6b2366f2af6bd35540d7887b` |
| title | English learning tip 14 |
| sourceType/provider | lingrow |
| playbackType | html5_video |
| playbackRef | `/videos/reel-e2e-eng-14` |
| physical file exists | **No** |
| HTTP before fix | 200 `text/html` (SPA fallback) |
| HTTP after fix | 404 `application/json` (`{"error":"Media not found"}`) |
| media playable | **No** (missing asset) |

## Feed playback health (current student feed after fix)
| Reel | Video | Provider | Media URL (redacted as needed) | HTTP/status | Player result |
|---:|---|---|---|---|---|
| 1 | Real MP4 playback fixture (flower) | lingrow/html5 | `https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4` | 200 (remote MP4) | **Plays** (html5, playing) |
| 2 | YouTube IFrame playback fixture (API demo video) | youtube/youtube_iframe | `youtube-nocookie.com/embed/M7lc1UVf-VE...` | N/A (YouTube IFrame) | **Loads/ready** (no media error; active player switches cleanly) |

## Broken approved fixtures quarantined (missing local media)
Total quarantined: **42** (all were `APPROVED` with fake local `/videos/...` refs returning SPA HTML before fix; no physical media files found).

Includes:
- `reel-e2e-int-1..16,18..20` (19 records)
- `reel-e2e-eng-1..14` (14 records) including **English learning tip 14**
- `reel-fix-int-1..2`, `reel-fix-eng-1..2` (4 records)
- other fake fixture refs (`/videos/ok-1`, `/videos/pend-1` duplicates) (5 records)

Remaining approved HTML5 after quarantine: **1** (real flower MP4 fixture).

## Notes
- No media files were deleted (none existed for broken records).
- No DB records were deleted.
- Signed URLs/tokens: none present.
