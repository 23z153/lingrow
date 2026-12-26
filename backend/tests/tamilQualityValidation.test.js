'use strict';

const fs = require('fs');
const path = require('path');
const {
  GRAMMAR_TERMS,
  VOCABULARY_TERMS,
  SENTENCE_RULES,
  enhanceTamilTranslation,
  _internal,
} = require('../src/services/tamilTerminologyEnhancer');
const {
  REVIEW_STATUSES,
  ACTIVE_APPROVED_MAPPINGS,
  PENDING_CANDIDATE_MAPPINGS,
  findApprovedMapping,
  getRegistrySnapshot,
} = require('../src/services/tamilReviewedTerminologyRegistry');
const workflow = require('../src/services/tamilReviewWorkflow');

function pendingRecord(overrides = {}) {
  return {
    id: 'fixture-record-1',
    category: 'grammar_terminology',
    subcategory: 'grammar_term',
    label: 'Subject',
    englishSource: 'Subject',
    context: 'grammar_title',
    originalIndicTrans2Tamil: 'பொருள்',
    enhancedTamil: 'எழுவாய்',
    proposedCorrectedTamil: null,
    reviewerStatus: 'PENDING_REVIEW',
    reviewerComments: '',
    meaningPreservationStatus: 'UNREVIEWED',
    terminologyStatus: 'UNREVIEWED',
    confidence: null,
    uncertainty: 'Not human-reviewed.',
    reviewedBy: null,
    reviewedAt: null,
    requiresHumanReview: true,
    ...overrides,
  };
}

function approvedRecord(overrides = {}) {
  return pendingRecord({
    reviewerStatus: 'APPROVED',
    proposedCorrectedTamil: 'எழுவாய்',
    meaningPreservationStatus: 'PRESERVED',
    terminologyStatus: 'CORRECT',
    confidence: 0.95,
    uncertainty: '',
    reviewedBy: 'Tamil Reviewer A',
    reviewedAt: '2026-12-27T10:00:00.000Z',
    ...overrides,
  });
}

describe('Phase 3 reviewed terminology registry separation', () => {
  test('production reviewed registry has zero human-approved active mappings and all 42 candidates pending', () => {
    expect(REVIEW_STATUSES).toEqual([
      'PENDING_REVIEW',
      'APPROVED',
      'CORRECTION_REQUIRED',
      'REJECTED',
      'NEEDS_CONTEXT',
    ]);
    expect(ACTIVE_APPROVED_MAPPINGS).toHaveLength(0);
    expect(PENDING_CANDIDATE_MAPPINGS).toHaveLength(42);
    const snapshot = getRegistrySnapshot();
    expect(snapshot.activeApprovedCount).toBe(0);
    expect(snapshot.pendingCount).toBe(42);
    expect(snapshot.humanReviewPerformed).toBe(false);
    for (const mapping of PENDING_CANDIDATE_MAPPINGS) {
      expect(mapping.status).toBe('PENDING_REVIEW');
      expect(mapping.humanApproved).toBe(false);
      expect(mapping.contexts.length).toBeGreaterThan(0);
    }
    expect(Object.keys(GRAMMAR_TERMS)).toHaveLength(29);
    expect(Object.keys(VOCABULARY_TERMS)).toHaveLength(13);
    expect(GRAMMAR_TERMS['modal verb'].apply).toBe(false);
    expect(VOCABULARY_TERMS.expression.apply).toBe(false);
  });

  test('pending mappings stay inactive and cannot be picked up as approved', () => {
    const snapshot = getRegistrySnapshot();
    expect(findApprovedMapping('Subject', 'grammar_title', snapshot.pendingCandidateMappings)).toBeNull();
    expect(findApprovedMapping('Subject', 'grammar_title', ACTIVE_APPROVED_MAPPINGS)).toBeNull();
    const fakeApproved = snapshot.pendingCandidateMappings.map((m) => ({
      ...m,
      id: 'reviewed:' + m.id,
      status: 'APPROVED',
      humanApproved: true,
      tamil: m.proposedTamil,
      approvedBy: 'Reviewer',
      approvedAt: '2026-12-27T10:00:00.000Z',
    }));
    // Phase 2 enabled candidates were not in pending list shape with `tamil`.
    const activeLookup = fakeApproved.filter((m) => m.proposedTamil).map((m) => ({
      ...m,
      tamil: m.proposedTamil,
    }));
    expect(findApprovedMapping('Subject', 'grammar_title', activeLookup)).not.toBeNull();
    // Missing humanApproved/status flags must never be treated as active.
    const unapprovedShape = activeLookup.map((m) => ({ ...m, humanApproved: false }));
    expect(findApprovedMapping('Subject', 'grammar_title', unapprovedShape)).toBeNull();
  });

  test('grammar and vocabulary contexts remain isolated, including general/unknown', () => {
    expect(enhanceTamilTranslation({
      sourceText: 'Subject',
      translatedText: 'பொருள்',
      context: 'grammar_title',
    })).toBe('எழுவாய்');
    expect(enhanceTamilTranslation({
      sourceText: 'Subject',
      translatedText: 'பொருள்',
      context: 'vocab_word',
    })).toBe('பொருள்');
    expect(enhanceTamilTranslation({
      sourceText: 'Meaning',
      translatedText: 'அர்த்தம்',
      context: 'vocab_meaning',
    })).toBe('அர்த்தம்');
    expect(enhanceTamilTranslation({
      sourceText: 'Meaning',
      translatedText: 'அர்த்தம்',
      context: 'grammar_title',
    })).toBe('அர்த்தம்');
    for (const context of ['general', undefined, 'unknown_context', null]) {
      expect(enhanceTamilTranslation({
        sourceText: 'Subject',
        translatedText: 'பொருள்',
        context,
      })).toBe('பொருள்');
    }
  });
});

