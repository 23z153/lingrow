const router = require('express').Router();
const mongoose = require('mongoose');
const { requireRole } = require('../middleware/auth');
const Exam = require('../models/Exam');
const ExamAttempt = require('../models/ExamAttempt');
const examService = require('../services/examService');

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((err) => {
      if (err && err.status) {
        return res.status(err.status).json({
          error: err.message,
          ...(err.code ? { code: err.code } : {}),
        });
      }
      if (err && err.name === 'ValidationError') {
        return res.status(400).json({ error: err.message });
      }
      if (err && err.name === 'CastError') {
        return res.status(400).json({ error: 'Invalid identifier format' });
      }
      return next(err);
    });
  };
}

async function loadExamForManager(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid exam id' });
    }
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ error: 'Exam not found' });

    if (
      req.user.role !== 'admin' &&
      String(exam.createdBy) !== String(req.user._id)
    ) {
      return res.status(403).json({
        error: 'Access denied: you can only manage exams you created.',
      });
    }
    req.exam = exam;
    return next();
  } catch (err) {
    return next(err);
  }
}

async function loadExamForStudent(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid exam id' });
    }
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ error: 'Exam not found' });
    if (!examService.studentHasExamAccess(exam, req.user)) {
      return res.status(403).json({
        error: 'Access restricted: this exam is not assigned to you.',
      });
    }
    req.exam = exam;
    return next();
  } catch (err) {
    return next(err);
  }
}

/* =========================================================================
   TEACHER / ADMIN BANK & PREVIEW ROUTES
========================================================================= */

router.get(
  '/topics',
  requireRole('teacher', 'admin'),
  asyncHandler(async (_req, res) => {
    const data = await examService.getTopicsSummary();
    res.json(data);
  })
);

router.post(
  '/draw-preview',
  requireRole('teacher', 'admin'),
  asyncHandler(async (req, res) => {
    const { topicId, count = 1, excludeQuestionIds = [], excludeTexts = [], marks = 1 } =
      req.body || {};
    const excludeKeys = new Set((excludeQuestionIds || []).map(String));
    const excludeTextSet = new Set(
      (excludeTexts || []).map((t) => String(t || '').trim().toLowerCase().replace(/\s+/g, ' '))
    );
    const drawn = await examService.drawBankQuestionsForTopic(
      topicId,
      count,
      excludeKeys,
      excludeTextSet,
      marks
    );
    res.json({ questions: drawn });
  })
);

/* =========================================================================
   STUDENT EXAM HALL ROUTES
========================================================================= */

router.get(
  '/my',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const exams = await Exam.find({
      status: { $in: ['scheduled', 'live', 'closed'] },
    })
      .sort({ status: 1, scheduledStartAt: 1, startedAt: -1, createdAt: -1 })
      .lean();

    const assigned = exams.filter((e) =>
      examService.studentHasExamAccess(e, req.user)
    );
    const examIds = assigned.map((e) => e._id);
    const attempts = await ExamAttempt.find({
      examId: { $in: examIds },
      studentId: req.user._id,
    }).lean();
    const attMap = new Map(attempts.map((a) => [String(a.examId), a]));

    const result = assigned.map((e) =>
      examService.sanitizeExamForStudentList(e, attMap.get(String(e._id)) || null, now)
    );
    res.json({ exams: result, serverNow: now });
  })
);

router.get(
  '/:id/lobby',
  loadExamForStudent,
  asyncHandler(async (req, res) => {
    const now = new Date();
    if (req.exam.status === 'draft') {
      return res.status(404).json({ error: 'Exam is not published yet.' });
    }
    const attempt = await ExamAttempt.findOne({
      examId: req.exam._id,
      studentId: req.user._id,
    }).lean();
    res.json(examService.sanitizeExamForStudentList(req.exam, attempt, now));
  })
);

router.post(
  '/:id/start',
  loadExamForStudent,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const attempt = await examService.startOrResumeStudentAttempt(
      req.exam,
      req.user,
      now
    );
    const paper = examService.buildStudentPaper(req.exam, attempt, now);
    res.status(200).json(paper);
  })
);

