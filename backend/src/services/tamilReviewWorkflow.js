'use strict';

/**
 * Human-review workflow for Tamil educational translation quality (Phase 3).
 *
 * Pure, side-effect-free helpers used by the review CLI, audit scripts and
 * regression tests:
 *   - validate reference/reviewer records (strict status enum, never auto-approve)
 *   - export/import reviewer corrections as JSON or CSV while preserving the
 *     original IndicTrans2 output and the Phase 2 enhanced output verbatim
 *   - decide how an approved correction can be incorporated (promoted into the
 *     active reviewed glossary vs. kept pending / routed as a non-glossary fix)
 *
 * Nothing in this module writes to the database or mutates production maps.
 */

const {
  REVIEW_STATUSES,
  normalizeSourceForRegistry,
} = require('./tamilReviewedTerminologyRegistry');
const {
  GRAMMAR_CONTEXTS,
  VOCABULARY_CONTEXTS,
} = require('./tamilTerminologyEnhancer');

const ALLOWED_CONTEXTS = Object.freeze([
  'general',
  ...GRAMMAR_CONTEXTS,
  ...VOCABULARY_CONTEXTS,
]);

const GRAMMAR_CONTEXT_SET = new Set(GRAMMAR_CONTEXTS);
const VOCABULARY_CONTEXT_SET = new Set(VOCABULARY_CONTEXTS);
const ALLOWED_CONTEXT_SET = new Set(ALLOWED_CONTEXTS);
const REVIEW_STATUS_SET = new Set(REVIEW_STATUSES);

const ALLOWED_CATEGORIES = Object.freeze([
  'grammar_terminology',
  'vocabulary_terminology',
  'educational_explanation',
  'context_sensitive_word',
  'edge_case',
]);

const MEANING_PRESERVATION_STATUSES = Object.freeze([
  'UNREVIEWED',
  'PRESERVED',
  'CHANGED',
  'UNCERTAIN',
]);

const TERMINOLOGY_STATUSES = Object.freeze([
  'UNREVIEWED',
  'CORRECT',
  'NEEDS_CORRECTION',
  'AMBIGUOUS',
]);

const TAMIL_PATTERN = /[\u0B80-\u0BFF]/u;
const PLACEHOLDER_PATTERN = /[\uE000\uE001]|__LG_TERM_\d+__|<TERM_\d+>/u;

const IMMUTABLE_FIELDS = Object.freeze([
  'englishSource',
  'context',
  'originalIndicTrans2Tamil',
  'enhancedTamil',
]);

const REVIEWER_FIELDS = Object.freeze([
  'proposedCorrectedTamil',
  'reviewerStatus',
  'reviewerComments',
  'meaningPreservationStatus',
  'terminologyStatus',
  'confidence',
  'uncertainty',
  'reviewedBy',
  'reviewedAt',
]);

class ReviewImportError extends Error {
  constructor(errors) {
    const detail = (errors || [])
      .map((entry) => `${entry.id || '(no id)'}: ${(entry.errors || []).join(', ')}`)
      .join('; ');
    super(`Review import rejected (${errors.length} issue${errors.length === 1 ? '' : 's'})${detail ? `: ${detail}` : ''}`);
    this.name = 'ReviewImportError';
    this.code = 'REVIEW_IMPORT_INVALID';
    this.errors = errors;
  }
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidIsoTimestamp(value) {
  if (!isNonEmptyString(value)) return false;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/u.test(value.trim())) return false;
  return Number.isFinite(Date.parse(value.trim()));
}

