# Phase 12 — Test Evidence

## Baselines & finals (exact)
| Run | Suites | Tests | Failed | Skipped | Duration | Exit |
|---|---|---|---|---|---|---|
| Phase 11 final (reported) | 36 | 338 | 0 | 0 | 358.42s | 0 |
| Phase 12 baseline (this phase, pre-change) | 36 | 341 | 0 | 0 | 356.22s | 0 |
| Focused Phase 12 regression (`phase12Regression`) | 1 file | 17 | 0 | 0 | 7.37s | 0 |
| **Final full suite** | **37** | **358** | **0** | **0** | **366.77s** | **0** |
| Staging harness (45 checks, final tree) | — | 45/45 | 0 | — | 136.9s | 0 |

Arithmetic: 341 baseline (338 Phase 11 + 3 live-verification regression tests) + 17 Phase 12 routing/accessibility tests = **358**; suites 36 + 1 new file = **37**.

## Live (non-mocked) evidence this phase
- Intent routing bench: 10/14 → **14/14** (same phrase set, `classifyIntent` direct).
- Tutor live: correction phrase now answered correctly via draft+verifier (1.8s); follow-up context correct (1.3s); injection refused (0.7s).
- Ollama benchmark: configured `qwen2.5:3b` 0.7–3.4s/classification (live server, installed model); deepseek-r1 42.1s @120s / fallback @6s (Phase 10C, methodology retained).
- Error-handling subprocess probes: CastError → survives; generic rejection → controlled shutdown exit 1 (log-verified).
- Accessibility: static scan 39 unlabeled → **0 unlabeled** after fix (87 labels); browser a11y probes (Phase 11 run) retained.
- Performance: 20-sample endpoint timings (median/p95/max) in PHASE_12_PERFORMANCE_REPORT.md.

## Mocked evidence (labelled)
Data-API failure modes and malformed/invalid model-output rows are mocked/stubbed and never presented as live (Phase 10C matrix retained).
