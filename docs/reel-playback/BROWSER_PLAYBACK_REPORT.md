# Browser Playback Report

## Environment
- App: `http://127.0.0.1:5000` (local backend restarted after fix)
- Browser: in-app Chromium (desktop)
- Account: `student@lingrow.demo`

## Feed state after fix
- Feed API: `count:2, totalEligible:2, hasMore:false, incompleteBatch:true, depletedCategory:BOTH`
- Items:
  1. `Real MP4 playback fixture (flower)` — lingrow/html5, remote MP4, INTEREST
  2. `YouTube IFrame playback fixture (API demo video)` — youtube/iframe, INTEREST
- Broken "English learning tip 14" no longer present in feed (quarantined; student detail API returns 404 "Video not available").

## Playback checks
| Step | Result |
|---|---|
| Open Reel module / initial load | Pass — 2 items rendered, first active |
| Reel 1 play | Pass — `kind:html5`, `playing:true`, state `playing`, no error |
| Scroll to Reel 2 | Pass — active switched, `kind:youtube`, state reached `ready` (no error) |
| Scroll back to Reel 1 | Pass — `kind:html5`, `playing:true`, no error |
| "Unable to play media" on valid reels | Not observed |
| Single active player | Pass — `activeCount:1`, populated player boxes `1` |
| Failed/broken reel blocks scrolling | N/A in feed (broken items removed); player error state is non-blocking by design |

## Screenshot
- `screenshots/reel-after-quarantine.jpeg` — working Reel feed after broken fixtures quarantined.

## Note
YouTube reel reached `ready` state in this automated browser context (autoplay may be policy-limited) but produced no playback error and did not block navigation.