describe('Phase 3 review export / import and no auto-approval', () => {
  test('JSON export/import preserves original and enhanced outputs verbatim', () => {
    const record = pendingRecord();
    const exported = workflow.buildReviewExportJson([record], { exportedAt: '2026-12-26T10:00:00.000Z' });
    expect(exported.metadata.statusCounts.PENDING_REVIEW).toBe(1);
    expect(exported.metadata.humanReviewCompleted).toBe(false);
    const parsed = workflow.parseReviewImport(JSON.stringify(exported), 'json');
    const merged = workflow.mergeReviewImport([record], parsed);
    expect(merged.records[0]).toEqual(record);
    expect(merged.records[0].originalIndicTrans2Tamil).toBe('பொருள்');
    expect(merged.records[0].enhancedTamil).toBe('எழுவாய்');
    expect(merged.records[0].reviewerStatus).toBe('PENDING_REVIEW');
  });

  test('CSV export/import round-trips Tamil and reviewer fields; originals stay immutable', () => {
    const original = pendingRecord();
    const approved = approvedRecord({ reviewerComments: 'Reviewed Tamil term; meaning preserved.' });
    const csv = workflow.buildReviewExportCsv([approved]);
    expect(csv).toContain('originalIndicTrans2Tamil,enhancedTamil,proposedCorrectedTamil');
    const parsed = workflow.parseReviewImport(csv, 'csv');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].proposedCorrectedTamil).toBe('எழுவாய்');
    expect(parsed[0].reviewedBy).toBe('Tamil Reviewer A');
    expect(parsed[0].confidence).toBe(0.95);
    const merged = workflow.mergeReviewImport([original], parsed);
    expect(merged.records[0].reviewerStatus).toBe('APPROVED');
    expect(merged.records[0].originalIndicTrans2Tamil).toBe('பொருள்');
    expect(merged.records[0].enhancedTamil).toBe('எழுவாய்');
    expect(merged.changedIds).toEqual([original.id]);

    // CSV parser handles quotes, commas, and newlines.
    const tricky = workflow.buildReviewExportCsv([
      pendingRecord({ reviewerComments: 'Line one "quoted", ok\nLine two' }),
    ]);
    const rows = workflow.parseCsv(tricky);
    expect(rows[0].reviewerComments).toBe('Line one "quoted", ok\nLine two');
  });

  test('rejects immutable-field tampering, unknown ids, invalid context, duplicate ids', () => {
    const original = pendingRecord();
    expect(() => workflow.mergeReviewImport([original], [
      approvedRecord({ enhancedTamil: 'மற்றொரு சொல்' }),
    ])).toThrow(/immutable/u);
    expect(() => workflow.mergeReviewImport([original], [
      approvedRecord({ id: 'unknown-id' }),
    ])).toThrow(/unknown record id/u);
    const invalidContext = approvedRecord({ context: 'not_a_context' });
    expect(workflow.validateReviewRecord(invalidContext).valid).toBe(false);
    expect(() => workflow.mergeReviewImport([original], [approvedRecord(), approvedRecord()]))
      .toThrow(/duplicate id/u);
    expect(() => workflow.mergeReviewImport([original], [approvedRecord({ reviewerStatus: 'AI_APPROVED' })]))
      .toThrow(/reviewerStatus/u);
  });

  test('never auto-marks APPROVED: reviewer identity, timestamp, Tamil correction, and meaning are mandatory', () => {
    const autoAttempt = pendingRecord({
      reviewerStatus: 'APPROVED',
      proposedCorrectedTamil: 'எழுவாய்',
      meaningPreservationStatus: 'PRESERVED',
      terminologyStatus: 'CORRECT',
    });
    expect(workflow.validateReviewRecord(autoAttempt).valid).toBe(false);
    expect(() => workflow.mergeReviewImport([pendingRecord()], [autoAttempt]))
      .toThrow(workflow.ReviewImportError);

    const missingTamil = approvedRecord({ proposedCorrectedTamil: 'Subject' });
    expect(workflow.validateReviewRecord(missingTamil).valid).toBe(false);
    expect(workflow.validateReviewRecord(approvedRecord({ reviewedBy: null })).valid).toBe(false);
    expect(workflow.validateReviewRecord(approvedRecord({ reviewedAt: 'not-a-date' })).valid).toBe(false);
    expect(workflow.validateReviewRecord(approvedRecord({ meaningPreservationStatus: 'UNREVIEWED' })).valid).toBe(false);
    expect(workflow.validateReviewRecord(approvedRecord({ terminologyStatus: 'AMBIGUOUS' })).valid).toBe(false);
    expect(workflow.validateReviewRecord(approvedRecord({ terminologyStatus: 'CORRECT', proposedCorrectedTamil: 'உரிச்சொல்' })).valid).toBe(false);
    expect(workflow.validateReviewRecord(approvedRecord({ reviewerStatus: 'REJECTED' })).valid).toBe(false);
    expect(workflow.validateReviewRecord(approvedRecord({
      reviewerStatus: 'NEEDS_CONTEXT',
      proposedCorrectedTamil: null,
      reviewerComments: 'Need lesson context',
      meaningPreservationStatus: 'UNREVIEWED',
      terminologyStatus: 'UNREVIEWED',
    })).valid).toBe(false); // UNREVIEWED meaning/terminology statuses also required to be reviewed
  });

  test('valid human review statuses with comments/identity validate', () => {
    for (const status of ['CORRECTION_REQUIRED', 'REJECTED', 'NEEDS_CONTEXT']) {
      const record = approvedRecord({
        reviewerStatus: status,
        proposedCorrectedTamil: null,
        reviewerComments: `Reviewer decision: ${status}`,
        meaningPreservationStatus: 'CHANGED',
        terminologyStatus: 'NEEDS_CORRECTION',
        uncertainty: 'Needs revision',
      });
      expect(workflow.validateReviewRecord(record)).toEqual({ valid: true, errors: [] });
    }
    const validApproved = approvedRecord();
    expect(workflow.validateReviewRecord(validApproved)).toEqual({ valid: true, errors: [] });
  });
});

