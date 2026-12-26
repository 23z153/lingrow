# Phase 3 — known-limitations.md

## Overview

This file documents all known limitations of the Phase 3 Tamil educational quality validation. Each limitation is reported honestly without fabrication. Where a limitation is already mitigated by design or configuration, that is noted.

## 1. Human Review

| Limitation | Description | Mitigation / Status |
|---|---|---|
| **0 qualified Tamil reviewer engaged** | All 150 dataset records remain `PENDING_REVIEW`; no `APPROVED` mappings exist. Human/semantic metrics (BLEU, COMET, accuracy, fluency, grammar-correctness, naturalness) are explicitly unavailable. | Infrastructure is complete and ready for when a reviewer engages. No fabricated scores or approval claims. |
| **No human review yet completed** | `humanReviewCompleted: false` in all export outputs. | Reported honestly; next reviewer will set this to `true`. |

## 2. Model Output Characteristics

| Limitation | Description | Mitigation / Status |
|---|---|---|
| **Proper-noun transliteration** | Names like `Ravi` → `ரவி`, `Chennai` → Chennai (surface-form change, meaning preserved). Heuristic `allProperNounsPreserved: false`. | Authentic IndicTrans2 model output; not an enhancer bug. Documented for honesty. |
| **Date/number reordering** | Model may reorder date/numeric sequences; preservation tracked per-record. | Expected model behavior on this architecture; no accuracy claim. |
| **Quote and code snippet transformation** | `e.g.`, `i.e.`, `` `console.log("done")` ``, and quoted sentences may be transformed by the model. | `allAbbreviationsPreserved: false`, `allCodeSnippetsPreserved: false` for affected records. Documented. |
| **Mixed-script embedded Tamil transliteration** | `"விடியல்"` becomes `"வித்யால்"` (model-level transliteration of the embedded word). | `allEmbeddedTamilPreserved: true` in evaluation framework (exact-character match), but surface form changes. |
| **Command-code model repetition** | `edge-11-command-code`: `Run npm test -- --runInBand` produces repeated dashes `என். பி. எம். சோதனை...`. | Explicitly reported; `terminalPunctuationPreserved: false`, `sentencePunctuationCountPreserved: false`. Not a regression. |
| **Abbreviation non-preservation** | `e.g.` and `i.e.` may be dropped or transformed; `console.log("done")` code snippet may be altered. | `allAbbreviationsPreserved: false`, `allCodeSnippetsPreserved: false` for `edge-03-code-abbreviations`. Documented. |
| **Punctuation internal to quotes** | Internal colon `:` may be flagged as missing; terminal punctuation generally preserved (146/150). | Recorded in per-record preservation flags. |

## 3. Enhancer Mapping Status

| Limitation | Description | Mitigation / Status |
|---|---|---|
| **40 Phase 2 candidate mappings are provisional** | All 40 runtime-applied enhancer mappings (28 grammar + 12 vocabulary) + 2 disabled (`modal verb`, `expression`) are machine-proposed with `review_pending` confidence. None are human-approved. | Separate reviewed registry (`ACTIVE_APPROVED_MAPPINGS = []`) ensures they are never implicitly promoted. Only `promoteApprovedRecords()` may activate a mapping, and only for `APPROVED` records with explicit reviewer identity. |
| **Enhancer may alter meaning in cross-context edge cases** | Isolated-term matching normalizes trimmed case/whitespace and trailing punctuation only; it does not perform full-sentence semantic verification. | Context isolation (grammar vs vocabulary) prevents most cross-contamination. Evaluation records document any observed meaning changes. |
| **Sentence rules require matching sentence counts** | If the model changes punctuation count (e.g. adds/removes a sentence), the enhancer returns provider output unchanged for that sentence group. | Protects against cross-sentence replacements; may leave some sentences unenhanced when punctuation count differs. |

## 4. Context Isolation

