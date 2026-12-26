# Phase 3 — human-review-guide.md

## Purpose

This guide explains the human-review workflow for the `tamil-reference-dataset.json`. It is intended for a qualified Tamil speaker who validates each translation record. No qualified reviewer has yet participated; all 150 records remain `PENDING_REVIEW`.

## 1. Dataset Overview

- **150 records** covering:
  - 29 grammar terminology entries (grammar_terminology)
  - 13 vocabulary terminology entries (vocabulary_terminology)
  - 36 context-sensitive word meanings (context_sensitive_word)
  - 60 educational explanations (educational_explanation)
  - 12 edge/safety cases (edge_case)
- **All records** start with `reviewerStatus: "PENDING_REVIEW"` and `proposedCorrectedTamil: null`.
- **No record** may be auto-marked `APPROVED`. Every status change requires explicit reviewer action.

## 2. Record Fields (required)

| Field | Description | Constraints |
|---|---|---|
| `id` | Unique string identifier (e.g. `grammar-term-01`, `context-subject-3`) | Must be unique within the dataset; immutable. |
| `englishSource` | The English source text that was translated. | Immutable; original IndicTrans2 output. |
| `context` | The translation context (e.g. `grammar_title`, `vocab_meaning`, `general`). | Must be one of the allowed contexts listed in the dataset metadata. |
| `originalIndicTrans2Tamil` | Raw IndicTrans2 output (no enhancer). | Immutable; the baseline translation. |
| `enhancedTamil` | Output after the Node.js `tamilTranslationService` + Phase 2 deterministic enhancer. | Immutable; the enhanced baseline. |
| `proposedCorrectedTamil` | **Tamil correction proposed by the reviewer.** | Null until a reviewer fills it. Must contain Tamil script (`\u0B80-\u0BFF`) if non-null. Must not contain placeholder tokens (`\uE000-\uE001` or `__LG_TERM_\d+__` or `<TERM_\d+>`). |
| `reviewerStatus` | Current review status. | Must be one of: `PENDING_REVIEW`, `APPROVED`, `CORRECTION_REQUIRED`, `REJECTED`, `NEEDS_CONTEXT`. Default: `PENDING_REVIEW`. |
| `reviewerComments` | Free-text explanation of the reviewer's decision. | Required for `APPROVED`, `CORRECTION_REQUIRED`, `REJECTED`, `NEEDS_CONTEXT`. For `PENDING_REVIEW` should be empty or explain what is pending. |
| `meaningPreservationStatus` | Whether the proposed correction preserves the original meaning. | Must be one of: `UNREVIEWED`, `PRESERVED`, `CHANGED`, `UNCERTAIN`. For `PENDING_REVIEW` must be `UNREVIEWED`. For `APPROVED` must be `PRESERVED`. |
| `terminologyStatus` | Whether the proposed correction is terminology-correct. | Must be one of: `UNREVIEWED`, `CORRECT`, `NEEDS_CORRECTION`, `AMBIGUOUS`. For `PENDING_REVIEW` must be `UNREVIEWED`. For `APPROVED` must be `CORRECT` or `NEEDS_CORRECTION`. |
| `confidence` | Reviewer's confidence in the proposed correction (0.0 to 1.0), or null. | Null for `PENDING_REVIEW`. Number between 0 and 1 for other statuses. |
| `uncertainty` | Reviewer's textual description of uncertainty, or null. | Must be a string or null. For `APPROVED` should typically be empty/absent (reviewer is confident). For other statuses may describe why. |
| `reviewedBy` | Reviewer's name/identifier. | Required for all statuses except `PENDING_REVIEW`. Must be at least 2 characters. |
| `reviewedAt` | ISO-8601 timestamp of when the review was completed. | Required for all statuses except `PENDING_REVIEW`. Must be a valid ISO timestamp. |

## 3. Reviewer Status Workflow

### PENDING_REVIEW (default, initial state)

- `proposedCorrectedTamil: null`
- `meaningPreservationStatus: "UNREVIEWED"`
- `terminologyStatus: "UNREVIEWED"`
- `confidence: null`
- `uncertainty: ""` (empty string acceptable)
- `reviewedBy: null`
- `reviewedAt: null`
- `reviewerComments: ""` (empty acceptable; should explain what is pending)

**Transition out of PENDING_REVIEW:** Reviewer must set `reviewerStatus` to another value, fill `reviewedBy` and `reviewedAt`, and either:
  - Set `proposedCorrectedTamil` with a valid Tamil correction (for `APPROVED` or `CORRECTION_REQUIRED`), or
  - Set `meaningPreservationStatus` and `terminologyStatus` to reflect the decision (for `REJECTED` or `NEEDS_CONTEXT`).

### APPROVED

