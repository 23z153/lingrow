# Phase 10 Implementation Report — Hybrid Discovery & 60:40 Feed

### 1. Implementation Summary

Implemented on the existing Discover architecture (no parallel system, no framework/DB changes):

- **Keyless YouTube RSS discovery:** new `YouTubeRssProvider` parses official channel Atom feeds; new `DiscoverTrustedChannel` registry (per-channel interests/category/language/health); new `runChannelFeedPollingCycle` in the existing pipeline (distributed lock, backoff, dedupe, candidate→video→permission→classify→validate→audit), scheduled alongside existing jobs.
- **Honest short-form taxonomy:** `VERIFIED_SHORT / SHORT_FORM_CANDIDATE / NOT_SHORT_FORM / UNKNOWN_DURATION / UNAVAILABLE` with a strict verified-only student feed by default; RSS discoveries (no duration/embed evidence) are quarantined, never falsely labelled Shorts.
- **Exact 60:40 engine:** primary `allocationCategory` per video (INTEREST xor ENGLISH), cumulative per-session accounting in `FeedSession`, deterministic interleave, depleted-pool signalling (`incompleteBatch`, `depletedCategories`) with background replenishment trigger, no cross-pool fill, no duplicates. Existing ranking formula preserved inside each pool.
- **Classification:** English-category taxonomy + CEFR→difficulty mapping, spec content types, enum/range-validated Ollama JSON with prompt-injection framing, rules fallback, config confidence threshold (default 0.80) gating auto-publish.
- **Auto-publishing:** eligible content (owned verified assets; Data-API candidates only as SHORT_FORM_CANDIDATE) publishes without teacher approval; every publish/quarantine writes a `ContentAuditLog` entry. Teachers/admins manage sources, quarantine, and reports.
- **Player:** official YouTube IFrame Player API (`youtube-nocookie`, mute-first, destroy-on-change, error→unavailable UI, plain-iframe fallback) replacing bare iframe creation; html5 path unchanged.
- **Frontend:** FOR YOUR INTERESTS / IMPROVE YOUR ENGLISH allocation pills on feed cards.

### 2. Architecture Changes

New files: `services/discover/discoverConfig.js` (validated config), `services/discover/providers/YouTubeRssProvider.js`, `models/discover/TrustedChannel.js`, `tests/discoverPhase10.test.js`.
Modified: `models/discover/{Video,FeedSession,VideoClassification,ContentAuditLog}`, `services/discover/{videoClassificationService,videoValidationService,ingestionPipeline,recommendationEngine}`, `routes/discover.js` (admin channels/quarantine), `frontend/js/discover/{discover-player,discover-feed}.js`, `backend/.env.staging.example`, one pagination test (semantics per §6 mandate). Data-API discovery is now opt-in (`DISCOVER_YOUTUBE_DATA_API_ENABLED=false` default) per spec §15.

### 3. Automatic Discovery Evidence

- Live fetch (2026-12-12): Google Developers channel (`UC_x5XG1OV2P6uZZ5FSM9Ttw`) Atom feed → HTTP 200, 31,890 bytes, **15 entries parsed** with IDs/titles/publish dates.
- Mocked-feed pipeline tests: 2 entries → 2 candidates, dedupe on re-poll, per-channel failure tracking with retries.
- Polling is scheduled (default 30 min/channel-registry cycle), lock-protected, and pauses safely offline. **Note:** RSS-discovered videos are quarantined pending duration/embed confirmation — discovery is automatic, publication is evidence-gated (by design, §4).

### 4. Shorts Verification Evidence

Tested matrix: VERIFIED_SHORT passes strict feed; SHORT_FORM_CANDIDATE and UNKNOWN_DURATION excluded (unit + live API). Duration bounds are config-driven (15–90 preferred, 180 hard max; >180 → NOT_SHORT_FORM; 0/unknown → excluded even in experimental mode). No code path labels a YouTube video VERIFIED_SHORT from RSS, title text, or URL shape.

### 5. 60:40 Ratio Evidence

API tests with seeded pools: **5 = 3+2, 10 = 6+4, 20 = 12+8** exactly; pagination 5+5 → cumulative 6+4 disjoint; independent students independent; depleted English pool → incomplete batch with `depletedCategory=ENGLISH`, zero cross-pool fill. Browser API check (limit 8, 2 interest videos seeded): quotas 5/3, returned 2 INTEREST + 3 ENGLISH interleaved.

