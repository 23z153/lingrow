# Phase 3 — IndicTrans2 Tamil Educational Quality Validation: Preflight Report

- **Date:** 2026-12-26 (14:21 IST)
- **Repository:** `C:\Users\HP\Downloads\lingrow-ai-updated (1)`
- **Branch / HEAD:** `ui-redesign/dragon-map-shell` @ `42b2dc661d4ed2535b5fb88892e485022d9b592e`
- **Scope of this preflight:** Read-only inspection and baseline verification before creating or changing any Phase 3 source, review tooling, dataset, or report. This file is the first Phase 3 artifact.
- **Status:** Preflight complete. No source files, previous reports, database records, or Git state were modified.

## 1. Repository and preservation baseline

`git status --short` reports **40 entries** — identical to the final Phase 2 state (original 37 preserved worktree entries + 3 Phase 2 paths):

```text
 M backend/.env.example
 M backend/.env.staging.example
 M backend/package-lock.json
 M backend/package.json
 M backend/src/app.js
 M docs/git/merge-conflict-resolution-report.md
 M docs/stitch/dragon-academy/verification/phase-2/phase-2-implementation-report.md
 M frontend/css/dragon-stitch.css
 M frontend/index.html
 M frontend/js/api.js
 M frontend/js/icons.js
 M frontend/js/views-dragon-academy.js
 M frontend/js/views-student.js
?? backend/indictrans2_service/
?? backend/src/routes/translate.js
?? backend/src/services/googleTranslationProvider.js
?? backend/src/services/indictrans2TranslationProvider.js
?? backend/src/services/tamilTerminologyEnhancer.js
?? backend/src/services/tamilTranslationService.js
?? backend/src/services/translationProvider.js
?? backend/tests/indictrans2.real.test.js
?? backend/tests/indictrans2Translation.test.js
?? backend/tests/tamilTerminologyEnhancer.test.js
?? backend/tests/tamilTranslation.test.js
?? docs/indictrans2-translation.md
?? docs/stitch/dragon-academy/verification/indictrans2-integration/
?? docs/stitch/dragon-academy/verification/indictrans2-quality-enhancement/
?? docs/stitch/dragon-academy/verification/phase-3/implementation-report.md
?? docs/stitch/dragon-academy/verification/phase-3/preflight-report.md
?? docs/stitch/dragon-academy/verification/phase-3/screenshots/
?? docs/stitch/dragon-academy/verification/phase-3/verification-results.json
?? docs/stitch/dragon-academy/verification/phase-3/verify-phase-3.js
?? docs/stitch/dragon-academy/verification/phase-4/implementation-report.md
?? docs/stitch/dragon-academy/verification/phase-4/preflight-report.md
?? docs/stitch/dragon-academy/verification/phase-4/vocabulary-library/
?? docs/stitch/dragon-academy/verification/phase-5/preflight-report.md
?? docs/stitch/dragon-academy/verification/tamil-translation/
?? frontend/css/dragon-world.css
?? frontend/img/stitch/map/
?? opencode.jsonc
```

### Protected baselines (must remain unchanged)

| File | SHA-256 (verified at preflight) |
|---|---|
| `docs/stitch/dragon-academy/verification/phase-5/preflight-report.md` | `61d38c8b3d13bd4621045bebc6de4b5ad92848cefca2d17ba675d459d5cf0f56` |
| `docs/stitch/dragon-academy/verification/indictrans2-integration/live-connection-report.md` | `f29d801c77a370b2c4bd4eb786bf0a131045e7e539aa3eac938f20c9796ce0e6` |
| `docs/stitch/dragon-academy/verification/indictrans2-integration/implementation-report.md` | `7f54dd828c4a4ee9badb276f245ed14586799899efbf5370fb9b50f789d11817` |
| `backend/indictrans2_service/translator.py` | `4ce3edb38da1c785f04bbc318a9347127387464ecb86371b00d66a563977a7db` |
| `backend/src/services/indictrans2TranslationProvider.js` | `a7b6324cf314793a749ba5d2f3cb6575e725aaa99ef6dc2bcc6f6558c29f39fe` |