- `proposedCorrectedTamil` must be a non-empty Tamil string (contains `\u0B80-\u0BFF` characters).
- `proposedCorrectedTamil` must not contain placeholder tokens (`\uE000`, `\uE001`, `__LG_TERM_\d+__`, `<TERM_\d+>`).
- `meaningPreservationStatus: "PRESERVED"` (mandatory).
- `terminologyStatus: "CORRECT"` or `"NEEDS_CORRECTION"` (mandatory).
  - If `terminologyStatus: "CORRECT"`: `proposedCorrectedTamil` must equal `enhancedTamil.trim()` (exact match).
  - If `terminologyStatus: "NEEDS_CORRECTION"`: `proposedCorrectedTamil` must be different from `enhancedTamil.trim()` (a genuine correction).
- `reviewedBy`: at least 2 characters (reviewer name/identifier).
- `reviewedAt`: valid ISO-8601 timestamp.
- `reviewerComments`: required, explaining why the correction is approved.

**Transition:** After APPROVED, the record may be incorporated into the active reviewed registry via `decideCorrectionIncorporation()` + `promoteApprovedRecords()`. Only isolated grammar/vocabulary terms matching their domain-specific context are promoted; sentence/explanation corrections become `NON_GLOSSARY_CORRECTION`.

### CORRECTION_REQUIRED

- `proposedCorrectedTamil` may be present or absent.
- `meaningPreservationStatus` must not be `UNREVIEWED` (must be `CHANGED` or `UNCERTAIN`).
- `terminologyStatus: "NEEDS_CORRECTION"` (mandatory).
- `reviewedBy` and `reviewedAt` required.
- `reviewerComments`: required, explaining what correction is needed and why.

**Transition:** The record stays pending until a later reviewer revisits it, or the correction is incorporated through the formal pathway.

### REJECTED

- `proposedCorrectedTamil`: if present, it must be a valid Tamil string without placeholders; if absent, that is acceptable.
- `meaningPreservationStatus` must not be `UNREVIEWED` (must be `CHANGED` or `UNCERTAIN`).
- `terminologyStatus: "AMBIGUOUS"` or another non-UNREVIEWED status (mandatory).
- `reviewedBy` and `reviewedAt` required.
- `reviewerComments`: required, explaining why the translation was rejected.

**Transition:** Record stays in the dataset; may be revisited later. No promotion to active registry.

### NEEDS_CONTEXT

- `proposedCorrectedTamil`: may be present or absent.
- `meaningPreservationStatus` must not be `UNREVIEWED` (must be `CHANGED` or `UNCERTAIN`).
- `terminologyStatus: "AMBIGUOUS"` (mandatory) — the term is ambiguous without more context.
- `reviewedBy` and `reviewedAt` required.
- `reviewerComments`: required, explaining what additional context is needed.

**Transition:** Record stays pending until more context is available or a reviewer revisits it.

## 4. Meaning-Preservation Guidelines

A proposed correction **preserves meaning** if:

1. The Tamil output communicates the same grammatical concept as the original IndicTrans2 output.
2. No essential information is lost (e.g. sentence function, grammatical role, vocabulary sense).
3. The correction does not introduce a different meaning or unintended interpretation.
4. Numbers, dates, proper nouns, and punctuation are preserved as observed in the original output (the enhancer already handles these; the reviewer only needs to verify).

**Do not mark `meaningPreservationStatus: "PRESERVED"` if you are not confident the meaning is preserved.**

**Do not mark `meaningPreservationStatus: "CHANGED"` unless you have confirmed the meaning genuinely differs from the original.**

## 5. Terminology Guidelines

A proposed correction is **terminology-correct** if:

1. The Tamil term is the standard/accepted word for the given grammatical or vocabulary concept in the given context.
2. The term is appropriate for the registered context (e.g. a grammar term should have a grammar context, not a vocabulary context).
3. The term does not clash with other established terms for the same concept.
4. The term is in valid Tamil script.

**For `APPROVED` with `terminologyStatus: "CORRECT"`:** the proposed Tamil must be a correct standard term for the concept in the given context.

**For `APPROVED` with `terminologyStatus: "NEEDS_CORRECTION"`:** the proposed Tamil is an improvement over the enhancer output but is not yet the established standard, or it is correct only in a specific sub-context.

## 6. Export / Import

### 6.1 JSON Export

The CLI `review-export-import.js export-json` produces a JSON sheet with all record fields preserved verbatim. Original `originalIndicTrans2Tamil` and `enhancedTamil` are always preserved, even after reviewer edits.

### 6.2 CSV Export

The CLI `review-export-import.js export-csv` produces a CSV with columns defined by `CSV_COLUMNS`:
```
id, category, englishSource, context, originalIndicTrans2Tamil, enhancedTamil, proposedCorrectedTamil, reviewerStatus, reviewerComments, meaningPreservationStatus, terminologyStatus, confidence, uncertainty, reviewedBy, reviewedAt, requiresHumanReview
```

Tamil text is properly escaped by the CSV writer.

### 6.3 JSON Import

`review-export-import.js import-json <dataset> <review.json> <out-dataset.json>`