function normalizeProposedTamil(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function statusCounts(records) {
  const counts = Object.fromEntries(REVIEW_STATUSES.map((s) => [s, 0]));
  for (const record of records) {
    if (record && REVIEW_STATUS_SET.has(record.reviewerStatus)) {
      counts[record.reviewerStatus] += 1;
    }
  }
  return counts;
}

function validateReferenceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['record must be an object'] };
  }
  if (!isNonEmptyString(record.id)) errors.push('id is required');
  if (!ALLOWED_CATEGORIES.includes(record.category)) {
    errors.push(`category must be one of: ${ALLOWED_CATEGORIES.join(', ')}`);
  }
  if (!isNonEmptyString(record.englishSource)) errors.push('englishSource is required');
  if (!ALLOWED_CONTEXT_SET.has(record.context)) {
    errors.push(`context must be one of: ${ALLOWED_CONTEXTS.join(', ')}`);
  }
  if (!isNonEmptyString(record.originalIndicTrans2Tamil)) {
    errors.push('originalIndicTrans2Tamil is required');
  }
  if (!isNonEmptyString(record.enhancedTamil)) {
    errors.push('enhancedTamil is required');
  }
  if (record.proposedCorrectedTamil !== undefined && record.proposedCorrectedTamil !== null
    && typeof record.proposedCorrectedTamil !== 'string') {
    errors.push('proposedCorrectedTamil must be a string or null');
  }
  if (!REVIEW_STATUS_SET.has(record.reviewerStatus)) {
    errors.push(`reviewerStatus must be one of: ${REVIEW_STATUSES.join(', ')}`);
  }
  if (record.reviewerComments !== undefined && record.reviewerComments !== null
    && typeof record.reviewerComments !== 'string') {
    errors.push('reviewerComments must be a string');
  }
  if (!MEANING_PRESERVATION_STATUSES.includes(record.meaningPreservationStatus)) {
    errors.push(`meaningPreservationStatus must be one of: ${MEANING_PRESERVATION_STATUSES.join(', ')}`);
  }
  if (!TERMINOLOGY_STATUSES.includes(record.terminologyStatus)) {
    errors.push(`terminologyStatus must be one of: ${TERMINOLOGY_STATUSES.join(', ')}`);
  }
  if (record.confidence !== undefined && record.confidence !== null
    && (typeof record.confidence !== 'number' || record.confidence < 0 || record.confidence > 1)) {
    errors.push('confidence must be null or a number between 0 and 1');
  }
  if (record.uncertainty !== undefined && record.uncertainty !== null
    && typeof record.uncertainty !== 'string') {
    errors.push('uncertainty must be a string or null');
  }
  return { valid: errors.length === 0, errors };
}

function validateReviewerFields(record) {
  const errors = [];
  const status = record.reviewerStatus;
  const proposed = normalizeProposedTamil(record.proposedCorrectedTamil);
  const comments = typeof record.reviewerComments === 'string' ? record.reviewerComments.trim() : '';
  const reviewedBy = typeof record.reviewedBy === 'string' ? record.reviewedBy.trim() : '';
  const reviewedAt = typeof record.reviewedAt === 'string' ? record.reviewedAt.trim() : '';

  if (!REVIEW_STATUS_SET.has(status)) {
    return [`reviewerStatus must be one of: ${REVIEW_STATUSES.join(', ')}`];
  }

  if (status === 'PENDING_REVIEW') {
    if (reviewedBy || reviewedAt) {
      errors.push('PENDING_REVIEW records must not carry reviewedBy/reviewedAt');
    }
    if (proposed !== null) {
      errors.push('PENDING_REVIEW records must not carry a proposed correction');
    }
    if (record.meaningPreservationStatus !== 'UNREVIEWED'
      || record.terminologyStatus !== 'UNREVIEWED') {
      errors.push('PENDING_REVIEW records must keep meaning/terminology status UNREVIEWED');
    }
    return errors;
  }

  if (reviewedBy.length < 2) {
    errors.push('reviewedBy (human reviewer name/identifier) is required for non-pending statuses');
  }
  if (!isValidIsoTimestamp(reviewedAt)) {
    errors.push('reviewedAt must be a valid ISO-8601 timestamp for non-pending statuses');
  }

  if (status === 'APPROVED') {
    if (!proposed) {
      errors.push('APPROVED requires an explicit proposedCorrectedTamil');
    } else if (!TAMIL_PATTERN.test(proposed)) {
      errors.push('APPROVED proposedCorrectedTamil must contain Tamil script');
    }
    if (PLACEHOLDER_PATTERN.test(proposed)) {
      errors.push('proposedCorrectedTamil must not contain placeholder tokens');
    }
    if (record.meaningPreservationStatus !== 'PRESERVED') {
      errors.push('APPROVED requires meaningPreservationStatus=PRESERVED');
    }
    if (!['CORRECT', 'NEEDS_CORRECTION'].includes(record.terminologyStatus)) {
      errors.push('APPROVED requires terminologyStatus CORRECT or NEEDS_CORRECTION');
    }
    if (proposed && typeof record.enhancedTamil === 'string') {
      if (record.terminologyStatus === 'CORRECT' && proposed !== record.enhancedTamil.trim()) {
        errors.push('terminologyStatus=CORRECT requires proposedCorrectedTamil to equal enhancedTamil');
      }
      if (record.terminologyStatus === 'NEEDS_CORRECTION' && proposed === record.enhancedTamil.trim()) {
        errors.push('terminologyStatus=NEEDS_CORRECTION requires a proposed correction different from enhancedTamil');
      }
    }
  } else {
    if (!comments) {
      errors.push(`${status} requires reviewerComments explaining the decision`);
    }
    if (proposed) {
      errors.push(`${status} must not include an approved proposed correction`);
    }
    if (record.meaningPreservationStatus === 'UNREVIEWED'
      || record.terminologyStatus === 'UNREVIEWED') {
      errors.push(`${status} requires reviewed meaningPreservationStatus and terminologyStatus`);
    }
  }
  return errors;
}