### 6. AI Classification Evidence

Rules classifier covers the spec taxonomy offline; Ollama path (when enabled and rules uncertain) uses `format=json`, 6s timeout, enum/range validation, and falls back to rules on any failure — the feed never blocks on Ollama. In this environment Ollama is offline, so live model output was **not** exercised; fallback behavior is test-covered. Classification input is metadata (or authorized transcript when present); `limitationsNote` is stored and no claim of "watching" is made.

### 7. Browser Verification

Playwright + system Chrome against a production-mode staging server: student login, dashboard, Discover render, allocation pill, next/prev navigation on desktop (1280×800), tablet (768×1024) and mobile (390×844); 0 page errors / 0 non-media console errors; screenshots `%TEMP%\phase10-desktop.png` / `phase10-tablet.png` / `phase10-mobile.png`. YouTube playback: first test ID triggered the designed unavailable-path; a live embeddable ID (`E02Hngge0zI` from the real RSS fetch) initialized the IFrame player successfully (direct iframe evidence on tablet/mobile runs). Desktop player probe was inconclusive in those runs (navigation re-render race); tablet/mobile player evidence is direct. Like/save/booster were API-verified in prior phases and remain untouched.

### 8. Test Results

Baseline 31 suites / 304 tests → **final 32 suites / 316 tests, 0 failed, 0 skipped, 319.62s** (interim run 314/314 at 332.83s before the last two tests). New file `discoverPhase10.test.js` adds 12 tests (incl. concurrent-session and 180s/181s boundary tests). Existing tests preserved except one pagination expectation updated to the mandated incomplete-batch semantics (see audit doc). The Phase 9 staging harness (auth/tenant/scheduler/backup/browser) was also re-run on the final tree: **45/45** (its lock assertion was corrected to per-job uniqueness after Phase 10 added the second polling job; both jobs verified single-owner across two processes).

### 9. Security and Safety

Admin-only channel/quarantine management (403s tested); channel/video ID validation; RSS fetch hardening (size/timeout/redirect caps, Atom-shape validation); prompt-injection framing + output validation in the classifier; sensitive-topic blocklist + confidence gate + quarantine + audit trail; no XP for watching/liking/subscribing (unchanged Booster-only XP); feed internal-field stripping retained. Age configuration remains absent from the User model — no age-based feed claims are made (institution policy decision required, documented in `PHASE_10_SECURITY_AND_SAFETY.md`).

### 10. Remaining Limitations

- RSS cannot verify duration/embed/Shorts status → those videos stay quarantined until a permitted confirmation path exists (future Data-API phase or manual metadata). Strict feed therefore currently publishes **owned/licensed verified assets** automatically; YouTube RSS feeds the review queue.
- Playlist enumeration without a Data API key is not implemented (documented; admins register channels or submit video IDs).
- Live Ollama classification not exercised (offline host); fallback is covered.
- Live YouTube playback verified for one embeddable video in headless Chrome; broader device/network playback not exhaustively tested.
- No age-group configuration exists in the data model.

### 11. Git Status

Branch `security/phase9-staging-operational-readiness` @ `712d768…` (unchanged HEAD; all work uncommitted, as instructed). Modified/new files are confined to the Discover subsystem, its tests, frontend discover assets, env template, and `docs/discover/*`. Nothing committed, pushed, or deployed; no production DB/credentials touched (all verification used ephemeral MongoMemoryServer instances).

### 12. Final Status

**PARTIALLY COMPLETED — SOME ACCEPTANCE CRITERIA REMAIN**

All automatable criteria pass (discovery, dedupe, classification gates, strict short-form enforcement, exact 60:40 incl. pagination/concurrency, auto-publish for verified owned content, category UX, browser regression, full suite green, keyless local operation). The remaining gap is intrinsic to the permitted sources: **YouTube RSS cannot establish duration/embed/Shorts evidence**, so automatically discovered YouTube videos cannot honestly enter the strict verified feed without the future opt-in Data-API confirmation phase. That limitation is documented rather than papered over with a false "verified" label.
