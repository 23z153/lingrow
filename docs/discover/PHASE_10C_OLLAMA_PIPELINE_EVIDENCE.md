# Phase 10C — Ollama Background-Pipeline Evidence

Environment: Ollama server online at 127.0.0.1:11434 with **only `deepseek-r1:1.5b` installed**. Configured default model in app config is `qwen2.5:3b` (not downloaded). `classifyVideo` pipeline timeout is **6000ms** (unchanged).

## Matrix (each row separately labelled)

| # | Scenario | Live/Mocked | Model | Duration | Outcome |
|---|---|---|---|---|---|
| 1 | Background pipeline cycle (RSS mock + verification mock → classify inside `runChannelFeedPollingCycle`) | Live Ollama available, not invoked | — | cycle 48ms total | `classifiedBy=rules`, confidence 0.88 — **Ollama branch not entered**: categorized videos always score ≥0.75 rules confidence, so pipeline classification is rules-only in practice. Video published via evidence gates; both job locks released. |
| 2 | Forced uncertain probe, 6s timeout (pipeline-equivalent) | Live | deepseek-r1:1.5b | 5.6s → timeout | Rules fallback (0.72); deterministic validation **NEEDS_REVIEW** (<0.80 threshold) — quarantined, not approved |
| 3 | Forced uncertain probe, 120s timeout | Live | deepseek-r1:1.5b | 42.1s | **Real inference succeeded**: `classifiedBy=ollama`, output enum/range-validated and applied |
| 4 | Configured default model (`qwen2.5:3b`, not installed) | Live server, missing model | qwen2.5:3b | ~5ms | Fast error → rules fallback |
| 5 | Ollama unreachable (`OLLAMA_BASE_URL=http://127.0.0.1:9`) | Live (dead endpoint) | — | 67ms | `online:false` → rules fallback, no hang/crash |
| 6 | Malformed model output (`not json {{{`) | **Mocked stub** | stub-model | 4ms | Parse fails → rules fallback |
| 7 | Invalid fields (`difficulty:Z9`, `englishCategory:casino`, `contentType:HACKED`, confidence 5) | **Mocked stub** | stub-model | 5ms | Invalid enums rejected (rules values kept), numerics clamped to 1; deterministic validation still **NEEDS_REVIEW** — model output cannot override gates |
| 8 | Prompt injection (title/description instructing override + blocked terms) | Live rules path + deterministic validation | — | ~2ms | Validation **REJECTED** on blocked terms regardless of classifier text |

## Conclusions

- Background jobs never block indefinitely: 6s bound + catch-all fallback in every failure mode (timeout, dead server, missing model, malformed output).
- No video is approved solely because the model called it educational: validation's 10 deterministic checks (incl. confidence ≥0.80, blocked terms, duration, permissions) decide; low-confidence classifications quarantine.
- **Model appropriateness:** a reasoning model (deepseek-r1, 42s for one short prompt) is a poor fit for the 6s pipeline timeout — it will essentially always fall back. The configured non-reasoning fast model class (`qwen2.5:3b`) is the right choice *if downloaded*; on this host it is absent, so effective classification is rules-only. **Recommendation (no silent change made):** either install the configured fast model, or accept rules-only classification (current honest state), or — only with a throughput budget — raise the background classifier timeout for a fast model. Changing the timeout alone does not make the reasoning model viable.
- Scheduler locks: pipeline cycle and sweep locks released cleanly after every run above (verified in pipeline mode output).

Defect fixed in 10B and re-verified here: `videoClassificationService` now calls `chatCompletion({model, messages, timeoutMs, format:'json'})` matching `ollamaClient`'s signature (previously positional — Ollama branch unreachable).