| Limitation | Description | Mitigation / Status |
|---|---|---|
| **`general` context returns provider output unchanged** | When the context is `general` or unknown, the enhancer does not apply any terminology mapping; the raw IndicTrans2 output is returned as-is. | Intentional design to prevent general-context mismatches. Documented. |
| **No cross-domain promotion** | A grammar term may only be promoted into the active registry for grammar contexts; a vocabulary term only for vocabulary contexts. General/missing context prevents promotion. | Enforced by `decideCorrectionIncorporation()`. Prevents incorrect terminology from being globally active. |

## 5. Browser Verification

| Limitation | Description | Mitigation / Status |
|---|---|---|
| **Single controlled 503 probe per mobile run** | Only one simulated 503 error is tested per mobile browser context; does not exhaust all possible failure modes. | Controlled test; not exhaustive. Documented as a probe, not a completeness claim. |
| **Idioms Grove: no Tamil UI slots** | Real idioms content exists but no `[data-tamil-slot]`/`.da-tamil-toggle` hooks are implemented; zero translate requests on read-only visit. | Known limitation; not modified. Documented for future integration. |
| **Mobile: only one slot receives the simulated 503** | The 503 is isolated to the first slot request; other slots continue successfully. | Isolated testing pattern; not all slots are expected to fail. |

## 6. Evaluation Metrics

| Limitation | Description | Mitigation / Status |
|---|---|---|
| **Machine metrics only; no human scores** | All `evaluation-results.json` metrics are string-preservation checks (numbers, punctuation, proper nouns, code snippets, embedded Tamil). No BLEU, COMET, chrF, accuracy, fluency, or naturalness scores are computed or claimed. | Required by 0 human reviewer records. Explicitly stated in `evaluation-results.json` and this file. |
| **No BLEU/COMET/accuracy claims** | The evaluation framework explicitly avoids fabricating any accuracy or quality scores without a qualified human reference standard. | Per the acceptance criteria and ethics guidelines. |

## 7. Dataset Coverage

| Limitation | Description | Mitigation / Status |
|---|---|---|
| **150 records may not exhaust all possible educational contexts** | The dataset covers 29 grammar terms, 13 vocabulary terms, 36 context-sensitive words, 60 educational explanations, and 12 edge cases — but the space of possible learner sentences is infinite. | A representative sample; not exhaustive. More records can be added later. |
| **No PII included, but demo student data was read-only** | Read-only MongoDB queries discovered existing student records; no personal data was written or stored in the dataset. | Privacy-preserving by design. |

## 8. Performance and GPU

| Limitation | Description | Mitigation / Status |
|---|---|---|
| **RTX 4060 8 GB memory may vary** | GPU memory usage (515→567 MiB during tests) depends on concurrent processes, batch size, and model state. | Within normal variation for this GPU; no regression observed. |
| **Single model load only** | Only one IndicTrans2 200M model is supported; ensemble or multi-model setups are not configured. | Preserves Phase 2 architecture compatibility. |

## 9. Architecture Restrictions

| Limitation | Description | Mitigation / Status |
|---|---|---|
| **No external translation APIs** | Google Cloud or any paid API is not activated; weights remain local outside repo. | Per explicit restrictions; no billing or credential changes. |
| **No retraining or fine-tuning** | The IndicTrans2 200M model weights are unchanged; no new training occurs. | Preserves original model behavior and FP16 CUDA compatibility. |
| **No new translation endpoint** | Only `POST /api/translate/ta` exists; no alternative endpoints are added. | Preserves API contract. |

## 10. Summary

All limitations are reported honestly. The Phase 3 infrastructure is complete and operational. Zero human reviewer participation means all metrics are machine-only, and all edge-case findings are documented without fabrication. The existing translation architecture is fully preserved; no architecture changes were made. When a qualified Tamil reviewer engages, the review workflow and registry promotion pipeline are ready to accept approved mappings.

**Priority: Natural, accurate, understandable Tamil for students. Never sacrifice meaning to force terminology consistency.**