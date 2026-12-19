# Defect Register — Content Supply Recovery

## Backup
`C:\Users\HP\AppData\Local\Temp\opencode\backups\lingrow-ai-content-recovery-20261217-221410` — 619 files, manifest SHA256 `F7BEBDA3770D8408B42837172BFE63ED98A07FA1FA7CF075D476059F6985E30B`.

| ID | Severity | Defect | Fix | Evidence | Status |
|---|---|---|---|---|---|
| CR-1 | High | Only 2 eligible/playable reels: 42 fake fixtures quarantined, no real supply pipeline exercised | Trusted-channel uploads discovery + BBC onboarding published 11 genuine BBC shorts; feed now 13 playable | Feed API totalEligible 13; browser walk 13/13 | Fixed (supply grew; still scarce INTEREST pool) |
| CR-2 | High | YouTube Data API exposes no orientation; vertical probe (player dims) can never pass → all YouTube stayed quarantined | Honest classification preserved (LEARNING_VIDEO, no Shorts claim); validation orientation waived only for trusted-channel LEARNING_VIDEO with verified duration/embed | Validation checks pass for BBC shorts; untrusted still NEEDS_REVIEW (tests) | Fixed |
| CR-3 | High | No admin trusted-channel search/onboarding UI; RSS-only with 0 channels | Channel search endpoint + admin UI (search/inspect/register/enable/disable/poll/discover) + uploads discovery cycle + scheduler | Admin screenshot; 2 channels registered via explicit admin calls | Fixed |
| CR-4 | Medium | `VideoPermission.shortFormVerificationMethod` enum rejected honest Data-API method names; aborted discovery mid-batch leaving orphan | Additive enum values; orphan repaired in place via verify+validate | Orphan `4JItWxuy2is` now APPROVED/PUBLISHED | Fixed |
| CR-5 | Medium | YouTube descriptions >2000 chars failed Video validation, aborting ingestion | Truncate description to schema max at creation in all 3 pipelines | FCC discovery completes; candidate-only `mIIqpQvEkH8` repaired to consistent QUARANTINED record | Fixed |
| CR-6 | High | Pagination deadlock: INTEREST exhausted → englishQuota 0 → infinite empty pages, stranded ENGLISH remainder | Stranded-remainder fill only when other pool quota = 0 and pool exhausted; frontend zero-page guard | API walk drains 13/13 unique in 5 pages; browser reaches end “You're all caught up” | Fixed |
| CR-7 | Medium | Daily report missing duplicate/metadata/awaiting/playable stages | Extended `ingestionReportService` + admin grid | Live report fields present; tests | Fixed |
| CR-8 | Low | Admin search input lacked accessible name (Phase 12) | `aria-label` added; no test weakened | Full suite passes | Fixed |
| LIM-1 | Limitation | Daily target 1,000 candidates not met (65 today) | Trusted uploads path is quota-cheap (~3 units/50); needs more registered channels + scheduled runs; candidates ≠ playable | Daily report shortfall 935 stated honestly | Open — supply onboarding ongoing |
| LIM-2 | Limitation | INTEREST pool still only 2 (freeCodeCamp latest uploads are long courses) | Register more genuine interest channels via new workflow | Feed honest INTEREST depletion metadata | Open |
| LIM-3 | Limitation | VERIFIED_YOUTUBE_SHORT (official Shorts proof) unattainable via Data API fields today | Label stays LEARNING_VIDEO; vertical evidence recorded as unconfirmed | Classification evidence in DB | Accepted |
| LIM-4 | Limitation | No genuine LinGrow Studio media files; no licensed partner configured | — | ORIGINAL_MEDIA_REPORT.md | Open — assets/partner needed |

## Files changed
- `backend/src/services/discover/providers/YouTubeProvider.js` — searchChannels, discoverUploads.
- `backend/src/services/discover/ingestionPipeline.js` — runTrustedChannelDiscoveryCycle, scheduler timer, description truncation ×3, trusted evidence in discovery perms.
- `backend/src/services/discover/videoValidationService.js` — trusted LEARNING_VIDEO orientation rule.
- `backend/src/services/discover/ingestionReportService.js` — duplicate/metadata/awaiting/playable metrics.
- `backend/src/services/discover/recommendationEngine.js` — stranded-remainder fill.
- `backend/src/models/discover/VideoPermission.js` — enum additions.
- `backend/src/routes/discover.js` — GET /admin/channels/search, POST /admin/channels/discover.
- `frontend/js/discover/discover-api.js`, `discover-admin.js`, `discover-feed.js`, `frontend/index.html` (cache v11 for admin/api).
- `backend/tests/discoverContentRecovery.test.js` (new, 7 tests).

## Tests
- Focused new suite + all Discover suites pass.
- Full Vitest: **41 files / 382 tests passed**. No existing assertions weakened (Phase 10 “never filled” expectation preserved by narrowed fill condition).

**Final status:** `PASS WITH LIMITATIONS`
