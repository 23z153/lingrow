const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const GrammarTopic = require('./models/GrammarTopic');

function resolveQBankDir() {
  const candidates = [
    process.env.QBANK_DIR,
    path.join(__dirname, '..', '..', 'LinGrow_QBank'),
    path.join(__dirname, '..', 'LinGrow_QBank'),
    path.join(process.cwd(), 'LinGrow_QBank'),
    path.join(process.cwd(), '..', 'LinGrow_QBank'),
    'D:\\LinGrow_QBank',
  ];
  return candidates.find((c) => c && fs.existsSync(c)) || path.join(__dirname, '..', '..', 'LinGrow_QBank');
}

const QBANK_DIR = resolveQBankDir();

const CANONICAL_CATEGORIES = {
  'PARTS OF SPEECH': 'Parts of Speech',
  'SUBJECT–VERB AGREEMENT': 'Subject-Verb Agreement',
  'SUBJECT-VERB AGREEMENT': 'Subject-Verb Agreement',
  'BE, HAVE & DO': 'Be, Have & Do',
  'VERBS & VERB FORMS': 'Verbs & Verb Forms',
  'GERUNDS & INFINITIVES': 'Gerunds & Infinitives',
  'PHRASES & CLAUSES': 'Phrases & Clauses',
  'ACTIVE & PASSIVE VOICE': 'Active & Passive Voice',
  'PUNCTUATION & CAPITALIZATION': 'Punctuation & Capitalization',
  'COMMON BEGINNER ERRORS': 'Common Beginner Errors',
  'DETERMINERS & QUANTIFIERS': 'Determiners & Quantifiers',
};

const OPTION_MAP = {
  'Option A': 0,
  'Option B': 1,
  'Option C': 2,
  'Option D': 3,
  'A': 0,
  'B': 1,
  'C': 2,
  'D': 3,
};

