# Phase 10B — Playback Limitations

## What works (live-verified)

- Official YouTube IFrame Player API (`youtube-nocookie` embed host) with mute-first start (no autoplay with sound), `playsinline`, destroy-on-card-change lifecycle, and no duplicate players.
- Three distinct live YouTube videos initialized players in headless Chrome (tablet: 3/3 iframes; mobile: 2/2 YouTube cards probed), with next/previous navigation continuing playback setup per card.
- LinGrow-owned html5 videos use the existing safe-reference player path.

## Error handling (by IFrame error code)

| Code | Meaning | UI shown |
|---|---|---|
| 100 | Not found / private | “may have been removed or made private” |
| 101 / 150 | Embedding restricted by owner | “embedding is disabled by the owner” |
| 152 | Embeds disabled in this context | as above |
| other | Generic load failure | “could not load it” |

Invalid (non-11-char) video IDs never reach the player (`showUnavailable` guard). If the IFrame API script itself cannot load (offline), the player falls back to a plain `youtube-nocookie` iframe embed.

## Limitations

- **No downloading, proxying, or rehosting** of YouTube streams (by policy and by design); playback is subject to the uploader's embed settings, regional/age restrictions, and network reachability of `youtube.com` from the viewer's browser.
- Headless-Chrome verification proves player initialization and navigation, not audible/visual playback quality on real devices; no sound is ever auto-played.
- Age-restricted or region-blocked videos surface as player errors (handled above) — server-side Data-API `privacyStatus`/`embeddable` checks minimize, but cannot eliminate, such cases (e.g. region restrictions are not exposed per-viewer).
- Desktop card-probe in the automated run was inconclusive once (navigation re-render race); tablet/mobile runs directly observed the iframes. Manual desktop use was also exercised interactively in prior phases.
- The configured embedding host is `youtube-nocookie.com`; institutions in regions where YouTube is blocked will see the unavailable state.
