# Phase 10 Discovery Source Guide

## Configuring trusted channels (recommended path — keyless)

1. Sign in as **admin**.
2. `POST /api/v1/discover/admin/channels` with the channel's **Channel ID** (the `UC…` identifier from the channel's About page / page source — not the @handle):
   ```json
   { "channelId": "UC_x5XG1OV2P6uZZ5FSM9Ttw", "displayName": "Google Developers",
     "interestSlugs": ["artificial-intelligence", "technology"], "category": "technology",
     "language": "en", "region": "IN", "isEnglishChannel": false }
   ```
   English-learning channels: set `"isEnglishChannel": true` so their videos enter the ENGLISH pool (classifier confirmation can also promote them).
3. `POST /admin/channels/:id/poll` to poll immediately, or wait for the scheduler (`DISCOVER_POLL_INTERVAL_MINUTES`, default 30).
4. New uploads appear as candidates → classified → validated. Because RSS carries **no duration or embed metadata**, they land in **QUARANTINED** (`UNKNOWN_DURATION`) — they do not enter the strict feed until duration/embed evidence exists (see limitations doc). LinGrow-owned uploads enter the same pipeline via Admin → Create Video and can auto-publish as `VERIFIED_SHORT`.

## How polling works

- URL: `https://www.youtube.com/feeds/videos.xml?channel_id=<ID>` (official Atom feed), 10s timeout, 2MB cap, redirects refused, exponential-backoff retries (2).
- Per-channel health is tracked (`lastPolledAt`, `lastSuccessAt`, `consecutiveFailures`, `lastError`); one failing channel never blocks others; polls run under the distributed job lock, so multi-process deployments poll once.
- Duplicates are prevented by the unique `(sourceType, externalId)` indexes on candidates and videos.
- Disable a channel anytime: `PATCH /admin/channels/:id {"isActive": false}`.

## Playlists — honest limitation

Playlist enumeration requires the YouTube Data API (or scraping, which we do not do). Without a Data API key, administrators should either (a) register the playlist's **channel** for RSS discovery, or (b) submit individual videos via Admin → Create Video with their video IDs. If a Data API key is later configured **and** `DISCOVER_YOUTUBE_DATA_API_ENABLED=true`, the existing search-based discovery cycle can also run; its candidates still only reach `SHORT_FORM_CANDIDATE`, never auto-verified Shorts.

## Local/LAN operation

- No Google account, API key, or cloud hosting is required for the default RSS + owned-content path.
- Discovery pauses safely when the laptop is offline (poll failures are recorded; no crash) and resumes on the next cycle/restart.
- Students on other devices must reach the laptop over the LAN (e.g. `http://192.168.x.x:5000`): allow Node through Windows Firewall for Private networks on first prompt, keep the server bound via the existing `0.0.0.0` listen, and never port-forward to the public internet. When the host is powered off or asleep, discovery and the feed are unavailable — a local server cannot run while its host is off.
