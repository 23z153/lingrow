# Phase 12 — Performance Report (repeatable samples)

Environment: local production-mode server (ephemeral MMS MongoDB), Node 22, Windows workstation + RTX 4060. 20 samples per endpoint, sequential fetch timing (includes loopback HTTP).

| Endpoint | n | Median | p95 | Max | Errors |
|---|---|---|---|---|---|
| GET /api/readiness | 20 | 1ms | 3ms | 3ms | 0 |
| GET /api/health | 20 | 48ms | 69ms | 69ms | 0 |
| GET /api/auth/me | 20 | 2ms | 3ms | 3ms | 0 |
| GET /api/progress/me | 20 | 5ms | 8ms | 8ms | 0 |
| GET /api/tutor/history | 20 | 4ms | 5ms | 5ms | 0 |
| GET /api/v1/discover/feed?limit=8 | 20 | 6ms | 43ms | 43ms | 0 |
| GET / (index) | 20 | 1ms | 4ms | 4ms | 0 |

Subjective first-call effects (Ollama tag probe inflates early `/api/health` to ~0.6–1s) are amortized by the client model cache (30s TTL in `ollamaClient`).

## AI latency (measured)
- Rules classification: <10ms. Configured `qwen2.5:3b`: 0.7–3.4s per classification (fits 6s pipeline bound).
- Tutor live turns: fast lane 0.7–1.9s; draft+verifier lane 1.3–4.7s; one 49s slow-path observation (Phase 11 probe, model-load/queueing) — timeouts/fallbacks bound worst cases.
- Browser login→dashboard: 1.66–1.95s locally (static JS ~390KB uncompressed across views files is the main cost; no bundler/minifier in stack — documented candidate, not changed).

## Reliability observations
No errors in 140 timed requests; no duplicate feed items or duplicate XP in functional tests; workers idle-normal during suites (one historical hang was environmental, diagnosed in Phase 10C). No memory-growth measurement series was taken — not claimed. No optimizations were made this phase; numbers above are baselines for future before/after comparisons.