function formatCategory(unitStr) {
  if (!unitStr) return { unit: 'General', category: 'General', unitNum: 1 };

  let unitNum = 1;
  const numMatch = unitStr.match(/UNIT\s+(\d+)/i);
  if (numMatch) unitNum = parseInt(numMatch[1], 10);

  const parts = unitStr.split('—').map((s) => s.trim());
  if (parts.length > 1) {
    const rawCat = parts[1].trim();
    if (CANONICAL_CATEGORIES[rawCat.toUpperCase()]) {
      return { unit: unitStr, category: CANONICAL_CATEGORIES[rawCat.toUpperCase()], unitNum };
    }
    const cat = rawCat.toLowerCase().split(' ').map((w) => {
      if (w === '&') return '&';
      if (w === 'and') return 'and';
      if (w === 'of') return 'of';
      if (w === 'in') return 'in';
      if (w === 'for') return 'for';
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ');
    return { unit: unitStr, category: cat, unitNum };
  }
  return { unit: unitStr, category: unitStr, unitNum };
}

function deriveLevel(unitNum) {
  if (unitNum <= 9) return 'Beginner';
  if (unitNum <= 18) return 'Intermediate';
  return 'Advanced';
}

/**
 * Merges incoming QBank questions with existing questions so that existing
 * MongoDB question `_id`s and `questionId`s are preserved across re-imports.
 */
function mergeQuestionsPreservingIds(existingQuestions = [], incomingQuestions = []) {
  const byQuestionId = new Map();
  const byText = new Map();
  for (const eq of existingQuestions) {
    if (eq.questionId) byQuestionId.set(String(eq.questionId), eq);
    if (eq.question) byText.set(String(eq.question).trim().toLowerCase(), eq);
  }

  return incomingQuestions.map((iq) => {
    const match =
      (iq.questionId && byQuestionId.get(String(iq.questionId))) ||
      byText.get(String(iq.question).trim().toLowerCase());
    if (match && match._id) {
      return {
        _id: match._id,
        questionId: match.questionId || iq.questionId,
        question: iq.question,
        options: iq.options,
        correctAnswer: iq.correctAnswer,
        explanation: iq.explanation,
        source: iq.source,
      };
    }
    return iq;
  });
}

async function importQuestionBank(qbankDir = QBANK_DIR) {
  if (!fs.existsSync(qbankDir)) {
    throw new Error(`Question bank directory not found at: ${qbankDir}`);
  }

  const files = fs.readdirSync(qbankDir).filter((f) => f.endsWith('.json'));
  if (files.length === 0) {
    throw new Error(`No JSON question files found in: ${qbankDir}`);
  }

  console.log(`[QBank Import] Reading ${files.length} question bank files from: ${qbankDir}`);

  const parsedTopics = [];
  let totalQuestionsCount = 0;
  const categoryStats = {};

  for (const file of files) {
    const fullPath = path.join(qbankDir, file);
    const content = JSON.parse(fs.readFileSync(fullPath, 'utf8'));

    const { unit, category, unitNum } = formatCategory(content.unit);
    const level = deriveLevel(unitNum);
    const topicId = content.topicId || (parseInt(file.replace(/\D/g, ''), 10) || 1);
    const title = content.topicName || `Topic ${topicId}`;

    const questions = (content.questions || []).map((q, idx) => {
      const options = [
        String(q.optionA || '').trim(),
        String(q.optionB || '').trim(),
        String(q.optionC || '').trim(),
        String(q.optionD || '').trim(),
      ];
      const correctAnswer = OPTION_MAP[q.correctOption] ?? 0;
      return {
        questionId: q.questionId || `T${String(topicId).padStart(3, '0')}-Q${String(idx + 1).padStart(3, '0')}`,
        question: String(q.questionText || '').trim(),
        options,
        correctAnswer,
        explanation: String(q.explanation || '').trim(),
        source: q.source || null,
      };
    });

    totalQuestionsCount += questions.length;
    categoryStats[category] = (categoryStats[category] || 0) + questions.length;

    parsedTopics.push({
      topicId,
      title,
      unit,
      category,
      level,
      description: `Comprehensive grammar question set and practice exercises on ${title} (${category}).`,
      ruleSummary: `Core principles, usage guidelines, and practical examples for ${title}.`,
      questionCount: questions.length,
      questions,
    });
  }

  parsedTopics.sort((a, b) => a.topicId - b.topicId);

  let createdCount = 0;
  let updatedCount = 0;

  // Guard: refuse to overwrite #6–#9 if the 4 seeded Intermediate/Advanced topics
  // are still sitting there — migrateGrammarTopics6To9.js MUST run first.
  const { SEEDED_TITLE_SET } = require('./migrateGrammarTopics6To9');
  const unmigrated = await GrammarTopic.find({
    topicId: { $in: [6, 7, 8, 9] },
    title: { $in: [...SEEDED_TITLE_SET] },
  })
    .select('topicId title')
    .lean();
  if (unmigrated.length > 0) {
    const list = unmigrated.map((u) => `#${u.topicId} "${u.title}"`).join(', ');
    throw new Error(
      `Refusing to run importQBank before migration. Found seeded topic(s) still at topicId 6–9: ${list}. Run "node src/migrateGrammarTopics6To9.js" first.`
    );
  }

  // Safe non-destructive upsert by topicId:
  // - Never deletes existing documents (keeps #244–#248 and any admin-created topics).
  // - Preserves existing topic `_id`.
  // - Preserves existing question `_id` and `questionId`.
  // - Preserves `lesson` and any existing `videoUrl`.
  for (const t of parsedTopics) {
    const existing = await GrammarTopic.findOne({ topicId: t.topicId });
    if (!existing) {
      await GrammarTopic.create({
        ...t,
        videoUrl: '',
      });
      createdCount += 1;
      continue;
    }

    const mergedQuestions = mergeQuestionsPreservingIds(existing.questions, t.questions);
    const updateSet = {
      title: t.title,
      unit: t.unit,
      category: t.category,
      level: t.level,
      questionCount: mergedQuestions.length,
      questions: mergedQuestions,
    };

    // Only set placeholder description/ruleSummary if missing, so curated summaries survive.
    if (!existing.description) updateSet.description = t.description;
    if (!existing.ruleSummary) updateSet.ruleSummary = t.ruleSummary;

    await GrammarTopic.updateOne({ _id: existing._id }, { $set: updateSet });
    updatedCount += 1;
  }

  // Invalidate route cache if loaded in the same process.
  try {
    const grammarRoutes = require('./routes/grammar');
    if (typeof grammarRoutes.invalidateTopicCache === 'function') {
      grammarRoutes.invalidateTopicCache();
    }
  } catch (_) {}

  console.log(`[QBank Import] Upsert complete: ${createdCount} created, ${updatedCount} updated, 0 deleted (${totalQuestionsCount} questions processed).`);
  console.log(`\n--- Question Bank Summary by Category ---`);
  for (const [cat, count] of Object.entries(categoryStats).sort((a, b) => b[1] - a[1])) {
    console.log(`  • ${cat.padEnd(30)}: ${count} questions`);
  }

  return {
    topicsCount: parsedTopics.length,
    createdCount,
    updatedCount,
    questionsCount: totalQuestionsCount,
    categoryStats,
  };
}

const connectDB = require('./config/db');

// Standalone execution
if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await importQuestionBank();
      await mongoose.disconnect();
      console.log('[db] Disconnected cleanly.');
      process.exit(0);
    } catch (err) {
      console.error('[QBank Import Error]:', err);
      process.exit(1);
    }
  })();
}

module.exports = { importQuestionBank, mergeQuestionsPreservingIds };