- Previous Phase 1, Phase 2, and Phase 5 reports under `docs/stitch/dragon-academy/verification/indictrans2-integration/`, `indictrans2-quality-enhancement/`, and `phase-5/` are preserved and must not be overwritten.
- No reset, clean, stash, revert, checkout, commit, or push has been or will be executed.
- Model weights live outside the repository at the WSL path `/mnt/c/Users/HP/AI-Models/indictrans2-en-indic-dist-200M`; `.env` remains ignored and no secret values are recorded here.

## 2. phase 2 implementation and reports verified

All Phase 2 artifacts exist under `docs/stitch/dragon-academy/verification/indictrans2-quality-enhancement/`:

| File | Bytes |
|---|---:|
| `preflight-report.md` | 16,173 |
| `implementation-report.md` | 13,518 |
| `terminology-glossary.md` | 13,398 |
| `evaluation-dataset.json` | 50,810 |
| `evaluation-results.json` | 229,796 |
| `evaluation-baseline-results.json` | 109,957 |
| `evaluation-enhanced-results.json` | 109,918 |
| `test-results.md` | 10,005 |
| `known-limitations.md` | 7,592 |
| `evaluate-quality.js` | 16,438 |

Verified JSON consistency: `evaluation-dataset.json` has **99 cases**; `evaluation-results.json` has **99 cases** with summary `changedTranslations: 47`, `unchangedTranslations: 49`, `baselineContractFailures: 0`, `enhancedContractFailures: 0`, `enhancedPlaceholderLeaks: 0`.

## 3. Existing terminology enhancer audit baseline

`backend/src/services/tamilTerminologyEnhancer.js` (22,299 bytes, UTF-8) is a deterministic post-provider layer with:

- **Grammar map:** 29 entries — 28 flagged `apply: true`, 1 (`modal verb` → `விதி வினைச்சொல்`) flagged `apply: false`, confidence `review_pending`.
- **Vocabulary map:** 13 entries — 12 flagged `apply: true`, 1 (`expression` → `சொல்வழக்கு`) flagged `apply: false`, confidence `review_pending`.
- **Sentence rules:** 27 guarded exact-phrase rules containing 42 replacements.
- **Context groups:** 7 grammar contexts, 9 vocabulary contexts; `general`/missing/unknown contexts return provider output unchanged.
- **Mechanism:** isolated-term override only when the whole trimmed source (case-insensitive, trailing punctuation removed) matches an enabled entry; sentence rules require English source regex requirements/forbids and matching sentence counts; replacements use private-use placeholder masking/restoration and Tamil/ASCII word-boundary checks; unexpected input/error returns provider output unchanged.
- **Important Phase 3 finding:** all 40 currently applied mappings are machine-proposed candidates from Phase 2 with no human Tamil reviewer approval. Phase 3 must audit every mapping and separate human-approved active mappings from pending candidates; unapproved mappings must not be falsely promoted or labeled approved.

## 4. Translation integration and contexts

### Trace (unchanged contract)

```text
frontend/js/views-student.js tamilSlotHTML(context, text) + syncTamilTranslations
  -> getTamilTranslator(module).translate(text, context)
  -> window.Api.translateTamil(text, context)          frontend/js/api.js:682
     -> POST /api/translate/ta { text, context }
        -> backend auth + onboarding middleware (app.js)
        -> createTranslateRouter /ta                    backend/src/routes/translate.js
           -> validateTranslationRequest({ text, context })
           -> defaultService.translateText({ text, context })
              -> cache keyed by source/target/context/provider/version/normalized text
              -> in-flight coalescing; provider.translate(text, { sourceLanguage, targetLanguage })
              -> enhanceTamilTranslation({ sourceText, translatedText, context })
              -> cache enhanced text, return { language: "ta", text }
```

