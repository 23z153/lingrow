# Playback Verification Report

## Environment
Live app `http://127.0.0.1:5000`, Chromium, student `student@lingrow.demo`.

## All currently eligible reels (13) — browser walk
| # | Title (short) | Provider | Player | Result |
|---:|---|---|---|---|
| 1 | Real MP4 playback fixture (flower) | lingrow | HTML5 | playing |
| 2 | ⛈️ Why are tropical storms dangerous? | youtube (BBC) | IFrame | ready→playing (settled) |
| 3 | Can you make a bad cup of tea? | youtube (BBC) | IFrame | playing |
| 4 | YouTube IFrame playback fixture | youtube | IFrame | playing |
| 5 | Can you say these vegetables before I do? | youtube (BBC) | IFrame | ready/loading at sample, no error |
| 6 | 🗣️ How to say ‘no’ politely at work #shorts | youtube (BBC) | IFrame | ready/loading at sample, no error |
| 7 | How organised are you? | youtube (BBC) | IFrame | ready/loading at sample, no error |
| 8 | ☃️ How to talk about winter in English | youtube (BBC) | IFrame | ready/loading at sample, no error |
| 9 | POV: How to survive a big group meal! | youtube (BBC) | IFrame | ready/loading at sample, no error |
| 10 | ☀️ Is summer your favourite time of year? | youtube (BBC) | IFrame | playing |
| 11 | Talking about online shopping 📦 | youtube (BBC) | IFrame | ready/loading at sample, no error |
| 12 | American English or British English: pronunciation | youtube (BBC) | IFrame | ready/loading at sample, no error |
| 13 | What impact do tropical storms have? | youtube (BBC) | IFrame | playing |

- 0 “Unable to play media” errors; 13 unique DOM reels; exactly 1 populated player box at every step; previous players cleaned up on advance; end state `hasMore:false`, “You're all caught up”.
- Note: several YouTube items sampled as ready/loading at the 1.1s sample instant (autoplay settling); final settled state for the active last reel was `playing:true`. No item produced a player error.

## Screenshots
- `screenshots/reel-bbc-short-playing.jpeg` — BBC short playing full-bleed in the reel (final reel).
- `screenshots/reel-bbc-short.jpeg` — BBC short mid-feed.
- `screenshots/admin-trusted-channels.jpeg` — admin trusted-channels panel.
