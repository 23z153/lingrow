# Phase 3 — review-import-export-guide.md

## Purpose

This guide documents the reviewer export and import tooling for the `tamil-reference-dataset.json`. It is intended for anyone who needs to export reviewer corrections as JSON/CSV, import validated corrections, or preview how corrections would be incorporated into the active reviewed registry.

The tool is `docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/review-export-import.js`. All commands are run from the repository root.

## 1. CLI Commands

### 1.1 `review-export-import.js status [dataset]`

Reports the current state of the reference dataset: record count, status counts, validation errors, and whether human review is complete.

**Usage:**
```bash
node review-export-import.js status [dataset]
```

**Parameters:**
- `dataset` — Path to the dataset JSON file. Defaults to `docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/tamil-reference-dataset.json`.

**Output:**
```json
{
  "dataset": "tamil-reference-dataset.json",
  "recordCount": 150,
  "statusCounts": {
    "PENDING_REVIEW": 150,
    "APPROVED": 0,
    "CORRECTION_REQUIRED": 0,
    "REJECTED": 0,
    "NEEDS_CONTEXT": 0
  },
  "validationErrorCount": 0,
  "validationErrors": [],
  "humanReviewCompleted": false
}
```

**Validation performed:**
- Duplicate ID check.
- `validateReferenceRecord()` on every record (immutable fields, required fields, status enum).
- `validateReviewerFields()` on every record (PENDING_REVIEW constraints, APPROVED constraints).
- Reports `humanReviewCompleted: true` only if `APPROVED > 0`.

**Exit code:** 0 if validation passes; 1 if validation errors exist.

---

### 1.2 `review-export-import.js export-json [dataset] [out.json]`

Exports all records as a JSON review sheet, preserving original `originalIndicTrans2Tamil` and `enhancedTamil` verbatim.

**Usage:**
```bash
node review-export-import.js export-json [dataset] [out.json]
```

**Parameters:**
- `dataset` — Path to the reference dataset. Defaults to the default dataset path.
- `out.json` — Output file path. Defaults to `tamil-reference-review.json` in the same directory as the script.

**Output:** A JSON file with `metadata` and `records` fields. The metadata includes `title`, `formatVersion`, `exportedAt`, `reviewStatusEnum`, `meaningPreservationStatusEnum`, `terminologyStatusEnum`, and `statusCounts`. No records are auto-marked `APPROVED`.

**Example:**
```bash
node review-export-import.js export-json docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/tamil-reference-dataset.json /tmp/review-sheet.json
```
Exported JSON review sheet (150 records) -> /tmp/review-sheet.json

---

### 1.3 `review-export-import.js export-csv [dataset] [out.csv]`

Exports all records as a CSV review sheet. The first row is the header (`CSV_COLUMNS`). Tamil text is properly escaped.

**Usage:**
```bash
node review-export-import.js export-csv [dataset] [out.csv]
```

**Parameters:**
- `dataset` — Path to the reference dataset. Defaults to the default dataset path.
- `out.csv` — Output file path. Defaults to `tamil-reference-review.csv` in the same directory as the script.

**CSV_COLUMNS (header row):**
```
id, category, englishSource, context, originalIndicTrans2Tamil, enhancedTamil, proposedCorrectedTamil, reviewerStatus, reviewerComments, meaningPreservationStatus, terminologyStatus, confidence, uncertainty, reviewedBy, reviewedAt, requiresHumanReview
```

**Example:**
```bash
node review-export-import.js export-csv docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/tamil-reference-dataset.json /tmp/review-sheet.csv
```
Exported CSV review sheet (150 records) -> /tmp/review-sheet.csv

---

### 1.4 `review-export-import.js import-json <dataset> <review.json> <out-dataset.json>`

Imports reviewer corrections from a JSON file into the reference dataset. Validates every record before merging.

**Usage:**
```bash
node review-export-import.js import-json <dataset> <review.json> <out-dataset.json>
```

**Parameters:**
- `dataset` — Path to the reference dataset (existing).
- `review.json` — Path to the JSON file containing reviewer corrections.
- `out-dataset.json` — Path for the output dataset file (with any approved corrections merged in).