function validateReviewRecord(record) {
  const base = validateReferenceRecord(record);
  const reviewerErrors = validateReviewerFields(record);
  const errors = [...base.errors, ...reviewerErrors];
  return { valid: errors.length === 0, errors };
}

function recordToCsvRow(record) {
  return CSV_COLUMNS.map((column) => {
    const value = record[column];
    if (value === null || value === undefined) return '';
    return String(value);
  });
}

const CSV_COLUMNS = Object.freeze([
  'id',
  'category',
  'englishSource',
  'context',
  'originalIndicTrans2Tamil',
  'enhancedTamil',
  'proposedCorrectedTamil',
  'reviewerStatus',
  'reviewerComments',
  'meaningPreservationStatus',
  'terminologyStatus',
  'confidence',
  'uncertainty',
  'reviewedBy',
  'reviewedAt',
  'requiresHumanReview',
]);

function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/u.test(text)) {
    return `"${text.replace(/"/gu, '""')}"`;
  }
  return text;
}

function buildReviewExportCsv(records) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const record of records) {
    lines.push(recordToCsvRow(record).map(csvEscape).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

function buildReviewExportJson(records, options = {}) {
  const counts = statusCounts(records);
  return {
    metadata: {
      title: options.title || 'Tamil educational translation human-review export',
      formatVersion: '1.0',
      exportedAt: options.exportedAt || new Date().toISOString(),
      reviewStatusEnum: REVIEW_STATUSES,
      meaningPreservationStatusEnum: MEANING_PRESERVATION_STATUSES,
      terminologyStatusEnum: TERMINOLOGY_STATUSES,
      humanReviewCompleted: counts.APPROVED > 0,
      statusCounts: counts,
      note: 'Original IndicTrans2 output and enhanced output are preserved verbatim. Reviewer edits belong only in reviewer fields.',
    },
    records,
  };
}

function parseCsv(text) {
  if (typeof text !== 'string') throw new Error('CSV input must be a string');
  const input = text.replace(/^\uFEFF/u, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && input[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (inQuotes) throw new Error('CSV input has an unterminated quoted field');
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.length > 1 || row[0] !== '') rows.push(row);
  }
  if (!rows.length) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((values, rowIndex) => {
    if (values.length !== headers.length) {
      throw new Error(`CSV row ${rowIndex + 2} has ${values.length} columns; expected ${headers.length}`);
    }
    const obj = {};
    headers.forEach((header, i) => { obj[header] = values[i]; });
    return obj;
  });
}

function mapCsvReviewerRow(row) {
  const nullable = (value) => {
    if (value === undefined || value === null) return null;
    const text = String(value).trim();
    return text ? text : null;
  };
  const confidenceRaw = nullable(row.confidence);
  let confidence = null;
  if (confidenceRaw !== null) {
    const parsed = Number(confidenceRaw);
    confidence = Number.isFinite(parsed) ? parsed : confidenceRaw;
  }
  return {
    id: nullable(row.id),
    category: nullable(row.category),
    label: row.label !== undefined ? nullable(row.label) : undefined,
    englishSource: nullable(row.englishSource),
    context: nullable(row.context),
    originalIndicTrans2Tamil: nullable(row.originalIndicTrans2Tamil),
    enhancedTamil: nullable(row.enhancedTamil),
    proposedCorrectedTamil: normalizeProposedTamil(row.proposedCorrectedTamil),
    reviewerStatus: nullable(row.reviewerStatus),
    reviewerComments: nullable(row.reviewerComments) || '',
    meaningPreservationStatus: nullable(row.meaningPreservationStatus) || 'UNREVIEWED',
    terminologyStatus: nullable(row.terminologyStatus) || 'UNREVIEWED',
    confidence,
    uncertainty: nullable(row.uncertainty),
    reviewedBy: nullable(row.reviewedBy),
    reviewedAt: nullable(row.reviewedAt),
  };
}

function parseReviewImport(content, format) {
  if (format === 'csv') {
    return parseCsv(content).map(mapCsvReviewerRow);
  }
  if (format === 'json') {
    const parsed = typeof content === 'string' ? JSON.parse(content) : content;
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.records)) return parsed.records;
    throw new Error('JSON review import must be an array or an object with a records array');
  }
  throw new Error('format must be "json" or "csv"');
}