- Response contract remains exact `{ language: "ta", text: "..." }`.
- Provider configuration key names present in ignored `backend/.env`: `TRANSLATION_PROVIDER=indictrans2`, `TRANSLATION_FALLBACK_PROVIDER=` (empty/disabled), `INDICTRANS2_SERVICE_URL=http://127.0.0.1:8001`, `INDICTRANS2_TIMEOUT_MS=45000` (secret values not printed).
- Supported contexts in `backend/src/services/tamilTranslationService.js` `ALLOWED_CONTEXTS` (**17**):
  - `general`
  - Grammar (7): `grammar_title`, `grammar_description`, `grammar_rule`, `grammar_instruction`, `grammar_question`, `grammar_explanation`, `grammar_feedback`
  - Vocabulary (9): `vocab_word`, `vocab_meaning`, `vocab_example`, `vocab_instruction`, `vocab_explanation`, `vocab_feedback`, `vocab_usage_note`, `vocab_synonym`, `vocab_antonym`

### Actual frontend Tamil call sites (`frontend/js/views-student.js`)

17 slot literal sites using 12 distinct rendered contexts:

| Rendered context | Locations/lines | Content |
|---|---|---|
| `grammar_title` | 7907, 8080 | Topic card title / lesson heading |
| `grammar_description` | 8090 | Topic description |
| `grammar_instruction` | 8099, 8114 | No-video note / test start hint |
| `grammar_rule` | 8107 | Rule summary |
| `grammar_question` | 8193, 8476 | Question text / answer review question |
| `grammar_feedback` | 8335, 8452 | Instant answer explanation / result message |
| `grammar_explanation` | 8480 | Review explanation |
| `vocab_meaning` | 2165, 2483 | Flashcard definition / spoken meaning |
| `vocab_example` | 2167 | Flashcard example sentence |
| `vocab_explanation` | 2380 | Assessment explanation |
| `vocab_instruction` | 2490 | Spoken task instruction |
| `vocab_feedback` | 2560 | Spoken feedback |

Accepted-but-not-currently-rendered slot contexts: `general`, `vocab_word`, `vocab_usage_note`, `vocab_synonym`, `vocab_antonym` (still valid API contexts and must be evaluated/reviewed).

- `frontend/js/views-idioms.js` (Idioms & Phrasal Grove component, **1,427 lines**) has **zero** `tamil`/`translateTamil` references and no `[data-tamil-slot]` hooks. The Grove is therefore not wired to translation calls at this time; Phase 3 will audit its content read-only and confirm no Tamil request/layout impact exists there.

## 5. Real application content audit (read-only DB, no PII)

Read-only MongoDB queries via `mongoose` against configured `lingrow` database; no writes/updates/deletes were performed.

| Collection | Count | Relevant usage |
|---|---:|---|
| `grammartopics` | 243 | Grammar Castle topic titles, categories, levels, descriptions, rule summaries, embedded questions |
| `vocabwords` | 8 | Vocabulary Forest flashcard words (`word, partOfSpeech, meaning, example, level`) |
| `vocabularywords` | 130 | Vocabulary library entries (`meaning, explanation, exampleSentence, synonyms, antonyms, usageContext`) |
| `idiomphrases` | 24 | Idioms & Phrasal Verbs Grove expressions (idioms + phrasal verbs, 3-stage content) |
| `lessons` | 6 | General lessons |
| `passages` | 3,131 | Reading passages |
| `users` | 37 | Read-only lookup of existing onboarded demo student for auth tokens; no user PII included in reports |

### Observed structure/content

