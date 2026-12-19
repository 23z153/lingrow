# Phase 10 — Shorts Verification Limitations (honest status)

## What each source can and cannot prove

| Source | Duration | Orientation | Embeddable | Official "Short" status |
|---|---|---|---|---|
| YouTube channel RSS/Atom feed | ✗ not exposed | ✗ | ✗ | ✗ |
| YouTube Data API v3 (opt-in) | ✓ ISO-8601 | ◐ player embed dims only (often 16:9 player box) | ✓ `status.embeddable` | ✗ no `isShort` field |
| IFrame Player API (browser) | ✓ after load (`getDuration`) | ◐ player size ≠ asset aspect | ✓ (error codes) | ✗ |
| LinGrow/Institution owned upload | ✓ file metadata | ✓ verified at ingest | ✓ owned | N/A (not YouTube) |

A URL containing `/shorts/` is **never** treated as proof. Neither is a short duration alone, nor the word "Shorts" in a title.

## Resulting statuses (`Video.shortFormStatus`)

- `VERIFIED_SHORT` — reliable permitted evidence: owned/licensed vertical asset with known duration ≤180s and verified 9:16 orientation. Reserved for non-YouTube sources we control.
- `SHORT_FORM_CANDIDATE` — YouTube video whose Data-API metadata meets LinGrow's duration/orientation rules; official Shorts classification **not** established.
- `NOT_SHORT_FORM` — duration exceeds `DISCOVER_MAX_DURATION_SECONDS` (default 180).
- `UNKNOWN_DURATION` — RSS-discovered; duration (and embed permission) unconfirmed. Quarantined; legacy `status` is never APPROVED from RSS alone.
- `UNAVAILABLE` — deleted/private/embed-blocked.

## Feed consequences

- Strict mode (default `DISCOVER_STRICT_VERIFIED_SHORTS_ONLY=true`): only `VERIFIED_SHORT` enters the student feed. If none exist, the feed is honestly short/empty with `incompleteBatch` signalling — candidates are never silently substituted.
- Experimental mode (`DISCOVER_ALLOW_UNVERIFIED_SHORT_FORM=true`, off by default): candidates may enter, still never `UNKNOWN_DURATION`.
- A future phase could promote candidates to verified only with a permitted, reliable signal (e.g. verified via Data API `contentDetails` + official Shorts surface where available); until then this limitation stands. RSS's value is **discovery + deduplication + classification queueing**, not instant publication.

## Playback

Playback always uses the official embedded player (`youtube-nocookie` IFrame API in the browser; no downloading, proxying, or rehosting). Embed permission = permission to *play via the official player only* — it implies no download/modification/commercial-reuse rights (`VideoPermission.licenseType` keeps this distinction explicit).