router.get(
  '/:id/questions',
  loadExamForStudent,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const attempt = await ExamAttempt.findOne({
      examId: req.exam._id,
      studentId: req.user._id,
    });
    if (!attempt) {
      return res.status(404).json({
        error: 'No active attempt found. Start the exam first.',
      });
    }
    if (attempt.status === 'submitted') {
      return res.status(409).json({
        error: 'Exam has already been submitted.',
        code: 'ALREADY_SUBMITTED',
      });
    }
    if (now > attempt.deadlineAt || req.exam.status === 'closed') {
      await examService.gradeAndFinalizeAttempt(req.exam, attempt, {
        autoSubmitted: true,
        now,
      });
      return res.status(403).json({
        error: 'Attempt deadline has expired. Your exam was automatically submitted.',
        code: 'DEADLINE_EXPIRED',
      });
    }
    const paper = examService.buildStudentPaper(req.exam, attempt, now);
    res.json(paper);
  })
);

router.put(
  '/:id/answers',
  loadExamForStudent,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const attempt = await ExamAttempt.findOne({
      examId: req.exam._id,
      studentId: req.user._id,
    });
    if (!attempt) {
      return res.status(404).json({ error: 'No active attempt found.' });
    }
    const updated = await examService.saveAttemptState(
      req.exam,
      attempt,
      req.body || {},
      now
    );
    res.json({
      saved: true,
      serverNow: now,
      remainingSeconds: Math.max(
        0,
        Math.ceil((new Date(updated.deadlineAt).getTime() - now.getTime()) / 1000)
      ),
      answeredCount: updated.answers.filter(
        (a) => a.selectedIndex !== null && a.selectedIndex !== undefined
      ).length,
      flaggedCount: updated.flagged.length,
    });
  })
);

router.post(
  '/:id/submit',
  loadExamForStudent,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const attempt = await ExamAttempt.findOne({
      examId: req.exam._id,
      studentId: req.user._id,
    });
    if (!attempt) {
      return res.status(404).json({ error: 'No active attempt found.' });
    }
    if (attempt.status === 'submitted') {
      const existingView = await examService.buildStudentResultView(
        req.exam,
        attempt,
        now
      );
      return res.status(409).json({
        error: 'You have already submitted this exam.',
        code: 'ALREADY_SUBMITTED',
        result: existingView,
      });
    }

    const isLate = now > attempt.deadlineAt || req.exam.status === 'closed';
    if (isLate) {
      // Do NOT accept late payload modifications after deadline; finalize last autosaved state
      const finalized = await examService.gradeAndFinalizeAttempt(req.exam, attempt, {
        autoSubmitted: true,
        now,
      });
      const view = await examService.buildStudentResultView(req.exam, finalized, now);
      return res.status(403).json({
        error: 'Deadline expired; your last autosaved answers were finalized.',
        code: 'DEADLINE_EXPIRED',
        result: view,
      });
    }

    // Apply final answers/flagged sent at submit time while strictly before deadline
    if (
      req.body &&
      (req.body.answers !== undefined ||
        req.body.flagged !== undefined ||
        req.body.integrityEvents !== undefined)
    ) {
      await examService.saveAttemptState(req.exam, attempt, req.body, now);
    }

    const finalized = await examService.gradeAndFinalizeAttempt(req.exam, attempt, {
      autoSubmitted: false,
      now,
    });
    const resultView = await examService.buildStudentResultView(
      req.exam,
      finalized,
      now
    );
    res.json(resultView);
  })
);

router.get(
  '/:id/my-result',
  loadExamForStudent,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const attempt = await ExamAttempt.findOne({
      examId: req.exam._id,
      studentId: req.user._id,
    });
    if (!attempt) {
      return res.status(404).json({ error: 'You do not have an attempt for this exam.' });
    }
    const resultView = await examService.buildStudentResultView(
      req.exam,
      attempt,
      now
    );
    res.json(resultView);
  })
);

/* =========================================================================
   TEACHER / ADMIN EXAM MANAGEMENT ROUTES
========================================================================= */