describe('Phase 3 correction incorporation and promotion pathway', () => {
  test('pending and non-approved records are never promoted', () => {
    const records = [
      pendingRecord(),
      approvedRecord({
        id: 'rejected-1',
        reviewerStatus: 'REJECTED',
        proposedCorrectedTamil: null,
        reviewerComments: 'Wrong term',
        meaningPreservationStatus: 'CHANGED',
        terminologyStatus: 'NEEDS_CORRECTION',
      }),
      approvedRecord({
        id: 'needs-context-1',
        reviewerStatus: 'NEEDS_CONTEXT',
        proposedCorrectedTamil: null,
        reviewerComments: 'Ambiguous without lesson context',
        meaningPreservationStatus: 'UNCERTAIN',
        terminologyStatus: 'AMBIGUOUS',
      }),
    ];
    const result = workflow.promoteApprovedRecords(records, []);
    expect(result.activeMappings).toHaveLength(0);
    expect(result.promotedCount).toBe(0);
    expect(result.decisions.every((d) => d.action === 'NO_PROMOTION')).toBe(true);
  });

  test('approved isolated domain term promotes only for its reviewed context', () => {
    const approved = approvedRecord({
      label: 'Gerund',
      englishSource: 'Gerund',
      originalIndicTrans2Tamil: 'ஜெரண்ட்',
      enhancedTamil: 'ஜெரண்ட்',
      proposedCorrectedTamil: 'வினையெச்சம்',
      terminologyStatus: 'NEEDS_CORRECTION',
    });
    const result = workflow.promoteApprovedRecords([approved], []);
    expect(result.promotedCount).toBe(1);
    expect(result.activeMappings).toHaveLength(1);
    const mapping = result.activeMappings[0];
    expect(mapping).toMatchObject({
      sourceText: 'Gerund',
      normalizedSource: 'gerund',
      tamil: 'வினையெச்சம்',
      contexts: ['grammar_title'],
      status: 'APPROVED',
      humanApproved: true,
      approvedBy: 'Tamil Reviewer A',
      approvedAt: '2026-12-27T10:00:00.000Z',
      sourceRecordId: 'fixture-record-1',
    });

    // Active mapping is used only in the reviewed context; production default stays unchanged.
    expect(enhanceTamilTranslation({
      sourceText: 'Gerund',
      translatedText: 'ஜெரண்ட்',
      context: 'grammar_title',
      reviewedRegistry: result.activeMappings,
    })).toBe('வினையெச்சம்');
    expect(enhanceTamilTranslation({
      sourceText: 'Gerund',
      translatedText: 'ஜெரண்ட்',
      context: 'grammar_rule',
      reviewedRegistry: result.activeMappings,
    })).toBe('ஜெரண்ட்');
    expect(enhanceTamilTranslation({
      sourceText: 'Gerund',
      translatedText: 'ஜெரண்ட்',
      context: 'vocab_word',
      reviewedRegistry: result.activeMappings,
    })).toBe('ஜெரண்ட்');
    expect(enhanceTamilTranslation({
      sourceText: 'Gerund',
      translatedText: 'ஜெரண்ட்',
      context: 'general',
      reviewedRegistry: result.activeMappings,
    })).toBe('ஜெரண்ட்');
    expect(enhanceTamilTranslation({
      sourceText: 'Gerund',
      translatedText: 'ஜெரண்ட்',
      context: 'grammar_title',
    })).toBe('ஜெரண்ட்');
  });

  test('regression for promoted correction: ambiguous modal verb fixture applies only after approval and is idempotent', () => {
    const record = approvedRecord({
      id: 'fixture-modal-verb',
      label: 'Modal verb',
      englishSource: 'Modal verb',
      context: 'grammar_title',
      originalIndicTrans2Tamil: 'மாதிரி வினைச்சொல்',
      enhancedTamil: 'மாதிரி வினைச்சொல்',
      proposedCorrectedTamil: 'விதி வினைச்சொல்',
      terminologyStatus: 'NEEDS_CORRECTION',
    });
    const before = workflow.promoteApprovedRecords([pendingRecord({
      id: record.id,
      label: record.label,
      englishSource: record.englishSource,
      originalIndicTrans2Tamil: record.originalIndicTrans2Tamil,
      enhancedTamil: record.enhancedTamil,
    })], []);
    expect(before.activeMappings).toHaveLength(0);

    const promoted = workflow.promoteApprovedRecords([record], []);
    expect(promoted.promotedCount).toBe(1);
    const registry = promoted.activeMappings;
    const applied = enhanceTamilTranslation({
      sourceText: 'Modal verb',
      translatedText: 'மாதிரி வினைச்சொல்',
      context: 'grammar_title',
      reviewedRegistry: registry,
    });
    expect(applied).toBe('விதி வினைச்சொல்');
    expect(enhanceTamilTranslation({
      sourceText: 'Modal verb',
      translatedText: 'மாதிரி வினைச்சொல்',
      context: 'grammar_title',
    })).toBe('மாதிரி வினைச்சொல்');
    expect(enhanceTamilTranslation({
      sourceText: 'Modal verb.',
      translatedText: 'மாதிரி வினைச்சொல்.',
      context: 'grammar_title',
      reviewedRegistry: registry,
    })).toBe('விதி வினைச்சொல்.');
    expect(enhanceTamilTranslation({
      sourceText: 'Modal verbs',
      translatedText: 'மாதிரி வினைச்சொற்கள்',
      context: 'grammar_title',
      reviewedRegistry: registry,
    })).toBe('மாதிரி வினைச்சொற்கள்');
    const second = enhanceTamilTranslation({
      sourceText: 'Modal verb',
      translatedText: applied,
      context: 'grammar_title',
      reviewedRegistry: registry,
    });
    expect(second).toBe(applied);
  });

  test('approved sentence correction routes to non-glossary strategy, not glossary promotion', () => {
    const record = approvedRecord({
      id: 'fixture-sentence',
      category: 'educational_explanation',
      label: 'Explanation sentence',
      englishSource: 'The present perfect tense describes an action that started in the past.',
      context: 'grammar_explanation',
      originalIndicTrans2Tamil: 'நிகழ்கால சரியான காலம் கடந்த காலத்தில் தொடங்கிய செயலை விவரிக்கிறது.',
      enhancedTamil: 'நிகழ்கால நிறைவு கடந்த காலத்தில் தொடங்கிய செயலை விவரிக்கிறது.',
      proposedCorrectedTamil: 'நிகழ்கால நிறைவு காலம் கடந்த காலத்தில் தொடங்கிய செயலை விவரிக்கிறது.',
      terminologyStatus: 'NEEDS_CORRECTION',
    });
    const decision = workflow.decideCorrectionIncorporation(record);
    expect(decision.strategy).toBe('NON_GLOSSARY_CORRECTION');
    expect(decision.action).toBe('ROUTE_NON_GLOSSARY_CORRECTION');
    expect(decision.mapping).toBeNull();
    const result = workflow.promoteApprovedRecords([record], []);
    expect(result.activeMappings).toHaveLength(0);
    expect(result.nonGlossaryCorrections).toHaveLength(1);
  });

  test('ambiguous general context, domain mismatch, ambiguity flag, and unsafe targets stay pending', () => {
    const generalTerm = approvedRecord({ context: 'general' });
    expect(workflow.decideCorrectionIncorporation(generalTerm).strategy).toBe('AMBIGUOUS_GENERAL_CONTEXT');
    expect(workflow.promoteApprovedRecords([generalTerm], []).activeMappings).toHaveLength(0);

    const domainMismatch = approvedRecord({ category: 'grammar_terminology', context: 'vocab_word' });
    expect(workflow.decideCorrectionIncorporation(domainMismatch).strategy).toBe('CONTEXT_DOMAIN_MISMATCH');

    const ambiguous = approvedRecord({ terminologyStatus: 'AMBIGUOUS' });
    expect(workflow.validateReviewRecord(ambiguous).valid).toBe(false);
    expect(workflow.decideCorrectionIncorporation(ambiguous).action).toBe('NO_CHANGE_INVALID_RECORD');
    expect(workflow.promoteApprovedRecords([ambiguous], []).activeMappings).toHaveLength(0);

    const placeholder = approvedRecord({ terminologyStatus: 'NEEDS_CORRECTION', proposedCorrectedTamil: '\uE000LGTERM0\uE001' });
    expect(workflow.validateReviewRecord(placeholder).valid).toBe(false);
    const invalid = workflow.decideCorrectionIncorporation(placeholder);
    expect(invalid.action).toBe('NO_CHANGE_INVALID_RECORD');
  });

  test('conflicting approved Tamil candidates for same source/context do not auto-resolve', () => {
    const first = workflow.promoteApprovedRecords([approvedRecord()], []);
    expect(first.activeMappings).toHaveLength(1);
    const conflicting = approvedRecord({
      id: 'fixture-record-2',
      proposedCorrectedTamil: 'கருத்து',
      enhancedTamil: 'கருத்து',
      terminologyStatus: 'CORRECT',
    });
    expect(workflow.validateReviewRecord(conflicting).valid).toBe(true);
    const result = workflow.promoteApprovedRecords([conflicting], first.activeMappings);
    expect(result.promotedCount).toBe(0);
    expect(result.activeMappings).toHaveLength(1);
    expect(result.conflicts).toHaveLength(1);
    expect(result.decisions[0].action).toBe('KEEP_PENDING_CONFLICT');
  });
});