function mergeReviewImport(existingRecords, importedRecords) {
  if (!Array.isArray(existingRecords)) throw new Error('existingRecords must be an array');
  if (!Array.isArray(importedRecords) || !importedRecords.length) {
    throw new ReviewImportError([{ id: null, errors: ['import contains no records'] }]);
  }
  const existingById = new Map(existingRecords.map((r) => [r.id, r]));
  const seen = new Set();
  const errors = [];
  const updates = new Map();
  const changedIds = new Set();

  for (const imported of importedRecords) {
    const id = imported && imported.id;
    const rowErrors = [];
    if (!isNonEmptyString(id)) {
      errors.push({ id: null, errors: ['imported record is missing id'] });
      continue;
    }
    if (seen.has(id)) {
      errors.push({ id, errors: ['duplicate id in import'] });
      continue;
    }
    seen.add(id);
    const existing = existingById.get(id);
    if (!existing) {
      errors.push({ id, errors: ['unknown record id (import must match an existing reference record)'] });
      continue;
    }

    for (const field of IMMUTABLE_FIELDS) {
      if (imported[field] !== undefined && imported[field] !== null
        && imported[field] !== existing[field]) {
        rowErrors.push(`${field} is immutable and does not match the existing reference record`);
      }
    }

    if (!REVIEW_STATUS_SET.has(imported.reviewerStatus)) {
      rowErrors.push(`reviewerStatus must be one of: ${REVIEW_STATUSES.join(', ')}`);
    }

    const merged = { ...existing };
    // Immutable provenance/output fields always come from the existing record.
    for (const field of IMMUTABLE_FIELDS) merged[field] = existing[field];

    for (const field of REVIEWER_FIELDS) {
      if (imported[field] !== undefined) merged[field] = imported[field];
    }
    merged.proposedCorrectedTamil = normalizeProposedTamil(imported.proposedCorrectedTamil);
    merged.reviewerComments = typeof imported.reviewerComments === 'string'
      ? imported.reviewerComments.trim()
      : '';
    merged.reviewedBy = isNonEmptyString(imported.reviewedBy) ? imported.reviewedBy.trim() : null;
    merged.reviewedAt = isNonEmptyString(imported.reviewedAt) ? imported.reviewedAt.trim() : null;

    const validationErrors = [
      ...rowErrors,
      ...validateReferenceRecord(merged).errors,
      ...validateReviewerFields(merged),
    ];
    if (validationErrors.length) {
      errors.push({ id, errors: validationErrors });
      continue;
    }
    updates.set(id, merged);
    if (REVIEWER_FIELDS.some((field) => !Object.is(merged[field], existing[field]))) {
      changedIds.add(id);
    }
  }

  if (errors.length) throw new ReviewImportError(errors);
  const mergedRecords = existingRecords.map((record) => (
    updates.has(record.id) ? updates.get(record.id) : { ...record }
  ));
  return {
    records: mergedRecords,
    changedIds: [...changedIds],
    statusCounts: statusCounts(mergedRecords),
  };
}