router.get(
  '/',
  requireRole('teacher', 'admin'),
  asyncHandler(async (req, res) => {
    const filter = req.user.role === 'admin' ? {} : { createdBy: req.user._id };
    if (
      req.query.status &&
      ['draft', 'scheduled', 'live', 'closed'].includes(req.query.status)
    ) {
      filter.status = req.query.status;
    }

    const exams = await Exam.find(filter)
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 })
      .lean();

    const examIds = exams.map((e) => e._id);
    const attemptAgg = await ExamAttempt.aggregate([
      { $match: { examId: { $in: examIds } } },
      {
        $group: {
          _id: '$examId',
          totalAttempts: { $sum: 1 },
          submittedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'submitted'] }, 1, 0] },
          },
          inProgressCount: {
            $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] },
          },
          avgPercentage: {
            $avg: {
              $cond: [{ $eq: ['$status', 'submitted'] }, '$percentage', null],
            },
          },
        },
      },
    ]);
    const statsMap = new Map(attemptAgg.map((s) => [String(s._id), s]));

    const list = exams.map((e) => {
      const st = statsMap.get(String(e._id));
      return {
        _id: e._id,
        title: e.title,
        instructions: e.instructions,
        createdBy: e.createdBy,
        audience: e.audience,
        settings: e.settings,
        resultsPolicy: e.resultsPolicy,
        status: e.status,
        scheduledStartAt: e.scheduledStartAt,
        startedAt: e.startedAt,
        endsAt: e.endsAt,
        closedAt: e.closedAt,
        resultsReleasedAt: e.resultsReleasedAt,
        resultsManuallyHidden: e.resultsManuallyHidden,
        questionCount: Array.isArray(e.questions) ? e.questions.length : 0,
        stats: {
          totalAttempts: st?.totalAttempts || 0,
          submittedCount: st?.submittedCount || 0,
          inProgressCount: st?.inProgressCount || 0,
          avgPercentage:
            st && st.avgPercentage !== null && st.avgPercentage !== undefined
              ? Math.round(st.avgPercentage)
              : null,
        },
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
      };
    });

    res.json({ exams: list });
  })
);

router.post(
  '/',
  requireRole('teacher', 'admin'),
  asyncHandler(async (req, res) => {
    const fields = await examService.validateAndBuildExamFields(req.body || {});
    let exam = await Exam.create({
      ...fields,
      createdBy: req.user._id,
      status: 'draft',
    });

    if (req.body?.status === 'scheduled' && req.body?.scheduledStartAt) {
      exam = await examService.scheduleExam(exam, req.body.scheduledStartAt);
    }

    res.status(201).json({ exam });
  })
);

router.get(
  '/:id',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    await req.exam.populate('createdBy', 'name email role');
    res.json({ exam: req.exam });
  })
);

router.patch(
  '/:id',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const exam = req.exam;
    const body = req.body || {};

    if (['live', 'closed'].includes(exam.status)) {
      if (
        body.questions !== undefined ||
        body.slots !== undefined ||
        body.durationMinutes !== undefined ||
        body.settings?.durationMinutes !== undefined
      ) {
        return res.status(400).json({
          error: 'Questions and duration cannot be edited once an exam is live or closed.',
        });
      }
      // Allow editing resultsPolicy & showClassAverageToStudents after live/closed
      if (body.resultsPolicy !== undefined) {
        const mode = ['immediate', 'after_close', 'scheduled', 'manual'].includes(
          body.resultsPolicy.mode
        )
          ? body.resultsPolicy.mode
          : exam.resultsPolicy.mode;
        let releaseAt = null;
        if (mode === 'scheduled') {
          if (!body.resultsPolicy.releaseAt) {
            return res.status(400).json({
              error: 'Scheduled results release requires releaseAt date/time.',
            });
          }
          releaseAt = new Date(body.resultsPolicy.releaseAt);
          if (Number.isNaN(releaseAt.getTime())) {
            return res.status(400).json({ error: 'Invalid releaseAt date.' });
          }
        }
        exam.resultsPolicy = { mode, releaseAt };
      }
      if (body.settings?.showClassAverageToStudents !== undefined) {
        exam.settings.showClassAverageToStudents = Boolean(
          body.settings.showClassAverageToStudents
        );
      }
      await exam.save();
      return res.json({ exam });
    }

    const updatedFields = await examService.validateAndBuildExamFields(body, exam);
    exam.title = updatedFields.title;
    exam.instructions = updatedFields.instructions;
    exam.audience = updatedFields.audience;
    exam.settings = updatedFields.settings;
    exam.questions = updatedFields.questions;
    exam.resultsPolicy = updatedFields.resultsPolicy;
    exam.xpAwardedPerCompletion = updatedFields.xpAwardedPerCompletion;

    if (body.scheduledStartAt !== undefined && exam.status === 'scheduled') {
      if (body.scheduledStartAt === null || body.scheduledStartAt === '') {
        exam.status = 'draft';
        exam.scheduledStartAt = null;
      } else {
        const dt = new Date(body.scheduledStartAt);
        if (Number.isNaN(dt.getTime())) {
          return res.status(400).json({ error: 'Invalid scheduledStartAt date.' });
        }
        exam.scheduledStartAt = dt;
      }
    }

    await exam.save();
    res.json({ exam });
  })
);