- **Grammar topics:** 243 topics across 31 categories and `Beginner`/`Intermediate`/`Advanced`; most topic titles include `What is a sentence?`, `Subject`, `Predicate`, `Object`, `Complement`, `Conditionals in Action (Zero, First, Second & Third)`, `Essential Phrasal Verbs for Fluent Speech`, `Advanced Negative Inversions & Rhetorical Fronting`, `Mixed Conditionals & Subjunctive Precision`, parts-of-speech topics (`Adjectives`, `Adverbs`, `Prepositions`, `Conjunctions`, `Interjections`), noun topics (`Singular nouns`, `Plural nouns`, `Possessive nouns`, `Noun errors`), pronoun topics, tense/error topics (e.g. `Tense errors`, `Subject–verb errors`). Topic descriptions are often templated (`Comprehensive grammar question set and practice exercises on ...`), while some topics have rich real `description`/`ruleSummary` content (e.g. topics 6–9). Embedded questions have real question text, options, answers, and explanations (e.g. `Which of the following is a complete sentence?` / `'The student studies in the library' is a complete sentence because it contains both a subject and a verb and expresses a complete thought.`).
- **Vocabulary Forest words (`vocabwords`, 8):** `Meticulous`, `Ambiguous`, `Resilient`, `Candid`, `Diligent`, `Pragmatic`, `Coherent`, `Versatile` — each with `partOfSpeech`, `meaning`, `example`, `level` (`Beginner`/`Intermediate`/`Advanced`). Real definitions/examples include: `Meticulous` — "Showing great attention to detail; very careful and precise." / "She gave a meticulous review of the report before submitting it."; `Resilient` — "Able to recover quickly from difficulties; tough."; `Ambiguous` — "Open to more than one interpretation; not clear or precise."; `Candid` — "Truthful and straightforward; frank."
- **Vocabulary library entries (`vocabularywords`, 130):** richer entries such as `Ubiquitous`, `Ephemeral`, `Pragmatic`, `Mitigate`, `Nuance`, with `meaning`, `explanation`, `exampleSentence`, `synonyms`, `antonyms`, `usageContext`; some entries (e.g. `Ephemeral` part-of-speech "noun", `Candid` "noun" meaning "A spontaneous or unposed photograph") show dictionary data quality issues that the educational quality audit should surface as review items, not silently rewrite.
- **Idioms & Phrasal Grove (`idiomphrases`, 24):** e.g. `Burn the midnight oil`, `Bite the bullet`, `Hit the ground running`, `Cut corners`, `Play devil's advocate`, `Touch base`, `Look into`, `Look up to`, `Take off`, `Put off`, `Put up with`, `Put across`, `Turn down`, `Bring up`, `Get across`, `See eye to eye`, `Break the ice`, `On the same page`, `Call it a day`, `Look after`, `Look forward to`, `Take after`, `Read between the lines`, `Come up with`. Each has staged figurative meaning/explanation/use content; no Tamil UI slots exist in `views-idioms.js`.
- No personal student data (names, emails, progress, attempts) will be placed in Phase 3 reports/datasets.

## 6. Runtime state

At preflight start, neither the Windows Node backend nor the WSL FastAPI service was listening; MongoDB was already running on `127.0.0.1:27017`. The existing runtime was started with unchanged Phase 2 configuration (no code/config edits):

| Component | Observed state |
|---|---|
| Windows Node backend | `node server.js` on port **5000**, `/api/health` → **200** (`ok:true`) |
| WSL FastAPI service | uvicorn on `127.0.0.1:8001`, `/ready` → **200**, `ready:true` |
| Service readiness | `device:"cuda"`, `dtype:"float16"`, `model_loaded:true`, `batch_size:4`, `num_beams:1`, `max_text_chars:2000`, `load_seconds:5.41`, `gpu_name:"NVIDIA GeForce RTX 4060 Laptop GPU"` |
| GPU memory before tests | 515 MiB / 8188 MiB used; after real-model tests ~567 MiB used (`gpu_free_mb:6622.0`) |
| Model | Existing local AI4Bharat IndicTrans2 English→Tamil 200M; weights outside repo; single service model load |

## 7. Existing test results (pre-change baseline)

