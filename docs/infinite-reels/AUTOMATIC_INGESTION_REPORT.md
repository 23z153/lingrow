# Automatic Ingestion Report

## Scheduler (existing, no competing scheduler)
Timers: topic discovery 4h, RSS polling 30m, trusted uploads 30m, availability 12h. Distributed locks (`DiscoverJobLock`) + in-process flags prevent concurrent duplicates; checkpoint resume survives restarts (tokens persisted per channel). Config via env with safe defaults (no `.env` overwrite): `DISCOVER_TRUSTED_MAX_PAGES=4`, `DISCOVER_YOUTUBE_DAILY_QUOTA_BUDGET=8000`, `DISCOVER_FEED_CANDIDATE_LIMIT=600`, poll interval existing.

## Automated flow (unchanged gates)
Discovery (multi-page uploads / RSS / topic) → dedupe → Data-API metadata verification → permission/classification → `validateVideoForPublish` (duration, embed, safety, quality, trusted-learning orientation policy) → `applyAutomationGates` per channel → APPROVED/PUBLISHED or held/quarantined/rejected, with system audit (`AUTO_APPROVED/AUTO_PUBLISHED/VIDEO_QUARANTINED`) + channel counters.

## Live results (2026-12-18)
- BBC: auto-approve+publish ON. Fireship: ON (new). freeCodeCamp: manual (long-form catalog quarantined by rules).
- Two discovery runs today: 574 new candidates, 120 auto-published (53+67), 0 duplicates on resume, 0 provider errors.
- Daily report: candidates 580, unique 580, duplicates 0, metadata-verified 580, awaiting review 460, verified 126, eligible/published/playable 120 (today-created), quarantined 460.
- Feed (all-time eligible): **134** (INTEREST 22 incl. fixtures, ENGLISH 112).
