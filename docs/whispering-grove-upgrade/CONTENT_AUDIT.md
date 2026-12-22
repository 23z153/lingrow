# CONTENT AUDIT & EXPANSION — Whispering Grove

## 1. Audit tooling

- `backend/src/services/idiomContentAudit.js` — reusable validator.
- `backend/src/auditIdioms.js` + `npm run audit-idioms` (from `backend/`) — CLI that prints stats, warnings and errors and exits non-zero on errors.

### Rules checked
Identity: expression present & unique (case/punctuation-insensitive), valid type, level (`Level 4/5`) and category.
Stage 1: scenario, literal & figurative meanings, ≥ 2 dialogue lines with speaker/text, valid register, expression appears in the dialogue.
Stage 2: question, ≥ 2 options (all non-empty), valid 0-based answer index, explanation, one distractor rationale per option.
Stage 3: fill sentence (blank marker warning), ≥ 2 options with the correct answer among them, rewrite plain/target/expected with the target phrase in the expected sentence (separable phrasal verbs may split), speaking prompt + reference text.
Type metadata: phrasal verbs need `baseVerb` and a separability note; multiple meanings need meaning+example; idioms must not carry a base verb or separability.

## 2. Findings on the original 16 entries

First audit run: **0 duplicates, 2 errors, 1 warning**.

| Finding | Verdict | Action |
|---|---|---|
| `#12 Put across` — expected sentence lacks the exact target phrase | False positive: "put **her project vision** across" is correct for a separable phrasal verb | Validator now accepts in-order words for separable verbs |
| `#15 Get across` — same | False positive (same reason) | Same |
| `#9 Take off` — expression missing from dialogue | False positive: dialogue says "growth really took off" (inflected form) | Validator now matches inflected stems |

No meaning, example, category, level or payload errors were found in the existing entries. The content was **not** modified to satisfy the validator; the validator was made linguistically correct instead.

Coverage gap found: **`Daily Life & Social` had zero expressions** while all other categories had entries.

## 3. Expansion (controlled batch)

- Added 8 fully authored entries covering the missing category and both levels:
  `Break the ice`, `On the same page`, `Call it a day`, `Look after`, `Look forward to`, `Take after`, `Read between the lines`, `Come up with`.
- Every entry includes all three stage payloads, a scenario dialogue, an MCQ with per-option rationales, fill/rewrite/speak exercises and (where relevant) multiple meanings and separability notes.
- Result after expansion:

```
Total entries : 24        Idioms: 11        Phrasal verbs: 13
By level      : Level 4: 18, Level 5: 6
By category   : Workplace 8, Campus 4, Placement 4, Daily Life 5, Leadership 3
Audit         : No errors found. Content is valid.
```

- No existing entry was removed or edited during expansion.
- Seeding is now idempotent (`seedIdiomsData` inserts only missing expressions), so existing databases gain the batch without touching documents or student progress. Verified live: "Adding 8 new ... Grove now has 24 expressions".

## 4. Scaling toward 500 expressions

The document shape is already the schema; scale by batches only:

1. Author a batch (20–40 entries) in a separate module and run `npm run audit-idioms`.
2. Fix all errors (warnings reviewed case by case).
3. Duplicate detection runs automatically (normalized expression match).
4. Seed once (`npm run seed`) — only missing expressions are inserted; progress is never touched.
5. Keep the same 4-stage payload contract so no code changes are needed.

Do not bulk-generate entries: every entry must pass the structural audit and a human linguistic review of meaning, example, separability and register.
