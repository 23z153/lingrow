const router = require('express').Router();
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const User = require('../models/User');
const Passage = require('../models/Passage');
const VocabWord = require('../models/VocabWord');
const DebateTopic = require('../models/DebateTopic');
const StoryPrompt = require('../models/StoryPrompt');
const ReadAloudAttempt = require('../models/ReadAloudAttempt');
const TutorMessage = require('../models/TutorMessage');
const SituationalAttempt = require('../models/SituationalAttempt');
const GrammarTopic = require('../models/GrammarTopic');
const { invalidateTopicCache } = require('./grammar');
const { validateLesson } = require('../services/lessonValidator');
const { getQuestionBankStats, scrapeDepartmentContent } = require('../services/departmentScraperService');
const { hasKey } = require('../services/llmService');

router.use(requireAuth, requireRole('admin'));

/* -------- chatbot monitoring & live student tasks -------- */
router.get('/tutor-logs', async (req, res) => {
  try {
    const logs = await TutorMessage.find().sort({ createdAt: -1 }).limit(100);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/live-student-tasks', async (req, res) => {
  try {
    const readAloud = await ReadAloudAttempt.find().populate('user', 'name email department xp level').sort({ createdAt: -1 }).limit(20);
    const situational = await SituationalAttempt.find().populate('user', 'name email department xp level').sort({ createdAt: -1 }).limit(20);
    res.json({ readAloud, situational });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------- question bank & scraper management -------- */
router.get('/question-bank/stats', async (req, res) => {
  try {
    const stats = await getQuestionBankStats();
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/question-bank/scrape', async (req, res) => {
  try {
    const { department } = req.body;
    const result = await scrapeDepartmentContent(department);
    res.json({
      message: `Automated Department Scraper finished! Generated ${result.passagesCreated} passages, ${result.clipsCreated} listening clips & ${result.storyPromptsCreated || 0} story narration prompts across technical departments.`,
      result,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------- grammar & beginner topics + question bank management -------- */
const VALID_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

function normalizeCorrectAnswer(rawVal, options) {
  if (rawVal === undefined || rawVal === null) return NaN;
  if (typeof rawVal === 'number' && Number.isInteger(rawVal)) {
    return rawVal >= 0 && rawVal <= 3 ? rawVal : NaN;
  }
  const str = String(rawVal).trim();
  if (!str) return NaN;
  if (/^[0-3]$/.test(str)) return Number(str);
  const letterMatch = str.match(/^(?:option\s+)?([a-d])$/i);
  if (letterMatch) {
    return ['A', 'B', 'C', 'D'].indexOf(letterMatch[1].toUpperCase());
  }
  const lower = str.toLowerCase();
  const optionMatchIdx = options.findIndex((opt) => opt.toLowerCase() === lower);
  return optionMatchIdx >= 0 ? optionMatchIdx : NaN;
}

function normalizeQuestionRow(row) {
  if (!row || typeof row !== 'object') {
    return { ok: false, error: 'Invalid question object' };
  }
  const question = String(row.question ?? row.questionText ?? row.prompt ?? row.text ?? '').trim();
  const options = Array.isArray(row.options)
    ? row.options.slice(0, 4).map((o) => String(o ?? '').trim())
    : [
        row.optionA ?? row.option1 ?? row.a ?? row.A,
        row.optionB ?? row.option2 ?? row.b ?? row.B,
        row.optionC ?? row.option3 ?? row.c ?? row.C,
        row.optionD ?? row.option4 ?? row.d ?? row.D,
      ].map((o) => String(o ?? '').trim());

  const rawCorrect = row.correctAnswer ?? row.correct_answer ?? row.correctOption ?? row.answer ?? row.correct;
  const correctAnswer = normalizeCorrectAnswer(rawCorrect, options);
  const explanation = String(row.explanation ?? row.rationale ?? row.reason ?? '').trim();

  if (!question || options.length !== 4 || options.some((o) => !o) || !Number.isInteger(correctAnswer) || correctAnswer < 0 || correctAnswer > 3) {
    return { ok: false, error: 'Question, four non-empty options, and a valid correct answer (A-D or 0-3) are required' };
  }

  return {
    ok: true,
    data: {
      ...(row.questionId ? { questionId: String(row.questionId).trim() } : {}),
      question,
      options,
      correctAnswer,
      explanation: explanation || `Correct answer: ${options[correctAnswer]}.`,
      ...(row.source ? { source: row.source } : {}),
    },
  };
}

function parseCategoryFromUnit(unitStr) {
  if (!unitStr || typeof unitStr !== 'string') return '';
  const parts = unitStr.split(/—|--|-/).map((s) => s.trim()).filter(Boolean);
  if (parts.length > 1) {
    return parts[parts.length - 1]
      .toLowerCase()
      .split(/\s+/)
      .map((w) => (['&', 'and', 'of', 'in', 'for'].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(' ');
  }
  return '';
}

async function resolveNextTopicId(requestedId) {
  if (requestedId !== undefined && requestedId !== null && !isNaN(Number(requestedId))) {
    const num = Number(requestedId);
    if (num > 0) {
      const exists = await GrammarTopic.exists({ topicId: num });
      if (!exists) return num;
    }
  }
  const lastTopic = await GrammarTopic.findOne({}).sort({ topicId: -1 }).select('topicId').lean();
  return (lastTopic && typeof lastTopic.topicId === 'number' ? lastTopic.topicId : 0) + 1;
}

router.get('/grammar-topics', async (req, res) => {
  try {
    const topics = await GrammarTopic.find().sort({ createdAt: -1, topicId: -1 });
    res.json(topics);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/grammar-topics', async (req, res) => {
  try {
    const { title, topicName, category, unit, level, description, ruleSummary, videoUrl, questions, topicId } = req.body;
    const finalTitle = String(title || topicName || '').trim();
    const finalCategory = String(category || parseCategoryFromUnit(unit) || '').trim();
    const finalDescription = String(description || (finalTitle ? `Practice exercises and MCQs for ${finalTitle}.` : '')).trim();
    const finalRuleSummary = String(ruleSummary || (finalTitle ? `Core principles and usage guidelines for ${finalTitle}.` : '')).trim();

    if (!finalTitle || !finalCategory || !finalDescription || !finalRuleSummary) {
      return res.status(400).json({ error: 'Title, category, description and ruleSummary are required' });
    }

    const parsedQuestions = [];
    const seenQuestions = new Set();
    const importStats = { created: 0, skipped: 0, errors: [] };

    if (Array.isArray(questions)) {
      if (questions.length > 500) {
        return res.status(400).json({ error: 'A single topic upload can contain at most 500 questions' });
      }
      questions.forEach((rawQ, idx) => {
        const norm = normalizeQuestionRow(rawQ);
        if (!norm.ok) {
          importStats.skipped++;
          importStats.errors.push({ row: idx + 1, error: norm.error });
          return;
        }
        const key = norm.data.question.toLowerCase();
        if (seenQuestions.has(key)) {
          importStats.skipped++;
          importStats.errors.push({ row: idx + 1, error: 'Duplicate question skipped' });
          return;
        }
        seenQuestions.add(key);
        parsedQuestions.push(norm.data);
        importStats.created++;
      });
    }

    const assignedTopicId = await resolveNextTopicId(topicId);
    const safeLevel = VALID_LEVELS.includes(level) ? level : 'Beginner';

    const topic = new GrammarTopic({
      topicId: assignedTopicId,
      title: finalTitle,
      unit: unit ? String(unit).trim() : '',
      category: finalCategory,
      level: safeLevel,
      description: finalDescription,
      ruleSummary: finalRuleSummary,
      videoUrl: videoUrl ? String(videoUrl).trim() : '',
      questionCount: parsedQuestions.length,
      questions: parsedQuestions,
    });
    await topic.save();
    invalidateTopicCache();

    const responseDoc = topic.toObject();
    responseDoc.importStats = importStats;
    res.status(201).json(responseDoc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/grammar-topics/import', async (req, res) => {
  try {
    const rawTopics = Array.isArray(req.body.topics)
      ? req.body.topics
      : req.body.topic
        ? [req.body.topic]
        : null;

    if (!rawTopics || rawTopics.length === 0) {
      return res.status(400).json({ error: 'topics must be a non-empty array' });
    }
    if (rawTopics.length > 50) {
      return res.status(400).json({ error: 'A single import can contain at most 50 topics' });
    }

    let nextId = await resolveNextTopicId(null);
    const createdTopics = [];
    let createdQuestionsCount = 0;
    let skippedQuestions = 0;
    const errors = [];

    for (let tIdx = 0; tIdx < rawTopics.length; tIdx++) {
      const item = rawTopics[tIdx] || {};
      const finalTitle = String(item.title || item.topicName || item.name || '').trim();
      if (!finalTitle) {
        errors.push({ topicIndex: tIdx + 1, error: 'Topic title is required' });
        continue;
      }

      const finalCategory = String(item.category || parseCategoryFromUnit(item.unit) || 'Sentence Foundations').trim();
      const safeLevel = VALID_LEVELS.includes(item.level) ? item.level : 'Beginner';
      const finalDescription = String(item.description || `Practice exercises and MCQs for ${finalTitle} (${finalCategory}).`).trim();
      const finalRuleSummary = String(item.ruleSummary || item.rules || `Core principles and usage guidelines for ${finalTitle}.`).trim();

      const rawQs = Array.isArray(item.questions) ? item.questions : [];
      if (rawQs.length > 500) {
        errors.push({ topicIndex: tIdx + 1, title: finalTitle, error: 'Too many questions (max 500 per topic)' });
        continue;
      }

      const parsedQuestions = [];
      const seen = new Set();
      rawQs.forEach((rawQ, qIdx) => {
        const norm = normalizeQuestionRow(rawQ);
        if (!norm.ok) {
          skippedQuestions++;
          errors.push({ topicIndex: tIdx + 1, title: finalTitle, row: qIdx + 1, error: norm.error });
          return;
        }
        const key = norm.data.question.toLowerCase();
        if (seen.has(key)) {
          skippedQuestions++;
          return;
        }
        seen.add(key);
        parsedQuestions.push(norm.data);
      });

      let assignedId = nextId;
      if (item.topicId !== undefined && item.topicId !== null && !isNaN(Number(item.topicId))) {
        const reqNum = Number(item.topicId);
        if (reqNum > 0 && !(await GrammarTopic.exists({ topicId: reqNum }))) {
          assignedId = reqNum;
        }
      }
      if (assignedId === nextId) nextId++;
      else if (assignedId >= nextId) nextId = assignedId + 1;

      const doc = new GrammarTopic({
        topicId: assignedId,
        title: finalTitle,
        unit: item.unit ? String(item.unit).trim() : '',
        category: finalCategory,
        level: safeLevel,
        description: finalDescription,
        ruleSummary: finalRuleSummary,
        videoUrl: item.videoUrl ? String(item.videoUrl).trim() : '',
        questionCount: parsedQuestions.length,
        questions: parsedQuestions,
      });
      await doc.save();
      createdTopics.push(doc);
      createdQuestionsCount += parsedQuestions.length;
    }

    if (createdTopics.length === 0) {
      return res.status(400).json({ error: errors[0]?.error || 'No valid topics found to import', errors });
    }

    invalidateTopicCache();
    res.status(201).json({
      createdTopicsCount: createdTopics.length,
      createdQuestionsCount,
      skippedQuestions,
      errors,
      topics: createdTopics,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/grammar-topics/:id', async (req, res) => {
  try {
    const { title, category, level, description, ruleSummary, videoUrl } = req.body;
    const updates = {};
    if (title !== undefined) updates.title = title;
    if (category !== undefined) updates.category = category;
    if (level !== undefined) updates.level = level;
    if (description !== undefined) updates.description = description;
    if (ruleSummary !== undefined) updates.ruleSummary = ruleSummary;
    if (videoUrl !== undefined) updates.videoUrl = videoUrl;
    const topic = await GrammarTopic.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );
    if (!topic) return res.status(404).json({ error: 'Topic not found' });
    invalidateTopicCache();
    res.json(topic);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------- Lesson endpoints (draft / preview / publish / import) -------- */
async function findAdminGrammarTopic(paramId) {
  if (!paramId) return null;
  const idStr = String(paramId).trim();
  if (/^[0-9a-fA-F]{24}$/.test(idStr)) {
    const byId = await GrammarTopic.findById(idStr);
    if (byId) return byId;
  }
  const num = Number(idStr);
  if (!Number.isNaN(num)) {
    return GrammarTopic.findOne({ topicId: num });
  }
  return null;
}

router.get('/grammar-topics/:id/lesson', async (req, res) => {
  try {
    const topic = await findAdminGrammarTopic(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });

    const allMeta = await GrammarTopic.find({}).sort({ topicId: 1, createdAt: 1 }).select('_id topicId title level').lean();
    const idx = allMeta.findIndex((t) => String(t._id) === String(topic._id));
    const prev = idx > 0 ? allMeta[idx - 1] : null;
    const next = idx !== -1 && idx + 1 < allMeta.length ? allMeta[idx + 1] : null;

    const lessonObj = topic.lesson ? (topic.lesson.toObject ? topic.lesson.toObject() : topic.lesson) : null;
    const validation = lessonObj
      ? validateLesson(lessonObj, { questions: topic.questions || [] })
      : { valid: false, errors: ['No lesson exists for this topic yet.'], warnings: [] };

    const topicsNav = allMeta
      .filter((t) => typeof t.topicId === 'number' && t.topicId >= 1 && t.topicId <= 10)
      .map((t) => ({
        _id: t._id,
        topicId: t.topicId,
        title: t.title,
        level: t.level,
        isCompleted: false,
        isLocked: false,
      }));

    res.json({
      _id: topic._id,
      topicId: topic.topicId,
      title: topic.title,
      unit: topic.unit,
      category: topic.category,
      level: topic.level,
      description: topic.description,
      ruleSummary: topic.ruleSummary,
      videoUrl: topic.videoUrl,
      questionCount: topic.questionCount || (topic.questions || []).length,
      lesson: lessonObj,
      validation,
      prevTopic: prev ? { _id: prev._id, topicId: prev.topicId, title: prev.title, level: prev.level, isLocked: false } : null,
      nextTopic: next ? { _id: next._id, topicId: next.topicId, title: next.title, level: next.level, isLocked: false } : null,
      topicsNav,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/grammar-topics/:id/lesson', async (req, res) => {
  try {
    const topic = await findAdminGrammarTopic(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });

    const incoming = req.body && req.body.lesson ? req.body.lesson : req.body;
    if (!incoming || typeof incoming !== 'object') {
      return res.status(400).json({ error: 'lesson payload object is required' });
    }

    // Saving via PUT always keeps status as draft unless already published & unchanged,
    // and never lets an unvalidated lesson auto-publish.
    const existingStatus = topic.lesson && topic.lesson.status === 'published' ? 'published' : 'draft';
    const nextLesson = {
      ...incoming,
      status: incoming.status === 'draft' ? 'draft' : existingStatus,
      version: Number.isInteger(Number(incoming.version)) && Number(incoming.version) >= 1
        ? Number(incoming.version)
        : ((topic.lesson && topic.lesson.version) || 1),
      updatedAt: new Date(),
      publishedAt: existingStatus === 'published' && incoming.status !== 'draft'
        ? ((topic.lesson && topic.lesson.publishedAt) || new Date())
        : null,
    };

    const validation = validateLesson(nextLesson, { questions: topic.questions || [] });
    if (!validation.valid) {
      return res.status(400).json({ error: 'Lesson validation failed', validation });
    }

    topic.lesson = nextLesson;
    await topic.save();
    invalidateTopicCache();

    res.json({
      _id: topic._id,
      topicId: topic.topicId,
      title: topic.title,
      lesson: topic.lesson.toObject ? topic.lesson.toObject() : topic.lesson,
      validation,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/grammar-topics/:id/lesson/publish', async (req, res) => {
  try {
    const topic = await findAdminGrammarTopic(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });
    if (!topic.lesson) return res.status(400).json({ error: 'No lesson exists to publish for this topic.' });

    const lessonObj = topic.lesson.toObject ? topic.lesson.toObject() : { ...topic.lesson };
    const validation = validateLesson({ ...lessonObj, status: 'published' }, { questions: topic.questions || [], strictPublish: true });
    if (!validation.valid) {
      return res.status(400).json({ error: 'Cannot publish: lesson validation failed', validation });
    }

    topic.lesson.status = 'published';
    topic.lesson.publishedAt = new Date();
    topic.lesson.updatedAt = new Date();
    topic.markModified('lesson');
    await topic.save();
    invalidateTopicCache();

    res.json({
      _id: topic._id,
      topicId: topic.topicId,
      status: 'published',
      lesson: topic.lesson.toObject ? topic.lesson.toObject() : topic.lesson,
      validation,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/grammar-topics/:id/lesson/unpublish', async (req, res) => {
  try {
    const topic = await findAdminGrammarTopic(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });
    if (!topic.lesson) return res.status(404).json({ error: 'No lesson exists for this topic.' });

    topic.lesson.status = 'draft';
    topic.lesson.publishedAt = null;
    topic.lesson.updatedAt = new Date();
    topic.markModified('lesson');
    await topic.save();
    invalidateTopicCache();

    res.json({
      _id: topic._id,
      topicId: topic.topicId,
      status: 'draft',
      lesson: topic.lesson.toObject ? topic.lesson.toObject() : topic.lesson,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/grammar-topics/lessons/import', async (req, res) => {
  try {
    const items = Array.isArray(req.body && req.body.lessons)
      ? req.body.lessons
      : req.body && req.body.lesson && req.body.topicId !== undefined
        ? [{ topicId: req.body.topicId, lesson: req.body.lesson }]
        : null;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'lessons must be a non-empty array of { topicId, lesson }' });
    }
    if (items.length > 50) {
      return res.status(400).json({ error: 'A single lesson import can contain at most 50 lessons' });
    }

    const summary = { imported: 0, skipped: 0, results: [] };
    for (const item of items) {
      const topic = await findAdminGrammarTopic(item && item.topicId);
      if (!topic) {
        summary.skipped += 1;
        summary.results.push({ topicId: item && item.topicId, ok: false, error: 'Topic not found' });
        continue;
      }

      const draftLesson = {
        ...(item.lesson || {}),
        status: 'draft', // Imported lessons ALWAYS enter as draft.
        publishedAt: null,
        updatedAt: new Date(),
      };
      const validation = validateLesson(draftLesson, { questions: topic.questions || [] });
      if (!validation.valid) {
        summary.skipped += 1;
        summary.results.push({ topicId: topic.topicId, title: topic.title, ok: false, errors: validation.errors, warnings: validation.warnings });
        continue;
      }

      topic.lesson = draftLesson;
      await topic.save();
      summary.imported += 1;
      summary.results.push({ topicId: topic.topicId, title: topic.title, ok: true, status: 'draft', warnings: validation.warnings });
    }

    if (summary.imported > 0) invalidateTopicCache();
    res.status(summary.imported > 0 ? 200 : 400).json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/grammar-topics/:id', async (req, res) => {
  try {
    const topic = await GrammarTopic.findByIdAndDelete(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });
    invalidateTopicCache();
    res.json({ message: 'Topic deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* Question Bank endpoints for a specific topic */
router.post('/grammar-topics/:id/questions', async (req, res) => {
  try {
    const { question, options, correctAnswer, explanation } = req.body;
    if (!question || !Array.isArray(options) || options.length !== 4 || correctAnswer === undefined || !explanation) {
      return res.status(400).json({ error: 'Question text, 4 options, correctAnswer (0-3), and explanation are required' });
    }
    const topic = await GrammarTopic.findById(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });

    topic.questions.push({
      question,
      options,
      correctAnswer: Number(correctAnswer),
      explanation,
    });
    topic.questionCount = topic.questions.length;
    await topic.save();
    invalidateTopicCache();
    res.status(201).json(topic);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/grammar-topics/:id/questions/import', async (req, res) => {
  try {
    const { questions } = req.body;
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'questions must be a non-empty array' });
    }
    if (questions.length > 500) {
      return res.status(400).json({ error: 'A single import can contain at most 500 questions' });
    }

    const topic = await GrammarTopic.findById(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });

    const results = { created: 0, skipped: 0, errors: [] };
    const existingQuestions = new Set(topic.questions.map((q) => q.question.trim().toLowerCase()));

    questions.forEach((row, index) => {
      const norm = normalizeQuestionRow(row);
      if (!norm.ok) {
        results.skipped++;
        results.errors.push({ row: index + 1, error: norm.error });
        return;
      }
      if (existingQuestions.has(norm.data.question.toLowerCase())) {
        results.skipped++;
        results.errors.push({ row: index + 1, error: 'Duplicate question skipped' });
        return;
      }

      topic.questions.push(norm.data);
      existingQuestions.add(norm.data.question.toLowerCase());
      results.created++;
    });

    if (results.created > 0) {
      topic.questionCount = topic.questions.length;
      await topic.save();
      invalidateTopicCache();
    }
    res.status(201).json({ ...results, topic });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/grammar-topics/:id/questions/:qId', async (req, res) => {
  try {
    const { question, options, correctAnswer, explanation } = req.body;
    const topic = await GrammarTopic.findById(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });

    const q = topic.questions.id(req.params.qId);
    if (!q) return res.status(404).json({ error: 'Question not found in question bank' });

    if (question) q.question = question;
    if (Array.isArray(options) && options.length === 4) q.options = options;
    if (correctAnswer !== undefined) q.correctAnswer = Number(correctAnswer);
    if (explanation) q.explanation = explanation;

    await topic.save();
    invalidateTopicCache();
    res.json(topic);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/grammar-topics/:id/questions/:qId', async (req, res) => {
  try {
    const topic = await GrammarTopic.findById(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });

    topic.questions.pull({ _id: req.params.qId });
    topic.questionCount = topic.questions.length;
    await topic.save();
    invalidateTopicCache();
    res.json(topic);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------- user management -------- */
router.get('/users', async (req, res) => {
  const { role, q, section } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (section) filter.section = section;
  if (q) filter.$or = [{ name: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }];
  res.json(await User.find(filter).select('-passwordHash').sort({ createdAt: -1 }));
});

router.post('/users', async (req, res) => {
  try {
    const { name, email, password, role, department, batch, section, assignedClasses } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'name, email and password are required' });
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    let parsedAssigned = [];
    if (Array.isArray(assignedClasses)) {
      parsedAssigned = assignedClasses.map((c) => String(c).trim()).filter(Boolean);
    } else if (typeof assignedClasses === 'string') {
      parsedAssigned = assignedClasses.split(',').map((c) => c.trim()).filter(Boolean);
    }

    let dept = department || '';
    let b = (batch || section || '').trim().toUpperCase();
    if (!dept && b) {
      if (b.startsWith('CSE')) dept = 'CSE';
      else if (b.startsWith('IT')) dept = 'IT';
      else if (b.startsWith('ECE')) dept = 'ECE';
      else if (b.startsWith('EEE')) dept = 'EEE';
      else if (b.includes('MECH')) dept = 'Mechanical';
      else if (b.includes('CIVIL')) dept = 'Civil';
    }
    const user = new User({
      name,
      email,
      role: role || 'student',
      department: dept,
      batch: b,
      section: section || b || 'A',
      assignedClasses: parsedAssigned,
      createdByAdmin: true,
      emailVerified: true,
    });
    await user.setPassword(password);
    await user.save();
    res.status(201).json(user.toSafeJSON());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/users/bulk', async (req, res) => {
  // rows: [{ name, email, password, role, department, section, assignedClasses }]
  const { rows } = req.body;
  if (!Array.isArray(rows)) return res.status(400).json({ error: 'rows must be an array' });

  const results = { created: 0, skipped: 0, errors: [] };
  for (const row of rows) {
    try {
      if (!row.name || !row.email || !row.password) { results.skipped++; continue; }
      const existing = await User.findOne({ email: row.email.toLowerCase() });
      if (existing) { results.skipped++; continue; }

      let parsedAssigned = [];
      if (Array.isArray(row.assignedClasses)) {
        parsedAssigned = row.assignedClasses.map((c) => String(c).trim()).filter(Boolean);
      } else if (typeof row.assignedClasses === 'string') {
        parsedAssigned = row.assignedClasses.split(',').map((c) => c.trim()).filter(Boolean);
      }

      let b = (row.batch || row.section || '').trim().toUpperCase();
      let department = row.department || '';
      if (!b && ['CSE-A','CSE-B','CSE-C','IT-A','IT-B','MECHANICAL','CIVIL','ECE-A','ECE-B','EEE'].includes(department.toUpperCase())) {
        b = department.toUpperCase();
        department = '';
      }
      if (b && !department) {
        if (b.startsWith('CSE')) department = 'CSE';
        else if (b.startsWith('IT')) department = 'IT';
        else if (b.startsWith('ECE')) department = 'ECE';
        else if (b.startsWith('EEE')) department = 'EEE';
        else if (b.includes('MECH')) department = 'Mechanical';
        else if (b.includes('CIVIL')) department = 'Civil';
      }
      const user = new User({
        name: row.name,
        email: row.email,
        role: row.role || 'student',
        department,
        batch: b,
        section: row.section || b || 'A',
        assignedClasses: parsedAssigned,
        createdByAdmin: true,
        emailVerified: true,
      });
      await user.setPassword(row.password);
      await user.save();
      results.created++;
    } catch (e) {
      results.errors.push({ row, error: e.message });
    }
  }
  res.json(results);
});

router.patch('/users/:id', async (req, res) => {
  try {
    const { name, email, role, department, section, assignedClasses, status } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (name) user.name = name;
    if (email) user.email = email.toLowerCase();
    if (role) user.role = role;
    if (department !== undefined) user.department = department;
    if (section !== undefined) user.section = section;
    if (status) user.status = status;
    if (assignedClasses !== undefined) {
      if (Array.isArray(assignedClasses)) {
        user.assignedClasses = assignedClasses.map((c) => String(c).trim()).filter(Boolean);
      } else if (typeof assignedClasses === 'string') {
        user.assignedClasses = assignedClasses.split(',').map((c) => c.trim()).filter(Boolean);
      }
    }
    user.createdByAdmin = true;

    await user.save();
    res.json(user.toSafeJSON());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/users/:id/status', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'User not found' });
  const { status } = req.body;
  const user = await User.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after' }).select('-passwordHash');
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user.toSafeJSON());
});

router.delete('/users/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'User not found' });
  await User.findByIdAndDelete(req.params.id);
  res.json({ deleted: true });
});

/* -------- content library -------- */
router.post('/content/passages', async (req, res) => {
  const { title, level, text } = req.body;
  const wordCount = (text || '').trim().split(/\s+/).filter(Boolean).length;
  res.status(201).json(await Passage.create({ title, level, text, wordCount }));
});
router.post('/content/vocab', async (req, res) => {
  res.status(201).json(await VocabWord.create(req.body));
});
router.post('/content/debate-topics', async (req, res) => {
  res.status(201).json(await DebateTopic.create(req.body));
});
router.post('/content/story-prompts', async (req, res) => {
  res.status(201).json(await StoryPrompt.create(req.body));
});

/* -------- system health / stats -------- */
router.get('/stats', async (req, res) => {
  const [students, teachers, attempts30d, totalPassages, totalVocab] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'teacher' }),
    ReadAloudAttempt.countDocuments({ createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } }),
    Passage.countDocuments(),
    VocabWord.countDocuments(),
  ]);
  res.json({
    students,
    teachers,
    attemptsLast30Days: attempts30d,
    totalPassages,
    totalVocab,
    llmConfigured: hasKey(),
    services: [
      { name: 'API server', status: 'operational' },
      { name: 'MongoDB', status: 'operational' },
      { name: 'Claude LLM (tutor / scoring)', status: hasKey() ? 'operational' : 'not configured — set ANTHROPIC_API_KEY' },
      { name: 'Speech-to-text (browser Web Speech API)', status: 'operational (client-side)' },
      { name: 'Text-to-speech (browser SpeechSynthesis)', status: 'operational (client-side)' },
      { name: 'Self-hosted Whisper / wav2vec2 / VITS / FreeVC', status: 'not deployed — plug into services/ when a GPU server is available' },
    ],
  });
});

module.exports = router;
