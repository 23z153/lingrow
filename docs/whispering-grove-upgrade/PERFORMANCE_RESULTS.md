# PERFORMANCE RESULTS — Whispering Grove

## 1. Measured API payloads (live server, 24 expressions)

| Request | Bytes |
|---|---|
| `GET /api/idioms` (full list, legacy shape) | 63,959 |
| `GET /api/idioms?fields=summary` (used by the Grove library) | **7,972** |
| `GET /api/idioms/:id` (sanitized detail) | 2,790 |
| `GET /api/idioms/stats` | 171 |

The summary payload is **87.5% smaller** than the full list (12.5% of its size), because the library only needs expression, type, level, category, base verb, meaning and progress. Details are fetched per expression when opened.

## 2. Frontend optimizations

| Area | Before | After |
|---|---|---|
| Search | Full view re-render + refocus per keystroke | 180 ms debounce; filters in memory; only the grid + count update |
| Filters | Full view re-render | Controls + grid only |
| Event listeners | Re-attached on every full render | Delegated listeners on the root for library actions; per-render binding only inside the player (nodes are replaced, so no duplicates accumulate) |
| Detail fetches | None cached, no cancellation | Per-view `Map` cache; `AbortController` aborts stale detail/review/conversation requests |
| Repeated loads | Each mount refetched everything | In-flight promise dedupe (`loadPromise`) on top of the existing `Api` TTL cache |
| Conversation requests | n/a | Abort previous turn; retry reuses the same draft; no duplicate AI calls |
| DOM size | Large inline-styled hero + full card markup | Compact cards and panels; CSS lives in one stylesheet |

## 3. Live timings observed

- Grove summary + stats load: < 150 ms combined (local MongoDB).
- Stage 2 grading round-trip: ~50–100 ms.
- Stage 3 grading round-trip: ~100 ms.
- Master review round-trip: ~60 ms.
- Grove Conversation (warm local `qwen2.5:3b`, 220-token cap): **~3.0 s** for a full validated evaluation; cold/slow calls end in a clean 504 after the 45 s timeout with a retry state (never a fabricated score).

## 4. What was not measured

No synthetic FPS/long-task benchmark or network throttling was run; improvements above are measured payload sizes, live timings, and structural changes in the code. The 180 ms debounce is a tuned default, not a benchmarked optimum.