**Validation performed:**
- Every imported record ID must exist in the existing reference dataset (immutable provenance/output fields).
- Immutable fields (`englishSource`, `context`, `originalIndicTrans2Tamil`, `enhancedTamil`) must not change between imported and existing record.
- `reviewerStatus` must be one of: `PENDING_REVIEW`, `APPROVED`, `CORRECTION_REQUIRED`, `REJECTED`, `NEEDS_CONTEXT`.
- For `APPROVED` status: `proposedCorrectedTamil` must contain Tamil script (`[\u0B80-\u0BFF]`), must not contain placeholder tokens (`\uE000`, `\uE001`, `__LG_TERM_\d+__`, `<TERM_\d+>`), `meaningPreservationStatus` must be `PRESERVED`, `terminologyStatus` must be `CORRECT` or `NEEDS_CORRECTION`, `reviewedBy` must be at least 2 characters, `reviewedAt` must be a valid ISO-8601 timestamp.
- For non-pending statuses (`APPROVED`, `CORRECTION_REQUIRED`, `REJECTED`, `NEEDS_CONTEXT`): `reviewedBy` and `reviewedAt` are mandatory.
- `proposedCorrectedTamil` is normalized via `normalizeProposedTamil()` (trimmed; null if empty/whitespace-only).
- Immutable-field tampering, unknown IDs, invalid contexts, and duplicate IDs in the import are rejected with a `ReviewImportError`.

**Output:** The merged dataset is written to `out-dataset.json`. Records unchanged by the import keep their original values. Only records where reviewer fields differ from the existing record are flagged as `changedIds`.

**Example:**
```bash
node review-export-import.js import-json docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/tamil-reference-dataset.json /tmp/one-approved.json /tmp/dataset-after-import.json
```
Output:
```json
{
  "output": "/tmp/dataset-after-import.json",
  "changedCount": 1,
  "changedIds": ["grammar-term-01"],
  "statusCounts": {
    "PENDING_REVIEW": 149,
    "APPROVED": 1,
    "CORRECTION_REQUIRED": 0,
    "REJECTED": 0,
    "NEEDS_CONTEXT": 0
  },
  "validationErrorCount": 0,
  "validationErrors": []
}
```

**Never auto-approves.** If any validation error exists, the import aborts and throws `ReviewImportError`.

---

### 1.5 `review-export-import.js import-csv <dataset> <review.csv> <out-dataset.json>`

Same as `import-json`, but reads a CSV file instead of JSON. The first row of the CSV must be the header matching `CSV_COLUMNS`. Extra columns are tolerated; missing columns use defaults.

**Usage:**
```bash
node review-export-import.js import-csv <dataset> <review.csv> <out-dataset.json>
```

**Parameters:**
- `dataset` — Path to the reference dataset (existing).
- `review.csv` — Path to the CSV file containing reviewer corrections.
- `out-dataset.json` — Path for the output dataset file.

**Example:**
```bash
node review-export-import.js import-csv docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/tamil-reference-dataset.json /tmp/review-sheet.csv /tmp/dataset-after-csv-import.json
```

**Validation is identical to `import-json`**; the only difference is the input format.

---

### 1.6 `review-export-import.js incorporation-preview [dataset]`

Runs `decideCorrectionIncorporation()` on every record and reports the promotion pathway for each. This is the preview step before any actual incorporation.

**Usage:**
```bash
node review-export-import.js incorporation-preview [dataset]
```

**Parameters:**
- `dataset` — Path to the reference dataset. Defaults to the default dataset path.

**Output:**
```json
{
  "humanApprovedPromotable": 0,
  "pendingOrUnchanged": 150,
  "conflicts": [],
  "nonGlossaryCorrections": [],
  "activeMappings": [],
  "decisions": [
    {
      "recordId": "grammar-term-01",
      "reviewerStatus": "PENDING_REVIEW",
      "englishSource": "Subject",
      "context": "grammar_title",
      "action": "NO_PROMOTION",
      "strategy": "PENDING_OR_NON_APPROVED",
      "reason": "reviewerStatus=PENDING_REVIEW; keep pending/unchanged until a human reviewer approves",
      "mapping": null
    }
    /* ... one entry per record ... */
  ]
}
```

**Key fields:**
- `humanApprovedPromotable`: count of records that would be promoted to the active reviewed registry (0 until a reviewer sets `APPROVED` with all mandatory fields).
- `pendingOrUnchanged`: count of records that stay pending or unchanged.
- `conflicts`: any mapping conflicts detected.
- `nonGlossaryCorrections`: corrections routed outside the glossary (sentence/explanation corrections, non-isolated terms).
- `activeMappings`: currently active reviewed mappings (empty until promotion).
- `decisions`: per-record decision path.

