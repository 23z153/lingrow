# Daily Ingestion Report (2026-12-17 UTC, live)

Extended `ingestionReportService` (honest DB-derived counts; no fabrication) and admin UI grid.

| Metric | Actual |
|---|---:|
| Daily discovery target | 1,000 |
| Candidates discovered | 65 |
| Unique candidates | 65 |
| Duplicate candidates | 0 |
| Metadata verified (duration known + permission doc) | 124 |
| Awaiting review (NEEDS_REVIEW created today) | 109 |
| Verified videos | 78 |
| Eligible videos | 13 |
| Published videos | 13 |
| Playable videos | 13 |
| Quarantined videos | 94 |
| Rejected videos | 2 |
| Trusted channels (active) | 2 (2) |
| Target met | false (shortfall 935) |

Provider breakdown (today): YouTube 65 candidates / 28 videos created in report set / 12 eligible; Lingrow 0 candidates / 1 eligible (flower fixture).

## Pipeline stages (separate, honest)
Discovered 65 → deduplicated 65 unique → metadata verified (new YouTube records with Data-API duration) → short-form classified (VERIFIED_SHORT_FORM_LEARNING_VIDEO subset) → permission verified subset → quality/classification validated → eligible 13 → published 13 → playable 13. Candidates were never reported as playable.

## Scalability design for 1,000/day
- Trusted uploads: ~3 quota units per ≤50 videos/channel. 20 trusted channels × 50 uploads = 1,000 candidates/day at ~60 units — quota-feasible; publishing playable subset depends on each channel releasing enough ≤180s embeddable uploads.
- Keyword search costs 100 units/search; topic runs are for candidate seeding, not the scalable path.
- Next steps to approach target: register more genuine education/interest channels (admin workflow now exists), schedule trusted discovery (scheduler timer added), and onboard owned/licensed supply. No provider can be invented; licensed provider is `LingrowProvider('licensed')` with no credentials/configured partner feed found — requires partner API credentials + license agreement before any partner content can publish.