describe('Phase 3 enhancer safety, boundaries, placeholders, preservation, idempotence', () => {
  test('exact boundaries prevent partial-word replacement and duplicate/cascading substitution', () => {
    const boundarySentence = 'பொருளில் பொருள்';
    expect(_internal.findDelimitedOccurrences(boundarySentence, 'பொருள்'))
      .toEqual([boundarySentence.lastIndexOf('பொருள்')]);
    expect(_internal.findDelimitedOccurrences('பொருள்கள்', 'பொருள்')).toEqual([]);
    expect(_internal.findDelimitedOccurrences('abcபொருள்xyz', 'பொருள்')).toEqual([]);
    expect(_internal.findDelimitedOccurrences('"பொருள்"', 'பொருள்')).toEqual([1]);

    const partial = 'பொருள்கள் ஒரு அகநிலை சோதனைக்கு உட்படுத்தப்பட்டன.';
    expect(enhanceTamilTranslation({
      sourceText: 'The objects were subjected to a subjective test.',
      translatedText: partial,
      context: 'grammar_rule',
    })).toBe(partial);

    // Multiple occurrences with requireCount=1 must not be partially duplicated.
    const repeatedSubject = 'பொருள் மற்றும் பொருள் தெளிவாக உள்ளன.';
    expect(enhanceTamilTranslation({
      sourceText: 'The subject and the subject are clear.',
      translatedText: repeatedSubject,
      context: 'grammar_explanation',
    })).toBe(repeatedSubject);

    const repeatedTense = 'பதற்றம் மற்றும் பதற்றம் முக்கியம்.';
    const once = enhanceTamilTranslation({
      sourceText: 'Tense and tense are important.',
      translatedText: repeatedTense,
      context: 'grammar_explanation',
    });
    expect(once).toBe('காலம் மற்றும் காலம் முக்கியம்.');
    expect(enhanceTamilTranslation({
      sourceText: 'Tense and tense are important.',
      translatedText: once,
      context: 'grammar_explanation',
    })).toBe(once);
  });

  test('private-use placeholder tokens are always restored and never leak', () => {
    const source = 'The present perfect and present tense forms are useful.';
    const modelOutput = 'நிகழ்கால சரியான காலம் மற்றும் தற்போதைய பதற்றம் பயனுள்ளவை.';
    const enhanced = enhanceTamilTranslation({
      sourceText: source,
      translatedText: modelOutput,
      context: 'grammar_rule',
    });
    expect(enhanced).toBe('நிகழ்கால நிறைவு மற்றும் நிகழ்காலம் பயனுள்ளவை.');
    expect(enhanced).not.toMatch(/[\uE000\uE001]|LGTERM/u);
    expect(enhanceTamilTranslation({
      sourceText: source,
      translatedText: enhanced,
      context: 'grammar_rule',
    })).toBe(enhanced);
  });

  test('adjective-first rule is now idempotent on repeated application', () => {
    const source = 'An adjective describes a noun or a pronoun.';
    const modelOutput = 'ஒரு பெயர்ச்சொல் ஒரு பெயர்ச்சொல் அல்லது பிரதிபெயரை விவரிக்கிறது.';
    const first = enhanceTamilTranslation({
      sourceText: source,
      translatedText: modelOutput,
      context: 'grammar_rule',
    });
    expect(first).toBe('ஒரு உரிச்சொல் ஒரு பெயர்ச்சொல் அல்லது பிரதிபெயரை விவரிக்கிறது.');
    const second = enhanceTamilTranslation({
      sourceText: source,
      translatedText: first,
      context: 'grammar_rule',
    });
    expect(second).toBe(first);

    const pluralSource = 'Adjectives describe nouns.';
    const pluralOutput = 'பெயர்ச்சொற்கள் பெயர்ச்சொற்களை விவரிக்கின்றன.';
    const pluralFirst = enhanceTamilTranslation({
      sourceText: pluralSource,
      translatedText: pluralOutput,
      context: 'grammar_rule',
    });
    expect(enhanceTamilTranslation({
      sourceText: pluralSource,
      translatedText: pluralFirst,
      context: 'grammar_rule',
    })).toBe(pluralFirst);
  });

  test('preserves proper nouns, numbers, dates, punctuation, quotes, code, abbreviations, mixed script, and long paragraphs', () => {
    const passthroughCases = [
      {
        source: 'Ravi moved to Chennai on 15 August 2026.',
        translated: 'ரவி 15 ஆகஸ்ட் 2026 அன்று சென்னைக்கு மாறினார்.',
        context: 'grammar_explanation',
      },
      {
        source: 'Use `console.log("done")` after step 2; e.g. check the output, i.e. the final line.',
        translated: 'படி 2 க்குப் பிறகு `console.log("done")` ஐப் பயன்படுத்தவும்; எ.கா. வெளியீட்டைச் சரிபார்க்கவும், அ.த. இறுதி வரி.',
        context: 'grammar_instruction',
      },
      {
        source: 'The Tamil word "விடியல்" means dawn.',
        translated: 'தமிழ் சொல் "விடியல்" என்பது விடியல் என்பதாகும்.',
        context: 'vocab_example',
      },
      {
        source: 'Version 3.2.1 was released on 2026-12-26 at 14:30.',
        translated: 'பதிப்பு 3.2.1 2026-12-26 அன்று 14:30 மணிக்கு வெளியிடப்பட்டது.',
        context: 'general',
      },
    ];
    for (const c of passthroughCases) {
      expect(enhanceTamilTranslation({
        sourceText: c.source,
        translatedText: c.translated,
        context: c.context,
      })).toBe(c.translated);
    }

    const withCode = 'Use `x = 5` with the present perfect tense and 3 examples.';
    const translatedCode = '`x = 5` ஐ நிகழ்கால சரியான காலம் மற்றும் 3 எடுத்துக்காட்டுகளுடன் பயன்படுத்தவும்.';
    const enhanced = enhanceTamilTranslation({
      sourceText: withCode,
      translatedText: translatedCode,
      context: 'grammar_explanation',
    });
    expect(enhanced).toBe('`x = 5` ஐ நிகழ்கால நிறைவு மற்றும் 3 எடுத்துக்காட்டுகளுடன் பயன்படுத்தவும்.');
    expect(enhanced).toContain('`x = 5`');
    expect(enhanced).toContain('3');
    expect(enhanced).not.toMatch(/[\uE000\uE001]/u);
    expect(enhanceTamilTranslation({
      sourceText: withCode,
      translatedText: enhanced,
      context: 'grammar_explanation',
    })).toBe(enhanced);

    const longSource = 'Grammar helps learners. It gives them confidence. Practice makes perfect.';
    const longTranslated = 'இலக்கணம் கற்பவர்களுக்கு உதவுகிறது. அது அவர்களுக்கு நம்பிக்கையைத் தருகிறது. பயிற்சி முழுமையைத் தருகிறது.';
    expect(enhanceTamilTranslation({
      sourceText: longSource,
      translatedText: longTranslated,
      context: 'grammar_explanation',
    })).toBe(longTranslated);
  });

  test('invalid, empty, missing, or mismatched input safely returns provider output unchanged', () => {
    expect(enhanceTamilTranslation({
      sourceText: '',
      translatedText: 'எழுவாய்',
      context: 'grammar_title',
    })).toBe('எழுவாய்');
    expect(enhanceTamilTranslation({
      sourceText: 'Subject',
      translatedText: '',
      context: 'grammar_title',
    })).toBe('');
    expect(enhanceTamilTranslation({
      sourceText: 'Subject',
      translatedText: '   ',
      context: 'grammar_title',
    })).toBe('   ');
    expect(enhanceTamilTranslation({
      translatedText: 'எழுவாய்',
      context: 'grammar_title',
    })).toBe('எழுவாய்');
    expect(enhanceTamilTranslation()).toBeUndefined();
    expect(enhanceTamilTranslation({
      sourceText: 'Subject',
      translatedText: 'பொருள்',
    })).toBe('பொருள்');
    expect(enhanceTamilTranslation({
      sourceText: 'Subject.',
      translatedText: 'பொருள்.',
      context: 'grammar_title',
    })).toBe('எழுவாய்.');
    // Sentence-count mismatch fallback keeps provider output.
    const mismatched = enhanceTamilTranslation({
      sourceText: 'The subject is clear. The object is clear.',
      translatedText: 'பொருள் தெளிவாக உள்ளது.',
      context: 'grammar_explanation',
    });
    expect(mismatched).toBe('பொருள் தெளிவாக உள்ளது.');
  });

  test('all enhancer rules expose guarded structure and unique ids', () => {
    const ruleIds = SENTENCE_RULES.map((r) => r.id);
    expect(new Set(ruleIds).size).toBe(SENTENCE_RULES.length);
    for (const rule of SENTENCE_RULES) {
      expect(Array.isArray(rule.groups)).toBe(true);
      expect(rule.groups.length).toBeGreaterThan(0);
      expect(Array.isArray(rule.requirements)).toBe(true);
      expect(rule.requirements.length).toBeGreaterThan(0);
      expect(Array.isArray(rule.replacements)).toBe(true);
      expect(rule.replacements.length).toBeGreaterThan(0);
      for (const replacement of rule.replacements) {
        expect(typeof replacement.find).toBe('string');
        expect(replacement.find.length).toBeGreaterThan(0);
        expect(typeof replacement.replace).toBe('string');
        expect(replacement.replace.length).toBeGreaterThan(0);
      }
    }
  });

  test('generated reference dataset (if present) is valid, unique, and entirely PENDING_REVIEW', () => {
    const datasetPath = path.resolve(__dirname, '..', '..', 'docs', 'stitch', 'dragon-academy',
      'verification', 'indictrans2-tamil-quality-validation', 'tamil-reference-dataset.json');
    if (!fs.existsSync(datasetPath)) return;
    const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
    expect(Array.isArray(dataset.records)).toBe(true);
    expect(dataset.records.length).toBeGreaterThanOrEqual(100);
    expect(dataset.metadata.humanReviewPerformed).toBe(false);
    const ids = new Set();
    const requiredFields = [
      'id', 'englishSource', 'context', 'originalIndicTrans2Tamil', 'enhancedTamil',
      'proposedCorrectedTamil', 'reviewerStatus', 'reviewerComments',
      'meaningPreservationStatus', 'terminologyStatus', 'confidence', 'uncertainty',
    ];
    for (const record of dataset.records) {
      expect(ids.has(record.id)).toBe(false);
      ids.add(record.id);
      for (const field of requiredFields) {
        expect(Object.prototype.hasOwnProperty.call(record, field)).toBe(true);
      }
      expect(record.reviewerStatus).toBe('PENDING_REVIEW');
      expect(record.proposedCorrectedTamil).toBeNull();
      expect(record.reviewedBy).toBeNull();
      expect(record.reviewedAt).toBeNull();
      expect(workflow.validateReferenceRecord(record).valid).toBe(true);
    }
    const byCategory = dataset.metadata.counts.byCategory;
    expect(byCategory.grammar_terminology).toBe(29);
    expect(byCategory.vocabulary_terminology).toBe(13);
    expect(byCategory.context_sensitive_word).toBe(36);
    for (const word of ['subject', 'object', 'present', 'mean', 'right', 'fair', 'fine',
      'sentence', 'clause', 'case', 'expression', 'practice']) {
      const matches = dataset.records.filter((r) =>
        r.category === 'context_sensitive_word'
        && r.englishSource.toLowerCase().includes(word));
      expect(matches.length).toBeGreaterThanOrEqual(3);
    }
    const workflowPreview = workflow.promoteApprovedRecords(dataset.records, []);
    expect(workflowPreview.activeMappings).toHaveLength(0);
    expect(workflowPreview.promotedCount).toBe(0);
  });
});