function isIsolatedSourceTerm(sourceText) {
  if (!isNonEmptyString(sourceText)) return false;
  const normalized = normalizeSourceForRegistry(sourceText);
  if (!normalized) return false;
  if (!/^[a-z][a-z'’\- ]{0,60}$/u.test(normalized)) return false;
  const words = normalized.split(' ');
  return words.length >= 1 && words.length <= 4;
}

function isSafeTargetTamil(value) {
  if (!isNonEmptyString(value)) return false;
  const trimmed = value.trim();
  if (trimmed.length > 120) return false;
  if (!TAMIL_PATTERN.test(trimmed)) return false;
  if (PLACEHOLDER_PATTERN.test(trimmed)) return false;
  if (/[\u0000-\u001F\u007F]/u.test(trimmed)) return false;
  if (trimmed.includes('\n') || trimmed.includes('\r')) return false;
  return true;
}

function domainForContext(context) {
  if (GRAMMAR_CONTEXT_SET.has(context)) return 'grammar';
  if (VOCABULARY_CONTEXT_SET.has(context)) return 'vocabulary';
  return null;
}

function decideCorrectionIncorporation(record) {
  const validation = validateReviewRecord(record);
  const base = {
    recordId: record && record.id ? record.id : null,
    reviewerStatus: record && record.reviewerStatus ? record.reviewerStatus : null,
    englishSource: record && record.englishSource ? record.englishSource : null,
    context: record && record.context ? record.context : null,
    enhancedTamil: record && record.enhancedTamil ? record.enhancedTamil : null,
    proposedCorrectedTamil: record ? normalizeProposedTamil(record.proposedCorrectedTamil) : null,
  };
  if (!validation.valid) {
    return {
      ...base,
      action: 'NO_CHANGE_INVALID_RECORD',
      strategy: 'INVALID_RECORD',
      reason: validation.errors.join('; '),
      mapping: null,
    };
  }
  if (record.reviewerStatus !== 'APPROVED') {
    return {
      ...base,
      action: 'NO_PROMOTION',
      strategy: 'PENDING_OR_NON_APPROVED',
      reason: `reviewerStatus=${record.reviewerStatus}; keep pending/unchanged until a human reviewer approves`,
      mapping: null,
    };
  }

  const domain = domainForContext(record.context);
  const isTermRecord = record.category === 'grammar_terminology'
    || record.category === 'vocabulary_terminology';
  const isolatedTerm = isTermRecord && isIsolatedSourceTerm(record.englishSource);
  const proposed = normalizeProposedTamil(record.proposedCorrectedTamil);

  if (!isolatedTerm) {
    return {
      ...base,
      action: proposed && proposed !== record.enhancedTamil.trim()
        ? 'ROUTE_NON_GLOSSARY_CORRECTION'
        : 'RECORD_CONFIRMED_REFERENCE_ONLY',
      strategy: 'NON_GLOSSARY_CORRECTION',
      reason: 'Approved correction is not an isolated terminology mapping; do not add to the isolated-term glossary. Review as a sentence/explanation rule separately.',
      mapping: null,
    };
  }
  if (!domain) {
    return {
      ...base,
      action: 'KEEP_PENDING',
      strategy: 'AMBIGUOUS_GENERAL_CONTEXT',
      reason: 'Cannot promote a term from general/missing context; glossary mappings must stay context-specific.',
      mapping: null,
    };
  }
  const expectedDomain = record.category === 'grammar_terminology' ? 'grammar' : 'vocabulary';
  if (domain !== expectedDomain) {
    return {
      ...base,
      action: 'KEEP_PENDING',
      strategy: 'CONTEXT_DOMAIN_MISMATCH',
      reason: `Record category domain (${expectedDomain}) does not match context domain (${domain}).`,
      mapping: null,
    };
  }
  if (record.terminologyStatus === 'AMBIGUOUS') {
    return {
      ...base,
      action: 'KEEP_PENDING',
      strategy: 'AMBIGUOUS_TERMINOLOGY',
      reason: 'Reviewer marked terminology ambiguous; keep pending until resolved.',
      mapping: null,
    };
  }
  if (!isSafeTargetTamil(proposed)) {
    return {
      ...base,
      action: 'KEEP_PENDING',
      strategy: 'UNSAFE_TARGET_TAMIL',
      reason: 'proposedCorrectedTamil must be a short single-line Tamil term without placeholder/control tokens.',
      mapping: null,
    };
  }

  const mapping = {
    id: `reviewed:${record.id}`,
    sourceText: record.englishSource.trim(),
    normalizedSource: normalizeSourceForRegistry(record.englishSource),
    tamil: proposed,
    contexts: [record.context],
    domain,
    status: 'APPROVED',
    humanApproved: true,
    approvedBy: record.reviewedBy,
    approvedAt: record.reviewedAt,
    sourceRecordId: record.id,
  };
  return {
    ...base,
    action: 'PROMOTE_TO_ACTIVE_REGISTRY',
    strategy: 'GLOSSARY_MAPPING',
    reason: 'Human-approved context-specific isolated term with preserved meaning; safe to promote.',
    mapping,
  };
}

function mappingsConflict(a, b) {
  if (!a || !b) return false;
  if (a.normalizedSource !== b.normalizedSource) return false;
  const aContexts = Array.isArray(a.contexts) ? a.contexts : [];
  const bContexts = Array.isArray(b.contexts) ? b.contexts : [];
  if (!aContexts.some((c) => bContexts.includes(c))) return false;
  return a.tamil.trim() !== b.tamil.trim();
}

function promoteApprovedRecords(records, existingActiveMappings = []) {
  const active = Array.isArray(existingActiveMappings)
    ? existingActiveMappings.map((m) => ({ ...m }))
    : [];
  const decisions = [];
  const conflicts = [];
  const nonGlossaryCorrections = [];

  for (const record of records || []) {
    const decision = decideCorrectionIncorporation(record);
    if (decision.action === 'ROUTE_NON_GLOSSARY_CORRECTION') {
      nonGlossaryCorrections.push(decision);
    }
    if (!decision.mapping) {
      decisions.push(decision);
      continue;
    }
    const conflictWith = active.find((mapping) => mappingsConflict(mapping, decision.mapping));
    const duplicate = active.some((mapping) => (
      mapping.normalizedSource === decision.mapping.normalizedSource
      && mapping.tamil === decision.mapping.tamil
      && Array.isArray(mapping.contexts)
      && mapping.contexts.includes(decision.mapping.contexts[0])
    ));
    if (conflictWith) {
      const blocked = {
        ...decision,
        action: 'KEEP_PENDING_CONFLICT',
        reason: `Conflicts with already-active mapping ${conflictWith.id} for the same source/context.`,
        mapping: null,
      };
      conflicts.push({ recordId: record.id, existingMappingId: conflictWith.id });
      decisions.push(blocked);
      continue;
    }
    if (duplicate) {
      decisions.push({ ...decision, action: 'ALREADY_ACTIVE', reason: 'Identical mapping is already active.' });
      continue;
    }
    active.push(decision.mapping);
    decisions.push(decision);
  }

  return {
    activeMappings: active,
    decisions,
    conflicts,
    nonGlossaryCorrections,
    promotedCount: decisions.filter((d) => d.action === 'PROMOTE_TO_ACTIVE_REGISTRY').length,
    pendingOrUnchangedCount: decisions.filter((d) => ![
      'PROMOTE_TO_ACTIVE_REGISTRY',
      'ALREADY_ACTIVE',
    ].includes(d.action)).length,
  };
}

module.exports = {
  ALLOWED_CONTEXTS,
  ALLOWED_CATEGORIES,
  MEANING_PRESERVATION_STATUSES,
  TERMINOLOGY_STATUSES,
  REVIEW_STATUSES,
  CSV_COLUMNS,
  ReviewImportError,
  statusCounts,
  validateReferenceRecord,
  validateReviewRecord,
  validateReviewerFields,
  buildReviewExportJson,
  buildReviewExportCsv,
  parseCsv,
  parseReviewImport,
  mergeReviewImport,
  decideCorrectionIncorporation,
  promoteApprovedRecords,
  _internal: {
    isIsolatedSourceTerm,
    isSafeTargetTamil,
    normalizeProposedTamil,
    mappingsConflict,
  },
};