Validates:
- Every record ID must exist in the reference dataset (immutable provenance/output fields).
- Immutable fields (`englishSource`, `context`, `originalIndicTrans2Tamil`, `enhancedTamil`) must not change.
- `reviewerStatus` must be a valid enum value.
- For `APPROVED`: `proposedCorrectedTamil` must contain Tamil script, no placeholders, `meaningPreservationStatus=PRESERVED`, `terminologyStatus` in `{CORRECT, NEEDS_CORRECTION}`, `reviewedBy` ≥ 2 chars, `reviewedAt` valid ISO timestamp.
- For non-pending statuses: `reviewedBy` and `reviewedAt` are mandatory.
- Immutable-field tampering, unknown IDs, invalid contexts, and duplicate IDs are rejected with a `ReviewImportError`.

**Never auto-approves.** No record is marked `APPROVED` unless all mandatory fields are present and valid.

### 6.4 CSV Import

`review-export-import.js import-csv <dataset> <review.csv> <out-dataset.json>`

Same validation as JSON import, but reads the CSV format. The first row must be the header matching `CSV_COLUMNS`. Extra columns are tolerated; missing columns use defaults.

### 6.5 Incorporation Preview

`review-export-import.js incorporation-preview <dataset>`

Runs `decideCorrectionIncorporation()` on every record and reports:
- `humanApprovedPromotable`: count of records that would be promoted (0 until a reviewer sets APPROVED).
- `pendingOrUnchanged`: count that stay pending/unchanged.
- `conflicts`: any mapping conflicts.
- `nonGlossaryCorrections`: corrections routed outside the glossary.
- `activeMappings`: currently active (empty until promotion).
- `decisions`: per-record decision path.

**Current output (0 human reviews):** `humanApprovedPromotable: 0`, `pendingOrUnchanged: 150`.

## 7. Do's and Don'ts

### Do

- Set `reviewerStatus` to one of the five permitted values only.
- Fill `reviewedBy` and `reviewedAt` whenever `reviewerStatus` is not `PENDING_REVIEW`.
- Set `proposedCorrectedTamil` to a Tamil string containing `[\u0B80-\u0BFF]` characters when approving.
- Ensure `proposedCorrectedTamil` has no `\uE000`, `\uE001`, `__LG_TERM_\d+__`, or `<TERM_\d+>` tokens.
- Set `meaningPreservationStatus: "PRESERVED"` only when you are confident the meaning is preserved.
- Set `terminologyStatus: "CORRECT"` only when the proposed Tamil is a correct standard term for the concept in the given context (and equals `enhancedTamil.trim()` if `CORRECT`).
- Set `terminologyStatus: "NEEDS_CORRECTION"` when the proposed Tamil is a genuine improvement but not yet the standard, or is correct only in a sub-context.
- Use `REJECTED` when the translation should not be used as-is; provide `reviewerComments`.
- Use `NEEDS_CONTEXT` when the term is ambiguous without more context; specify what context is needed in `reviewerComments`.
- Run `review-export-import.js incorporation-preview` after making changes to see the promotion impact.
- Run `review-export-import.js status` to validate the dataset after edits.

### Don't

- Auto-mark any record as `APPROVED` without all mandatory fields.
- Invent Tamil corrections that were not observed in the review process.
- Claim that an AI-generated translation was "human-reviewed" when it was not.
- Set `meaningPreservationStatus: "PRESERVED"` unless you have verified the meaning is preserved.
- Set `terminologyStatus: "CORRECT"` unless the proposed Tamil is a correct standard term (and matches `enhancedTamil.trim()` if `CORRECT`).
- Set `proposedCorrectedTamil` containing placeholder tokens (`\uE000`, `\uE001`, `__LG_TERM_\d+__`, `<TERM_\d+>`).
- Leave `reviewerComments` empty for non-pending statuses — it is mandatory.
- Leave `reviewedBy` or `reviewedAt` blank for non-pending statuses — they are mandatory.
- Modify `englishSource`, `context`, `originalIndicTrans2Tamil`, or `enhancedTamil` — these are immutable.
- Promote records to the active reviewed registry manually — only the incorporation pipeline (`decideCorrectionIncorporation()` + `promoteApprovedRecords()`) may do this, and only for APPROVED isolated-term records.

## 8. Current Status (as of Phase 3 completion)

| Status | Count |
|---|---|
| `PENDING_REVIEW` | 150 |
| `APPROVED` | 0 |
| `CORRECTION_REQUIRED` | 0 |
| `REJECTED` | 0 |
| `NEEDS_CONTEXT` | 0 |
| Human-approved active registry mappings | 0 |
| Records with `meaningPreservationStatus: "PRESERVED"` | 0 (all UNREVIEWED) |
| Records with `terminologyStatus: "CORRECT"` | 0 (all UNREVIEWED) |
| `humanReviewCompleted` | false |

**Next step:** A qualified Tamil speaker should review records, set appropriate statuses, and submit corrections. The infrastructure is ready; no record needs to remain indefinitely `PENDING_REVIEW` if a reviewer engages.