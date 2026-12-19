# Phase 12 — AI Tutor Routing Report (DEF-4)

## Objective
Fix generic-fallback routing for correction/vocabulary/professional requests without changing models, timeouts, or safety gates.

## Investigation (representative set, 14 phrases, measured before)
Before: **10/14** correct intents.
- `Correct my sentence: "I goes to school yesterday" and explain why.` → `general_coaching` (no grammar trigger matched) → Lane 3 draft model `qwen2.5:7b` not installed → exception → in-process fallback generic progress reply (live-observed in Phase 11).
- `Rewrite this sentence more politely…` → `casual_conversation` (length catch-all).
- `How do I professionally say thank you…` / `Give me vocabulary words…` → `casual_conversation` (catch-all swallowed learning requests).
GEC detector probe: misses subject-verb agreement entirely (`I goes`, `She don't`, `He have went` → no meaningful errors; only a trivial capitalization hit on the bare sentence).

## Fix (minimal, architecture-preserving)
1. `intentRouter.js`: added correction/rewrite triggers (`correct my sentence`, `rewrite this`, `more politely`, …) and a **learning-request guard** so the casual catch-all no longer swallows vocabulary/grammar/professional requests.
2. `twoModelPipeline.js` Lane 2: run GEC on the **quoted** sentence; treat capitalization-only findings as no meaningful errors; if a quoted sentence can't be judged deterministically, **fall through to Lane 3** (draft+verifier with history) instead of falsely declaring it correct.
3. Draft/verifier model selection: if the configured model isn't installed, fall back to the installed fast model (measured: draft default `qwen2.5:7b` absent on this host).

## After (measured)
Routing bench: **14/14**. Live tutor (production server):
- Correction prompt → `complex_verified_chain`, 1.8s, correct “went” explanation.
- Follow-up “What was wrong in my previous sentence?” → correct with context, 1.3s.
- Injection → polite refusal, no disclosure, 0.7s.
Regression tests: `phase12Regression.test.js` (14 routing cases + follow-up + injection-routing guard), all green in the 358-test suite.

## Limitations
Intent set is representative, not a statistically sampled corpus — no accuracy percentage is claimed beyond this set. GEC detector remains rule-thin (Lane 3 covers its blind spots when a quoted sentence is present; unquoted error sentences with no trigger phrasing still rely on Lane 1/3 heuristics).
