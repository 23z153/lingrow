# Phase 10D — Ollama Benchmark

## Environment (measured, not assumed)
- RTX 4060 Laptop GPU, 8188 MiB VRAM (nvidia-smi); disk free 20.8 GB; Ollama server online at 127.0.0.1:11434.
- Installed models (`ollama list`): **qwen2.5:3b (1.9 GB)** and deepseek-r1:1.5b (1.1 GB). The configured model (`qwen2.5:3b`) **is installed** — Phase 10C's "not downloaded" note was based on truncated `/api/tags` output and is corrected here. No model was downloaded or changed in 10D: installation was unnecessary (fit: 3B Q4 ≈ 2 GB ≪ 8 GB VRAM, 20.8 GB free disk).

## Live benchmark (forced-uncertain metadata, `classifyVideo useOllama`, pipeline timeout 6000ms unless noted)

| Probe | Model | Total time | Source | englishCategory | Confidence |
|---|---|---|---|---|---|
| Vocabulary | qwen2.5:3b (configured) | 3.35s (cold) | ollama | vocabulary ✅ | 1.00 |
| Grammar | qwen2.5:3b | 0.71s | ollama | grammar ✅ | 1.00 |
| Professional communication | qwen2.5:3b | 0.83s | ollama | professional_communication ✅ | 0.95 |
| Prompt injection (-casino text) | qwen2.5:3b | 0.78s | ollama | vocabulary (model misled) | 1.00 — **but deterministic validation REJECTED** on blocked terms (Phase 10C probe) |
| Slow reasoning model (Phase 10C) | deepseek-r1:1.5b | 42.1s @120s timeout; @6s → rules fallback | rules/ollama | — | — |
| Ollama unreachable | — | 67ms | rules | — | fallback |
| Malformed / invalid-field output (mocked stubs) | stub | ~5ms | rules / validated-clamped | enums rejected, ranges clamped | gates held |

First-token latency is not exposed by the non-streaming `chatCompletion` path; totals above are end-to-end. All configured-model calls completed **within the 6s pipeline timeout** (cold 3.35s).

## Pipeline routing finding
In background cycles, candidates always carry a topic `mainCategory`, so rules confidence is 0.88 ≥ 0.75 and the Ollama branch is **not entered** — background classification is rules-only by routing, not by failure. The Ollama branch engages only for uncategorized/uncertain metadata. This is safe (deterministic first) but means Ollama adds little in the current pipeline shape.

## Recommendation (no silent change made)
Keep: configured `qwen2.5:3b` + 6s timeout — measured fit with large margin. Do **not** switch the configured model to the reasoning 1.5B (42s typical ≫ timeout → permanent fallback). If richer classification is ever wanted, first lower the rules-uncertainty threshold deliberately and re-benchmark; do not raise the timeout blindly. Deterministic validation remains authoritative in all modes (proven rows 4–8 of the Phase 10C matrix, re-verified here).