**Current output (0 human reviews):** `humanApprovedPromotable: 0`, `pendingOrUnchanged: 150`.

**Example:**
```bash
node review-export-import.js incorporation-preview docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/tamil-reference-dataset.json
```

---

## 2. Validation Rules Summary

| Status | Required Fields | Constraints |
|---|---|---|
| `PENDING_REVIEW` | `reviewedBy: null`, `reviewedAt: null`, `proposedCorrectedTamil: null`, `meaningPreservationStatus: "UNREVIEWED"`, `terminologyStatus: "UNREVIEWED"` | No `reviewedBy`/`reviewedAt`; no `proposedCorrectedTamil` |
| `APPROVED` | `reviewedBy` (≥2 chars), `reviewedAt` (ISO), `proposedCorrectedTamil` (Tamil script, no placeholders), `meaningPreservationStatus: "PRESERVED"`, `terminologyStatus: "CORRECT"` or `"NEEDS_CORRECTION"` | If `CORRECT`: `proposedCorrectedTamil` must equal `enhancedTamil.trim()`. If `NEEDS_CORRECTION`: `proposedCorrectedTamil` must differ from `enhancedTamil.trim()`. |
| `CORRECTION_REQUIRED` | `reviewedBy`, `reviewedAt`, `meaningPreservationStatus` not `UNREVIEWED`, `terminologyStatus: "NEEDS_CORRECTION"` | `proposedCorrectedTamil` optional; if present, must be valid Tamil without placeholders. |
| `REJECTED` | `reviewedBy`, `reviewedAt`, `terminologyStatus` not `UNREVIEWED` (e.g. `AMBIGUOUS`) | `proposedCorrectedTamil` optional; if present, must be valid Tamil without placeholders. |
| `NEEDS_CONTEXT` | `reviewedBy`, `reviewedAt`, `terminologyStatus: "AMBIGUOUS"` | `proposedCorrectedTamil` optional. |

**Immutable fields** (always preserved from the original record, never overridden by import):
- `englishSource`
- `context`
- `originalIndicTrans2Tamil`
- `enhancedTamil`

**Reviewer fields** (may be overwritten by import if valid):
- `proposedCorrectedTamil`
- `reviewerStatus`
- `reviewerComments`
- `meaningPreservationStatus`
- `terminologyStatus`
- `confidence`
- `uncertainty`
- `reviewedBy`
- `reviewedAt`
- `requiresHumanReview`

---

## 3. Worked Example: Approving One Record

### Step 1: Export the dataset (to preserve originals)

```bash
node review-export-import.js export-json > /tmp/before-export.json
```

### Step 2: Modify the exported JSON

Set record `grammar-term-01` to `APPROVED` with a valid Tamil correction:

```json
{
  "id": "grammar-term-01",
  "category": "grammar_terminology",
  "subcategory": "grammar_term",
  "label": "Subject",
  "englishSource": "Subject",
  "context": "grammar_title",
  "originalIndicTrans2Tamil": "பொருள்",
  "enhancedTamil": "எழுவாய்",
  "proposedCorrectedTamil": "எழுவாய்",
  "reviewerStatus": "APPROVED",
  "reviewerComments": "Standard grammar term; meaning preserved.",
  "meaningPreservationStatus": "PRESERVED",
  "terminologyStatus": "CORRECT",
  "confidence": 0.95,
  "uncertainty": "",
  "reviewedBy": "Tamil Reviewer Alpha",
  "reviewedAt": "2026-12-26T10:00:00.000Z",
  "requiresHumanReview": true
}
```

### Step 3: Import the correction

```bash
node review-export-import.js import-json \
  docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/tamil-reference-dataset.json \
  /tmp/one-approved.json \
  /tmp/dataset-after-import.json
```

**Expected output:**
```
Exported JSON review sheet (150 records) -> /tmp/one-approved.json
{
  "output": "/tmp/dataset-after-import.json",
  "changedCount": 1,
  "changedIds": ["grammar-term-01"],
  "statusCounts": {
    "PENDING_REVIEW": 149,
    "APPROVED": 1,
    "CORRECTION_REQUIRED": 0,
    "REJECTED": 0,
    "NEEDS_CONTEXT": 0
  },
  "validationErrorCount": 0,
  "validationErrors": []
}
```

### Step 4: Check the incorporation preview

