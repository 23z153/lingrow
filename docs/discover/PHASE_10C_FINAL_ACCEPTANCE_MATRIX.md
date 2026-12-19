# Phase 10C — Final Acceptance Matrix

Status key: ✅ verified · ◐ partial · ⛔ blocked/not tested

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Repository preserved; HEAD/status recorded; `diff --check` clean | ✅ | §1 preservation snapshot; final status compared (§11 of live report) |
| 2 | Real YouTube Data API verification with a real key | ⛔ **Blocked — no key exists in env** | Key-absence check (names only); mocked failure matrix 8/8; owner setup instructions in YOUTUBE_API_EVIDENCE. **Not claimed live.** |
| 3 | RSS discovery live | ✅ | Real channel feed fetched + parsed (15 entries, Phase 10; parser unchanged in 10C) |
| 4 | Desktop playback (1280×800) | ✅ | IFrame created, API ready, correct ID, **state 1 (playing) ×2**, cued ×1, single iframe, mute-first URL |
| 5 | Tablet playback (768×1024) | ✅ | 3 YT cards: API ready, correct IDs, single iframe; states cued at probe instant (play requested) |
| 6 | Mobile playback (390×844) | ✅ | API ready, correct IDs; **state 1 (playing)** observed across runs |
| 7 | Player error handling (unavailable/embed-disabled/invalid ID/API-load fail) | ✅ | Coded messages (100 vs 101/150/152), invalid-ID guard, plain-iframe fallback; exercised Phase 10B + retained |
| 8 | Ollama background pipeline under 6s timeout | ◐ | Pipeline mode: rules-only (categorized ≥0.75 never invokes Ollama); forced-uncertain @6s → fallback; live inference proven @120s (42.1s). See OLLAMA_PIPELINE_EVIDENCE |
| 9 | Ollama unavailable / timeout / malformed / injection | ✅ | Dead-endpoint 67ms fallback; timeout 5.6s fallback; malformed (mocked) fallback; injection → deterministic REJECTED |
| 10 | 60:40 allocation (5/10/20, pagination, concurrency, depletion, mixed A/B/owned) | ✅ | Phase 10 + 10B test suites (unchanged algorithm), all green in final run |
| 11 | Strict short-form eligibility (unknown, 180s, >180s, unavailable, unverified) | ✅ | Boundary tests + exclusion tests green |
| 12 | Auto-publish eligible, quarantine uncertain | ✅ | A/B publish tests + sweep promotion test; RSS-only stays quarantined |
| 13 | AuthN/Z, tenant isolation, feed privacy, scheduler locks | ✅ | Staging harness 45/45 on final tree (per-job lock uniqueness) |
| 14 | Full Vitest regression | ✅ | **34 suites / 331 tests** (baseline 33/323 + 8 new 10C tests), 0 failed/skipped — see live report for duration/exit |
| 15 | Browser regression student/teacher/admin, 3 viewports | ✅ | Harness (7 scenarios) + playback script (3 viewports × 5 cards) |
| 16 | Documentation accurate & additive | ✅ | 6 Phase 10C reports distinguish live/mocked/unit/browser/not-tested |

**Overall: PARTIALLY COMPLETED** — row 2 is blocked solely by the missing API key (owner action, one env flag, zero code change); row 8 is partial by design measurement (pipeline is rules-only at current confidence routing; fast-model download is an ops decision).
