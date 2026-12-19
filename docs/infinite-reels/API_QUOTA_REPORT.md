# API Quota Report

## Costs (YouTube Data API v3 units)
| Operation | Units |
|---|---|
| `search.list` (topic/channel search) | 100 |
| `channels.list` | 1 |
| `playlistItems.list` (≤50/page) | 1 |
| `videos.list` (≤50 batch) | 1 |
Trusted uploads page ≈ 2 units (+1 channels.list only when playlist id uncached). Topic page ≈ 101.

## Budget enforcement (new)
- Config `DISCOVER_YOUTUBE_DAILY_QUOTA_BUDGET` default **8000** (0 = app-unlimited), clamped ≤1,000,000. Existing per-source `dailyQuotaLimit` (default 10000) still applies in topic discovery.
- `loadYouTubeQuotaState()` reads/resets `VideoSource.quotaUsedToday`; trusted cycle pre-flights remaining budget (pagesAfford = remaining/2), stops with `quotaExhausted` summary + audit when exhausted; topic cycle defers searches when <101 units remain; channel-search endpoint returns 503 when <100 remain. Pipeline records actual units consumed (provider-returned) onto the source row.
- Live today: used **532 / 8000** (remaining 7468) — dominated by earlier topic/channel searches; the two multi-page trusted runs cost only 26 units for 574 candidates. No quota-exceeded errors; no key rotation/multi-key evasion.
- Dashboard (screenshot `screenshots/admin-quota-dashboard.jpeg`): budget, used, remaining, exhaustion status, last run, next scheduled — in Daily Ingestion panel (`report.quota`).

## Capacity math (honest)
At ~2 units/page, 8000 units ≈ 4,000 uploads pages ≈ 200,000 candidate examinations/day — quota is **not** the binding constraint at current scale; genuine ≤180s embeddable supply per approved channel catalog is. Search-heavy topic discovery is the expensive path and intentionally stays seed-only; prioritized path is trusted uploads. Default project quota (10,000/day) still applies server-side regardless of app budget.
