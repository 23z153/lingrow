const router = require('express').Router();
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const User = require('../models/User');
const ReadAloudAttempt = require('../models/ReadAloudAttempt');
const DebateAttempt = require('../models/DebateAttempt');
const StoryAttempt = require('../models/StoryAttempt');

router.use(requireAuth, requireRole('teacher', 'admin'));

// Teachers with assigned classes only see those classes (mirrors the Discover
// teacher scoping). Admins and teachers without assignments keep institution view.
function assignedClassesOf(req) {
  if (req.user.role === 'admin') return [];
  return Array.isArray(req.user.assignedClasses) ? req.user.assignedClasses.filter(Boolean) : [];
}
function studentInAssigned(student, req) {
  const assigned = assignedClassesOf(req);
  if (!assigned.length) return true;
  const norm = assigned.map((c) => String(c).toLowerCase());
  return norm.includes(String(student.batch || '').toLowerCase()) || norm.includes(String(student.section || '').toLowerCase());
}

// Class overview: students list, restricted to the teacher's assigned classes
router.get('/students', async (req, res) => {
  try {
    const { batch, section, q } = req.query;
    const filter = { role: 'student' };
    const classFilter = batch || section;

    const assigned = assignedClassesOf(req);
    if (assigned.length) {
      if (classFilter && !assigned.map((c) => String(c).toLowerCase()).includes(String(classFilter).toLowerCase())) {
        return res.status(403).json({ error: 'Not authorized to access students outside your assigned classes' });
      }
      filter.$or = [{ section: { $in: assigned } }, { batch: { $in: assigned } }];
    }

    if (classFilter) {
      filter.$or = [
        { batch: new RegExp(`^${classFilter}$`, 'i') },
        { section: new RegExp(`^${classFilter}$`, 'i') },
      ];
    }

    if (q) {
      const qRegex = new RegExp(q, 'i');
      if (filter.$or) {
        filter.$and = [
          { $or: filter.$or },
          { $or: [{ name: qRegex }, { email: qRegex }] }
        ];
        delete filter.$or;
      } else {
        filter.$or = [{ name: qRegex }, { email: qRegex }];
      }
    }

    const students = await User.find(filter)
      .select('name email level batch section department xp streak status updatedAt')
      .sort({ batch: 1, section: 1, name: 1 });
    res.json(students);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/students/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Student not found' });
  const student = await User.findById(req.params.id).select('name email level batch section xp streak status');
  if (!student) return res.status(404).json({ error: 'Student not found' });
  if (!studentInAssigned(student, req)) {
    return res.status(403).json({ error: 'Not authorized to access students outside your assigned classes' });
  }

  const [readAloud, debates, stories] = await Promise.all([
    ReadAloudAttempt.find({ user: student._id }).populate('passage').sort({ createdAt: -1 }).limit(20),
    DebateAttempt.find({ user: student._id }).populate('topic').sort({ createdAt: -1 }).limit(20),
    StoryAttempt.find({ user: student._id }).populate('prompt').sort({ createdAt: -1 }).limit(20),
  ]);

  res.json({ student, readAloud, debates, stories });
});

router.post('/attempts/:type/:id/comment', async (req, res) => {
  const { type, id } = req.params;
  const { comment } = req.body;
  const Model = { readaloud: ReadAloudAttempt, debate: DebateAttempt }[type];
  if (!Model) return res.status(400).json({ error: 'Unknown attempt type' });
  if (!mongoose.Types.ObjectId.isValid(id)) return res.status(404).json({ error: 'Attempt not found' });

  const existing = await Model.findById(id).select('user').lean();
  if (!existing) return res.status(404).json({ error: 'Attempt not found' });
  const owner = await User.findById(existing.user).select('batch section').lean();
  if (!owner || !studentInAssigned(owner, req)) {
    return res.status(403).json({ error: 'Not authorized to comment outside your assigned classes' });
  }

  const attempt = await Model.findByIdAndUpdate(id, { teacherComment: comment }, { returnDocument: 'after' });
  if (!attempt) return res.status(404).json({ error: 'Attempt not found' });
  res.json(attempt);
});


// 10 Official Institutional Classes
const OFFICIAL_CLASSES = [
  'CSE-A', 'CSE-B', 'CSE-C',
  'IT-A', 'IT-B',
  'MECHANICAL', 'CIVIL',
  'ECE-A', 'ECE-B', 'EEE'
];

// All institutional classes + student counts for test creation
router.get('/classes', async (req, res) => {
  try {
    const batchAggregation = await User.aggregate([
      { $match: { role: 'student', batch: { $in: OFFICIAL_CLASSES } } },
      { $group: { _id: '$batch', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    const countMap = Object.fromEntries(batchAggregation.map((b) => [b._id, b.count]));
    const assigned = assignedClassesOf(req);
    const visibleClasses = assigned.length ? OFFICIAL_CLASSES.filter((c) => assigned.includes(c)) : OFFICIAL_CLASSES;
    const classList = visibleClasses.map((name) => ({
      name,
      studentCount: countMap[name] || 0,
      isAssigned: true,
    }));

    res.json({
      assignedClasses: visibleClasses,
      classList,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

