# Ingestion Scheduler Report

## Existing scheduler reused (no second scheduler)
`startDiscoverScheduler` in `ingestionPipeline.js` now runs four timers:
- Topic discovery `runDiscoveryCycle` — 4h (`DISCOVER_DISCOVERY_INTERVAL_MS`).
- Availability refresh — 12h.
- RSS channel polling `runChannelFeedPollingCycle` — `pollIntervalMs` (30m default).
- Trusted uploads discovery `runTrustedChannelDiscoveryCycle` — same poll interval (added in content-recovery task).

## Concurrency & idempotence
- In-process flags (`discoveryRunning`, `channelPollingRunning`, `trustedRunning`, `verificationRunning`) + distributed `DiscoverJobLock` rows per job name; concurrent invocations return `{skipped:true}` (regression-tested).
- Dedupe before creation against both `VideoCandidate` and `Video` by (sourceType, externalId); live run after upgrade: 50 duplicates skipped, 0 new, 0 errors across 2 channels.
- Daily-target cap respected in every cycle (remainingTarget short-circuit).

## API usage per trusted cycle (quota)
Per channel: `channels.list` 1 + `playlistItems.list` 1 (≤50) + `videos.list` 1 (≤50 batch) ≈ 3 units; recorded on the YouTube `VideoSource.quotaUsedToday`. RSS path is keyless (Atom) with Data-API verification only for new entries. Topic search remains 100 units/search (seed/candidate generation only). Bounded retry via existing `withBackoff` (2 retries, exponential; quota/unconfigured errors not retried).

## Last-processed tracking
Dedupe is the idempotence mechanism (no separate cursor needed for ≤50 latest uploads); channels also persist `lastPolledAt`, `lastSuccessfulDiscoveryAt`, `lastDiscoveredVideoAt`, `lastDiscoveryStatus`, `lastError`, `consecutiveFailures`. Job status exposed via `GET /admin/jobs` (+ new `trustedRunning`, `lastTrustedSummary`).

## Failure behavior
Provider/timeout errors: recorded in summary.providerErrors + channel lastError/lastDiscoveryStatus=failed, other channels continue. Uncertain videos quarantine; nothing auto-approves on timeout (test-covered).
