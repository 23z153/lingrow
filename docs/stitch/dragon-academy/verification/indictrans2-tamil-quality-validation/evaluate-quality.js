'use strict';

/**
 * Phase 3 evaluation: raw IndicTrans2 baseline vs Phase 2 enhanced layer on
 * the same model/input/context/decoding/GPU configuration.
 *
 * Reads the live-captured tamil-reference-dataset.json and computes objective
 * machine-side checks only. Human metrics (meaning, grammar, naturalness,
 * educational quality, BLEU/COMET-type claims) are NOT fabricated: with zero
 * human-reviewed records they are explicitly reported as unavailable.
 *
 * It also runs:
 *  - local enhancer idempotence check on every captured record
 *  - small live consistency probe (re-calls raw service + Node API) when the
 *    local services are running
 *
 * Usage (repo root):
 *   node docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/evaluate-quality.js [--no-live-probe]
 */

const fs = require('fs');
const path = require('path');

const OUT_DIR = __dirname;
const REPO = path.resolve(__dirname, '../../../../..');
const BACKEND = path.join(REPO, 'backend');
const DATASET_FILE = path.join(OUT_DIR, 'tamil-reference-dataset.json');
const RESULTS_FILE = path.join(OUT_DIR, 'evaluation-results.json');
const API_BASE = process.env.LIVE_API_BASE || 'http://127.0.0.1:5000';
const SERVICE_URL = process.env.INDICTRANS2_SERVICE_URL || 'http://127.0.0.1:8001';

require(path.join(BACKEND, 'node_modules/dotenv')).config({ path: path.join(BACKEND, '.env') });
const enhancer = require(path.join(BACKEND, 'src/services/tamilTerminologyEnhancer'));
const registry = require(path.join(BACKEND, 'src/services/tamilReviewedTerminologyRegistry'));
const workflow = require(path.join(BACKEND, 'src/services/tamilReviewWorkflow'));
const mongoose = require(path.join(BACKEND, 'node_modules/mongoose'));
const User = require(path.join(BACKEND, 'src/models/User'));
const { signAccessToken } = require(path.join(BACKEND, 'src/utils/tokens'));

const TAMIL_PATTERN = /[\u0B80-\u0BFF]/u;
const PRIVATE_USE_OR_PLACEHOLDER = /[\uE000\uE001]|__LG_TERM_\d+__|<TERM_\d+>/u;
const LIVE_PROBE = !process.argv.includes('--no-live-probe');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function uniq(values) {
  return [...new Set(values)];
}

function extractNumbers(text) {
  return uniq((String(text).match(/\d+(?:[.,:\/-]\d+)*/gu) || []));
}

function extractAbbreviations(text) {
  return uniq((String(text).match(/\b(?:e\.g\.|i\.e\.|etc\.|vs\.|Dr\.|Mr\.|Mrs\.|Ms\.)\.?/gu) || [])
    .map((x) => x.replace(/\.$/u, (m, offset, whole) => {
      // Keep e.g./i.e. as-is; trim trailing dot for etc/vs/Dr/Mr/Mrs/Ms only when source had no period.
      return m;
    })));
}