| Suite | Command | Result |
|---|---|---|
| Mocked Node translation suites (incl. Phase 2 enhancer) | `backend/`: `NODE_ENV=test npx vitest run tests/tamilTerminologyEnhancer.test.js tests/tamilTranslation.test.js tests/indictrans2Translation.test.js --reporter=dot` | **3 files, 54/54 tests passed** (8.93 s) |
| Gated real Node integration | `backend/`: `NODE_ENV=test RUN_INDICTRANS2_REAL_TESTS=1 INDICTRANS2_SERVICE_URL=http://127.0.0.1:8001 npx vitest run tests/indictrans2.real.test.js --reporter=verbose` | **3/3 passed** (4.25 s); real outputs observed for grammar/vocab learner contexts |
| Python service unit suite | WSL Ubuntu venv: `unittest discover -s backend/indictrans2_service/tests -v` | **Ran 18 tests, OK (3 gated skipped)** (1.90 s) |
| Gated real Python model tests | WSL Ubuntu venv: `RUN_INDICTRANS2_REAL_TESTS=1 INDICTRANS2_MODEL_PATH=<external weights> python -m unittest backend.indictrans2_service.tests.test_real_model -v` | **3/3 passed** (6.06 s); real raw model outputs confirmed |

## 8. Phase 3 scope and guardrails

### In scope

1. Structured human-reviewable `tamil-reference-dataset.json` covering required grammar terms (29), vocabulary terms (13), educational explanations (beginner/intermediate/advanced grammar, vocabulary definitions, synonyms/antonyms, idioms/phrases, example sentences, common mistakes, exercises/instructions, feedback/corrective explanations), context-sensitive senses (`Subject`, `Object`, `Present`, `Mean`, `Right`, `Fair`, `Fine`, `Sentence`, `Clause`, `Case`, `Expression`, `Practice`), real educational content samples (no PII), and edge/safety cases.
2. Per-record `original` (raw IndicTrans2), `enhanced` (current Node output), `proposedCorrectedTamil`, reviewer status strictly among `PENDING_REVIEW`, `APPROVED`, `CORRECTION_REQUIRED`, `REJECTED`, `NEEDS_CONTEXT`; nothing auto-approved. Default `PENDING_REVIEW`.
3. JSON and CSV export/import reviewer-correction tooling that validates records/contexts/statuses and preserves original/enhanced outputs.
4. Full audit of every enhancer mapping and sentence rule; separate reviewed terminology registry where only human-approved mappings are active/promoted and all unapproved candidates remain pending/inactive. No false approval claims.
5. Correction-incorporation pathway design/tests (validated reviewer records → context-specific promotion or non-glossary strategy; ambiguous stays pending; originals immutable).
6. Baseline vs enhanced evaluation on same real model/input/context/decoding/GPU config, including real educational content; optional human-reviewed column remains empty/pending without reviewer. Machine metrics clearly separated from human metrics; no fabricated scores.
7. Comprehensive terminology/safety/integration tests and browser verification of Grammar Castle & Vocabulary Forest (render, loading/error, repeated navigation, responsive, console/network) without unrelated UI edits.
8. Required reports under `docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/`:
   - `preflight-report.md` (this file)
   - `implementation-report.md`
   - `human-review-guide.md`
   - `tamil-reference-dataset.json`
   - `review-import-export-guide.md`
   - `terminology-audit.md`
   - `evaluation-results.json`
   - `test-results.md`
   - `known-limitations.md`

### Explicit restrictions

- Preserve frontend `translateTamil(text, context)`, `POST /api/translate/ta`, response `{ language: "ta", text }`, Node service, provider adapter/selector, Python service, auth/onboarding/validation/cache/coalescing/timeout/error mapping/rate limiting.
- No retraining/fine-tuning/model downloads, no external translation APIs, no Google billing/credentials changes.
- Preserve RTX 4060 8 GB compatibility: CUDA FP16, CPU fallback, `num_beams=1`, existing concurrency/OOM recovery, single model load, weights outside repo.
- No DB record writes, no commits/pushes/resets/cleans/stashes/reverts, no unrelated file changes.
- If no qualified Tamil reviewer participates: complete infrastructure and keep all review records `PENDING_REVIEW`; report 0 human-approved mappings honestly.

## 9. Preflight conclusion

The existing integration, Phase 2 enhancer, 99-case evaluation artifacts, real curriculum content, running services, and baseline tests are all verified and operational. Phase 3 can proceed with review infrastructure, mapping audit/registry separation, real-content dataset construction, evaluation, tests, and browser verification without changing the architecture or claiming human validation that has not occurred.