```bash
node review-export-import.js incorporation-preview \
  docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/tamil-reference-dataset.json
```

**Expected output:**
```
{
  "humanApprovedPromotable": 1,
  "pendingOrUnchanged": 149,
  "conflicts": [],
  "nonGlossaryCorrections": [],
  "activeMappings": [
    {
      "id": "reviewed:grammar-term-01",
      "sourceText": "Subject",
      "normalizedSource": "subject",
      "tamil": "எழுவாய்",
      "contexts": ["grammar_title"],
      "domain": "grammar",
      "status": "APPROVED",
      "humanApproved": true,
      "approvedBy": "Tamil Reviewer Alpha",
      "approvedAt": "2026-12-26T10:00:00.000Z",
      "sourceRecordId": "grammar-term-01"
    }
  ],
  "decisions": [
    {
      "recordId": "grammar-term-01",
      "reviewerStatus": "APPROVED",
      "englishSource": "Subject",
      "context": "grammar_title",
      "action": "PROMOTE_TO_ACTIVE_REGISTRY",
      "strategy": "GLOSSARY_MAPPING",
      "reason": "Human-approved context-specific isolated term with preserved meaning; safe to promote.",
      "mapping": {
        "id": "reviewed:grammar-term-01",
        "sourceText": "Subject",
        "normalizedSource": "subject",
        "tamil": "எழுவாய்",
        "contexts": ["grammar_title"],
        "domain": "grammar",
        "status": "APPROVED",
        "humanApproved": true,
        "approvedBy": "Tamil Reviewer Alpha",
        "approvedAt": "2026-12-26T10:00:00.000Z",
        "sourceRecordId": "grammar-term-01"
      }
    }
  ]
}
```

### Step 5: Verify the dataset status

```bash
node review-export-import.js status /tmp/dataset-after-import.json
```

**Expected output:**
```
{
  "dataset": "tamil-reference-dataset.json",
  "recordCount": 150,
  "statusCounts": {
    "PENDING_REVIEW": 149,
    "APPROVED": 1,
    "CORRECTION_REQUIRED": 0,
    "REJECTED": 0,
    "NEEDS_CONTEXT": 0
  },
  "validationErrorCount": 0,
  "validationErrors": [],
  "humanReviewCompleted": true
}
```

---

## 4. Do's and Don'ts

### Do

- Always export the dataset before making changes (`export-json`).
- Validate imported records by running `status` after import.
- Use `incorporation-preview` after making changes to see the promotion impact.
- Set `reviewerStatus` to one of the five permitted values only.
- Fill `reviewedBy` and `reviewedAt` for all non-pending statuses.
- Ensure `proposedCorrectedTamil` contains Tamil script and no placeholder tokens for `APPROVED`.
- Set `meaningPreservationStatus: "PRESERVED"` only when meaning is preserved.
- Set `terminologyStatus: "CORRECT"` only when the proposed Tamil is a correct standard term (and matches `enhancedTamil.trim()` if `CORRECT`).
- Run `status` to validate the dataset after any edits.

### Don't

- Auto-mark any record as `APPROVED` without all mandatory fields.
- Invent Tamil corrections that were not observed in the review process.
- Claim that an AI-generated translation was "human-reviewed" when it was not.
- Modify `englishSource`, `context`, `originalIndicTrans2Tamil`, or `enhancedTamil` — these are immutable and will be rejected import.
- Leave `reviewerComments` empty for non-pending statuses — it is mandatory.
- Leave `reviewedBy` or `reviewedAt` blank for non-pending statuses — they are mandatory.
- Use `import-json` or `import-csv` if the import file contains duplicate IDs or IDs not in the existing dataset.
- Assume that `APPROVED` automatically promotes the mapping to the active registry — the incorporation pipeline (`decideCorrectionIncorporation()` + `promoteApprovedRecords()`) must be run separately.

---

## 5. Current Status (as of Phase 3 completion)

| Metric | Value |
|---|---|
| `humanApprovedPromotable` | 0 |
| `pendingOrUnchanged` | 150 |
| `activeMappings` | [] (empty) |
| `nonGlossaryCorrections` | [] |
| `conflicts` | [] |
| `humanReviewCompleted` | false |
| `statusCounts.APPROVED` | 0 |

**Next step:** A qualified Tamil reviewer should use the import/export CLI to submit corrections. The infrastructure is ready; no record needs to remain `PENDING_REVIEW` indefinitely if a reviewer engages.