function extractCodeSnippets(text) {
  const out = [];
  const re = /`([^`]+)`/gu;
  let match;
  while ((match = re.exec(String(text))) !== null) out.push(match[0]);
  return uniq(out);
}

function extractEmbeddedTamil(text) {
  return uniq(String(text).match(/[\u0B80-\u0BFF]+/gu) || []);
}

function extractProperNounHeuristic(text) {
  const source = String(text);
  const results = [];
  const re = /\b[A-Z][A-Za-z'’-]{2,}\b/gu;
  let match;
  while ((match = re.exec(source)) !== null) {
    const before = source.slice(0, match.index);
    const lastNonSpace = before.trimEnd().slice(-1);
    const sentenceStart = before.trim().length === 0 || /[.!?]["')\]]*$/u.test(before.trimEnd());
    if (sentenceStart) continue;
    if (lastNonSpace === '"' || lastNonSpace === "'") continue; // quoted sentence starts are not proper nouns
    results.push(match[0]);
  }
  return uniq(results);
}

function extractPunctuation(text) {
  return uniq(String(text).match(/[.,!?;:'"()\-–—]/gu) || []);
}

function hasTerminalPunctuation(text) {
  return /[.!?…]["'”’)\]]*$/u.test(String(text).trim());
}

function sentencePunctuationCount(text) {
  return (String(text).match(/[.!?]+/gu) || []).length;
}

function preservationReport(sourceText, outputText) {
  const output = String(outputText || '');
  const numbers = extractNumbers(sourceText);
  const properNouns = extractProperNounHeuristic(sourceText);
  const abbreviations = extractAbbreviations(sourceText);
  const codeSnippets = extractCodeSnippets(sourceText);
  const embeddedTamil = extractEmbeddedTamil(sourceText);
  const punctuation = extractPunctuation(sourceText);
  const containsAll = (tokens) => tokens.every((token) => output.includes(token));
  return {
    numbersExpected: numbers,
    numbersPreserved: Object.fromEntries(numbers.map((n) => [n, output.includes(n)])),
    allNumbersPreserved: containsAll(numbers),
    properNounsHeuristicExpected: properNouns,
    properNounsPreserved: Object.fromEntries(properNouns.map((n) => [n, output.includes(n)])),
    allProperNounsPreserved: containsAll(properNouns),
    abbreviationsExpected: abbreviations,
    abbreviationsPreserved: Object.fromEntries(abbreviations.map((a) => [a, output.includes(a)])),
    allAbbreviationsPreserved: containsAll(abbreviations),
    codeSnippetsExpected: codeSnippets,
    codeSnippetsPreserved: Object.fromEntries(codeSnippets.map((c) => [c, output.includes(c)])),
    allCodeSnippetsPreserved: containsAll(codeSnippets),
    embeddedTamilExpected: embeddedTamil,
    embeddedTamilPreserved: Object.fromEntries(embeddedTamil.map((t) => [t, output.includes(t)])),
    allEmbeddedTamilPreserved: containsAll(embeddedTamil),
    punctuationExpected: punctuation,
    punctuationPreserved: Object.fromEntries(punctuation.map((p) => [p, output.includes(p)])),
    allPunctuationPreserved: containsAll(punctuation),
    sourceTerminalPunctuation: hasTerminalPunctuation(sourceText),
    outputTerminalPunctuation: hasTerminalPunctuation(output),
    terminalPunctuationPreserved: hasTerminalPunctuation(sourceText) === hasTerminalPunctuation(output),
    sourceSentencePunctuationCount: sentencePunctuationCount(sourceText),
    outputSentencePunctuationCount: sentencePunctuationCount(output),
    sentencePunctuationCountPreserved: sentencePunctuationCount(sourceText) === sentencePunctuationCount(output),
  };
}

function machineSafety(sourceText, outputText, category) {
  const output = typeof outputText === 'string' ? outputText : '';
  const preservation = preservationReport(sourceText, output);
  return {
    nonEmpty: output.trim().length > 0,
    containsTamil: TAMIL_PATTERN.test(output),
    placeholderOrPrivateUseLeak: PRIVATE_USE_OR_PLACEHOLDER.test(output),
    preservation,
    category,
  };
}

async function requestJson(url, options = {}) {
  const { method = 'GET', token, body, timeoutMs = 60000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();
  try {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const raw = await res.text();
    let json = null;
    try { json = raw ? JSON.parse(raw) : null; } catch (_) { /* ignore */ }
    return { status: res.status, body: json, elapsedMs: Math.round(performance.now() - started) };
  } catch (err) {
    return {
      status: 0,
      body: null,
      error: err && err.name === 'AbortError' ? 'client_timeout' : String((err && err.message) || err),
      elapsedMs: Math.round(performance.now() - started),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function getActiveStudent() {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  try {
    const user = await User.findOne({ email: 'student@lingrow.demo' }).lean();
    if (!user || user.role !== 'student' || user.onboardingCompleted !== true) {
      throw new Error('Existing onboarded demo student not found');
    }
    return { id: String(user._id), role: user.role };
  } finally {
    await mongoose.disconnect();
  }
}

function summarizePreservationFlags(cases, side) {
  const flags = {
    allNumbersPreserved: 0,
    allProperNounsPreserved: 0,
    allAbbreviationsPreserved: 0,
    allCodeSnippetsPreserved: 0,
    allEmbeddedTamilPreserved: 0,
    allPunctuationPreserved: 0,
    terminalPunctuationPreserved: 0,
    sentencePunctuationCountPreserved: 0,
  };
  const totals = {
    recordsWithNumbers: 0,
    recordsWithProperNounsHeuristic: 0,
    recordsWithAbbreviations: 0,
    recordsWithCodeSnippets: 0,
    recordsWithEmbeddedTamil: 0,
    recordsWithPunctuation: 0,
    recordsTotal: cases.length,
  };
  for (const c of cases) {
    const p = c[side].preservation;
    if (p.numbersExpected.length) {
      totals.recordsWithNumbers += 1;
      if (p.allNumbersPreserved) flags.allNumbersPreserved += 1;
    }
    if (p.properNounsHeuristicExpected.length) {
      totals.recordsWithProperNounsHeuristic += 1;
      if (p.allProperNounsPreserved) flags.allProperNounsPreserved += 1;
    }
    if (p.abbreviationsExpected.length) {
      totals.recordsWithAbbreviations += 1;
      if (p.allAbbreviationsPreserved) flags.allAbbreviationsPreserved += 1;
    }
    if (p.codeSnippetsExpected.length) {
      totals.recordsWithCodeSnippets += 1;
      if (p.allCodeSnippetsPreserved) flags.allCodeSnippetsPreserved += 1;
    }
    if (p.embeddedTamilExpected.length) {
      totals.recordsWithEmbeddedTamil += 1;
      if (p.allEmbeddedTamilPreserved) flags.allEmbeddedTamilPreserved += 1;
    }
    if (p.punctuationExpected.length) {
      totals.recordsWithPunctuation += 1;
      if (p.allPunctuationPreserved) flags.allPunctuationPreserved += 1;
    }
    if (p.terminalPunctuationPreserved) flags.terminalPunctuationPreserved += 1;
    if (p.sentencePunctuationCountPreserved) flags.sentencePunctuationCountPreserved += 1;
  }
  return { totals, flags };
}

async function runLiveConsistencyProbe(records) {
  if (!LIVE_PROBE) return { performed: false, reason: 'disabled by --no-live-probe' };
  const readiness = await requestJson(`${SERVICE_URL}/ready`, { timeoutMs: 5000 });
  const backend = await requestJson(`${API_BASE}/api/health`, { timeoutMs: 5000 });
  if (readiness.status !== 200 || readiness.body?.ready !== true
    || backend.status !== 200 || backend.body?.ok !== true) {
    return {
      performed: false,
      reason: 'live services unavailable during evaluation',
      readinessStatus: readiness.status,
      backendStatus: backend.status,
    };
  }
  const student = await getActiveStudent();
  const sample = records.slice(0, 12).map((r) => r.id);
  const selected = [...new Set([
    ...sample,
    ...records.filter((r) => r.context === 'general').slice(0, 3).map((r) => r.id),
    ...records.filter((r) => r.edge_case || r.category === 'edge_case').slice(0, 3).map((r) => r.id),
  ])].map((id) => records.find((r) => r.id === id)).filter(Boolean).slice(0, 16);

  const mismatches = [];
  let baselineMatched = 0;
  let enhancedMatched = 0;
  for (const record of selected) {
    const rawRes = await requestJson(`${SERVICE_URL}/translate`, {
      method: 'POST',
      body: { text: record.englishSource, source_language: 'en', target_language: 'ta' },
      timeoutMs: 120000,
    });
    const rawText = rawRes.status === 200 && rawRes.body?.success ? rawRes.body.translated_text : null;
    if (rawText === record.originalIndicTrans2Tamil) baselineMatched += 1;
    else mismatches.push({ id: record.id, side: 'baseline', expected: record.originalIndicTrans2Tamil, observed: rawText, status: rawRes.status });

    const token = signAccessToken({ _id: student.id, role: student.role });
    const apiRes = await requestJson(`${API_BASE}/api/translate/ta`, {
      method: 'POST',
      token,
      body: { text: record.englishSource, context: record.context },
      timeoutMs: 120000,
    });
    const apiText = apiRes.status === 200 && apiRes.body?.language === 'ta' ? apiRes.body.text : null;
    if (apiText === record.enhancedTamil) enhancedMatched += 1;
    else mismatches.push({ id: record.id, side: 'enhanced', expected: record.enhancedTamil, observed: apiText, status: apiRes.status });
    await sleep(10);
  }
  return {
    performed: true,
    sampleSize: selected.length,
    sampledIds: selected.map((r) => r.id),
    baselineConsistent: baselineMatched,
    enhancedConsistent: enhancedMatched,
    allConsistent: mismatches.length === 0,
    mismatches,
    note: 'Enhanced API results may be served from the Node TTL cache; identical output is still the live API contract response for the same model/input/context.',
  };
}

async function main() {
  const dataset = JSON.parse(fs.readFileSync(DATASET_FILE, 'utf8'));
  const records = dataset.records;
  if (!Array.isArray(records) || !records.length) throw new Error('Dataset has no records');

  const statuses = workflow.statusCounts(records);
  const cases = [];
  const changedByCategory = {};
  const changedByContext = {};
  const contextGeneralChanges = [];
  const idempotenceFailures = [];
  const privateUseLeaks = [];
  const isolatedTermStats = {
    grammarTotal: 0, grammarChanged: 0, vocabularyTotal: 0, vocabularyChanged: 0,
  };

  for (const record of records) {
    const changed = record.originalIndicTrans2Tamil !== record.enhancedTamil;
    const baseline = {
      output: record.originalIndicTrans2Tamil,
      safety: machineSafety(record.englishSource, record.originalIndicTrans2Tamil, record.category),
    };
    const enhanced = {
      output: record.enhancedTamil,
      safety: machineSafety(record.englishSource, record.enhancedTamil, record.category),
    };
    baseline.preservation = baseline.safety.preservation;
    enhanced.preservation = enhanced.safety.preservation;
    delete baseline.safety.preservation;
    delete enhanced.safety.preservation;

    if (changed) {
      changedByCategory[record.category] = (changedByCategory[record.category] || 0) + 1;
      changedByContext[record.context] = (changedByContext[record.context] || 0) + 1;
    }
    if (record.context === 'general' && changed) contextGeneralChanges.push(record.id);
    if (enhanced.safety.placeholderOrPrivateUseLeak || baseline.safety.placeholderOrPrivateUseLeak) {
      privateUseLeaks.push(record.id);
    }
    if (record.category === 'grammar_terminology') {
      isolatedTermStats.grammarTotal += 1;
      if (changed) isolatedTermStats.grammarChanged += 1;
    }
    if (record.category === 'vocabulary_terminology') {
      isolatedTermStats.vocabularyTotal += 1;
      if (changed) isolatedTermStats.vocabularyChanged += 1;
    }

    // Idempotence: re-run the deterministic enhancer on its own enhanced output.
    const reapplied = enhancer.enhanceTamilTranslation({
      sourceText: record.englishSource,
      translatedText: record.enhancedTamil,
      context: record.context,
    });
    const idempotent = reapplied === record.enhancedTamil;
    if (!idempotent) {
      idempotenceFailures.push({
        id: record.id,
        context: record.context,
        enhancedTamil: record.enhancedTamil,
        reappliedTamil: reapplied,
      });
    }

    cases.push({
      id: record.id,
      category: record.category,
      subcategory: record.subcategory,
      label: record.label,
      context: record.context,
      englishSource: record.englishSource,
      changed,
      reviewerStatus: record.reviewerStatus,
      proposedCorrectedTamil: record.proposedCorrectedTamil,
      accuracyClaim: 'NOT_CLAIMED_WITHOUT_HUMAN_REVIEW',
      baseline: {
        status: 200,
        output: baseline.output,
        safety: baseline.safety,
        preservation: baseline.preservation,
      },
      enhanced: {
        status: 200,
        output: enhanced.output,
        safety: enhanced.safety,
        preservation: enhanced.preservation,
      },
      idempotent,
    });
  }

  const baselineSummary = summarizePreservationFlags(cases, 'baseline');
  const enhancedSummary = summarizePreservationFlags(cases, 'enhanced');
  const consistencyProbe = await runLiveConsistencyProbe(records);
  const registrySnapshot = registry.getRegistrySnapshot();
  const incorporationPreview = workflow.promoteApprovedRecords(records, []);

  const results = {
    metadata: {
      title: 'Phase 3 Tamil educational quality evaluation (raw IndicTrans2 baseline vs Phase 2 enhanced layer)',
      generatedAt: new Date().toISOString(),
      dataset: 'tamil-reference-dataset.json',
      datasetVersion: dataset.metadata.version,
      datasetGeneratedAt: dataset.metadata.generatedAt,
      model: dataset.metadata.model,
      sameModelSameInputsSameContexts: true,
      sameDecoding: 'greedy num_beams=1',
      sameGpuConfig: 'CUDA FP16 on NVIDIA GeForce RTX 4060 Laptop GPU (8 GB), CPU fallback supported; unchanged Phase 2 config',
      baselineDefinition: 'Direct raw local IndicTrans2 /translate output (no Node enhancer).',
      enhancedDefinition: 'Authenticated POST /api/translate/ta output through Node tamilTranslationService + Phase 2 deterministic enhancer.',
      liveReinferenceDuringEvaluation: false,
      humanReviewPerformed: false,
      humanReviewerRecordsAvailable: 0,
      metricsNature: [
        'Machine objective checks only: contract/safety/string preservation/idempotence/consistency/counts.',
        'No BLEU, COMET, chrF, accuracy, fluency, grammar-correctness, naturalness, or human-quality score is computed or claimed.',
        'Terminology correctness and meaning preservation require a qualified human Tamil reviewer; with 0 reviewed records those metrics are explicitly unavailable.',
      ],
    },
    summary: {
      totalRecords: records.length,
      reviewerStatusCounts: statuses,
      humanApprovedRecords: statuses.APPROVED || 0,
      changedByEnhancer: records.filter((r) => r.originalIndicTrans2Tamil !== r.enhancedTamil).length,
      unchangedByEnhancer: records.filter((r) => r.originalIndicTrans2Tamil === r.enhancedTamil).length,
      changedByCategory,
      changedByContext,
      generalContextChangedRecords: contextGeneralChanges,
      contextIsolationPassed: contextGeneralChanges.length === 0,
      placeholderOrPrivateUseLeaks: privateUseLeaks.length,
      leakIds: privateUseLeaks,
      isolatedTerminology: isolatedTermStats,
      machinePreservation: {
        baseline: baselineSummary,
        enhanced: enhancedSummary,
        note: 'Counts are objective string checks on captured live outputs, not accuracy claims; heuristic proper-noun detection can miss/over-detect.',
      },
      terminologyQuality: {
        status: 'PENDING_HUMAN_REVIEW',
        humanReviewedTerminologyCount: 0,
        activeApprovedRegistryMappings: registrySnapshot.activeApprovedCount,
        pendingCandidateMappings: registrySnapshot.pendingCandidateCount,
        machineProposedRuntimeCandidatesAppliedInPhase2: Object.values(enhancer.GRAMMAR_TERMS).filter((e) => e.apply).length
          + Object.values(enhancer.VOCABULARY_TERMS).filter((e) => e.apply).length,
        note: 'Enhancer-changed count reflects deterministic Phase 2 candidate maps, not verified correct terminology.',
      },
      meaningPreservation: {
        status: 'UNAVAILABLE_WITHOUT_HUMAN_REVIEW',
        humanReviewedRecords: 0,
        machineChecksOnly: true,
        meaningPreservationStatusCounts: records.reduce((acc, r) => {
          acc[r.meaningPreservationStatus] = (acc[r.meaningPreservationStatus] || 0) + 1;
          return acc;
        }, {}),
      },
      grammarAndNaturalness: {
        status: 'UNAVAILABLE_WITHOUT_HUMAN_REVIEW',
        automatedGrammarScore: null,
        automatedNaturalnessScore: null,
        note: 'No fabricated grammar/naturalness/accuracy scores. Human review corpus data is required.',
      },
      humanReviewComparison: {
        available: false,
        reason: 'No qualified Tamil reviewer has participated; all records remain PENDING_REVIEW.',
        activeApprovedMappings: registrySnapshot.activeApprovedCount,
        incorporationPreviewPromoted: incorporationPreview.promotedCount,
        incorporationPreviewPendingOrUnchanged: incorporationPreview.pendingOrUnchangedCount,
      },
      consistency: consistencyProbe,
      idempotence: {
        checkedRecords: cases.length,
        passedRecords: cases.length - idempotenceFailures.length,
        failedRecords: idempotenceFailures.length,
        failures: idempotenceFailures,
      },
    },
    cases,
  };

  fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${RESULTS_FILE}`);
  console.log(JSON.stringify({
    totalRecords: results.summary.totalRecords,
    changedByEnhancer: results.summary.changedByEnhancer,
    changedByCategory: results.summary.changedByCategory,
    reviewerStatusCounts: results.summary.reviewerStatusCounts,
    contextIsolationPassed: results.summary.contextIsolationPassed,
    placeholderLeaks: results.summary.placeholderOrPrivateUseLeaks,
    idempotenceFailures: results.summary.idempotence.failedRecords,
    consistency: results.summary.consistency,
  }, null, 2));
}

main().catch((err) => {
  console.error('FATAL', (err && err.stack) || err);
  process.exitCode = 1;
});