router.delete(
  '/:id',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    if (req.exam.status !== 'draft') {
      return res.status(400).json({
        error: 'Only draft exams can be deleted. Cancel a scheduled exam back to draft first.',
      });
    }
    await Exam.deleteOne({ _id: req.exam._id });
    await ExamAttempt.deleteMany({ examId: req.exam._id });
    res.json({ deleted: true });
  })
);

router.post(
  '/:id/duplicate',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const src = req.exam.toObject();
    const clonedQuestions = (src.questions || []).map((q) => {
      const { _id, ...rest } = q;
      return rest;
    });
    const copy = await Exam.create({
      title: `Copy of ${src.title}`.slice(0, 200),
      instructions: src.instructions,
      createdBy: req.user._id,
      audience: src.audience,
      settings: src.settings,
      questions: clonedQuestions,
      resultsPolicy: src.resultsPolicy,
      xpAwardedPerCompletion: src.xpAwardedPerCompletion,
      status: 'draft',
    });
    res.status(201).json({ exam: copy });
  })
);

router.post(
  '/:id/reroll',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const { slotId } = req.body || {};
    if (!slotId) return res.status(400).json({ error: 'slotId is required.' });
    const updatedSlot = await examService.rerollBankSlot(req.exam, String(slotId));
    res.json({ slot: updatedSlot, exam: req.exam });
  })
);

router.post(
  '/:id/schedule',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const { scheduledStartAt } = req.body || {};
    const exam = await examService.scheduleExam(req.exam, scheduledStartAt);
    res.json({ exam });
  })
);

router.post(
  '/:id/cancel-schedule',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const exam = await examService.unscheduleExam(req.exam);
    res.json({ exam });
  })
);

router.post(
  '/:id/start-now',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const exam = await examService.startExamNow(req.exam, new Date());
    res.json({ exam });
  })
);

router.post(
  '/:id/extend',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const { extraMinutes } = req.body || {};
    const exam = await examService.extendExamTime(req.exam, extraMinutes, new Date());
    res.json({ exam });
  })
);

router.post(
  '/:id/close',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const exam = await examService.closeExamNow(req.exam, new Date());
    res.json({ exam });
  })
);

router.post(
  '/:id/release-results',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const exam = await examService.releaseResults(req.exam, new Date());
    res.json({ exam });
  })
);

router.post(
  '/:id/unrelease-results',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const exam = await examService.unreleaseResults(req.exam);
    res.json({ exam });
  })
);

router.get(
  '/:id/live',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const liveData = await examService.buildLiveMonitorData(req.exam, new Date());
    res.json(liveData);
  })
);

router.get(
  '/:id/results',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const results = await examService.buildTeacherResults(req.exam);
    res.json(results);
  })
);

router.get(
  '/:id/results/csv',
  requireRole('teacher', 'admin'),
  loadExamForManager,
  asyncHandler(async (req, res) => {
    const csv = await examService.exportResultsCsv(req.exam);
    const safeName = req.exam.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'exam-results';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}-results.csv"`);
    res.send(csv);
  })
);

module.exports = router;
