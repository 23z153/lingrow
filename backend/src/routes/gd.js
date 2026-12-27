const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const GDRoom = require('../models/GDRoom');
const { evaluateGdSession } = require('../services/gdService');

// POST /api/gd/rooms — Teacher creates a new Group Discussion room
router.post('/rooms', requireAuth, async (req, res) => {
  try {
    const { topic, maxStudents, targetDurationMinutes } = req.body;
    if (!topic || !topic.trim()) {
      return res.status(400).json({ error: 'Topic is required' });
    }

    const room = await GDRoom.create({
      topic: topic.trim(),
      teacher: req.user._id,
      maxStudents: Math.max(2, Math.min(10, parseInt(maxStudents, 10) || 4)),
      targetDurationMinutes: Math.max(1, Math.min(30, parseInt(targetDurationMinutes, 10) || 5)),
      status: 'LOBBY',
      participants: []
    });

    const populated = await GDRoom.findById(room._id).populate('teacher', 'name email');
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/gd/rooms — List all active GD rooms (LOBBY, IN_PROGRESS, COMPLETED)
router.get('/rooms', requireAuth, async (req, res) => {
  try {
    const rooms = await GDRoom.find()
      .select('-reports -transcripts')
      .populate('teacher', 'name')
      .populate('participants', 'name email')
      .sort({ createdAt: -1 })
      .limit(30);

    res.json(rooms);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/gd/rooms/:id — Full room on initial load, or lightweight delta poll when ?sinceCount=N is passed
router.get('/rooms/:id', requireAuth, async (req, res) => {
  try {
    const hasSince = req.query.sinceCount !== undefined && req.query.sinceCount !== '';
    const sinceCount = hasSince ? Math.max(0, parseInt(req.query.sinceCount, 10) || 0) : null;

    if (sinceCount !== null) {
      const lite = await GDRoom.findById(req.params.id)
        .select('status activeSpeaker transcripts participants')
        .lean();
      if (!lite) return res.status(404).json({ error: 'GD Room not found' });

      const transcripts = Array.isArray(lite.transcripts) ? lite.transcripts : [];
      if (lite.status === 'COMPLETED') {
        return res.json({
          _id: lite._id,
          status: 'COMPLETED',
          activeSpeaker: null,
          participantCount: Array.isArray(lite.participants) ? lite.participants.length : 0,
          unchanged: false,
          newTranscripts: transcripts.slice(sinceCount),
          totalCount: transcripts.length,
        });
      }

      if (transcripts.length === sinceCount) {
        return res.json({
          _id: lite._id,
          status: lite.status,
          activeSpeaker: lite.activeSpeaker || null,
          participantCount: Array.isArray(lite.participants) ? lite.participants.length : 0,
          unchanged: true,
          newTranscripts: [],
          totalCount: transcripts.length,
        });
      }

      return res.json({
        _id: lite._id,
        status: lite.status,
        activeSpeaker: lite.activeSpeaker || null,
        participantCount: Array.isArray(lite.participants) ? lite.participants.length : 0,
        unchanged: false,
        newTranscripts: transcripts.slice(sinceCount),
        totalCount: transcripts.length,
      });
    }

    const room = await GDRoom.findById(req.params.id)
      .populate('teacher', 'name email')
      .populate('participants', 'name email')
      .populate('reports.student', 'name email');

    if (!room) return res.status(404).json({ error: 'GD Room not found' });
    res.json(room);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/gd/rooms/:id/join — Student enters into the lobby
router.post('/rooms/:id/join', requireAuth, async (req, res) => {
  try {
    const room = await GDRoom.findById(req.params.id).populate('participants', 'name email');
    if (!room) return res.status(404).json({ error: 'GD Room not found' });

    if (room.status === 'COMPLETED') {
      return res.status(400).json({ error: 'This Group Discussion session has already ended.' });
    }

    const userId = req.user._id.toString();
    const isAlreadyIn = room.participants.some((p) => p._id.toString() === userId);

    if (!isAlreadyIn) {
      const joined = await GDRoom.findOneAndUpdate(
        {
          _id: room._id,
          status: { $ne: 'COMPLETED' },
          participants: { $ne: req.user._id },
          $expr: { $lt: [{ $size: '$participants' }, '$maxStudents'] },
        },
        { $addToSet: { participants: req.user._id } },
        { returnDocument: 'after' }
      );
      if (!joined) {
        return res.status(400).json({ error: `Room lobby is full (${room.maxStudents} / ${room.maxStudents} students).` });
      }
    }

    const updated = await GDRoom.findById(room._id)
      .populate('teacher', 'name email')
      .populate('participants', 'name email');

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/gd/rooms/:id/leave — Student leaves the lobby
router.post('/rooms/:id/leave', requireAuth, async (req, res) => {
  try {
    const room = await GDRoom.findById(req.params.id);
    if (!room) return res.status(404).json({ error: 'GD Room not found' });

    room.participants = room.participants.filter((p) => p.toString() !== req.user._id.toString());
    await room.save();
    res.json({ left: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/gd/rooms/:id/start — Teacher starts the Group Discussion (transitions LOBBY -> IN_PROGRESS)
router.post('/rooms/:id/start', requireAuth, async (req, res) => {
  try {
    const room = await GDRoom.findById(req.params.id).populate('participants', 'name email');
    if (!room) return res.status(404).json({ error: 'GD Room not found' });

    room.status = 'IN_PROGRESS';
    room.startedAt = new Date();
    await room.save();

    res.json(room);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/gd/rooms/:id/floor — Soft speaking floor indicator ("X is speaking…", auto-expires in 30s)
const FLOOR_TTL_MS = 30 * 1000;

router.post('/rooms/:id/floor', requireAuth, async (req, res) => {
  try {
    const active = Boolean(req.body && req.body.active);
    const now = new Date();
    let updated = null;

    if (active) {
      updated = await GDRoom.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            activeSpeaker: {
              student: req.user._id,
              studentName: req.user.name || 'Student',
              startedAt: now,
            },
          },
        },
        { returnDocument: 'after', select: 'activeSpeaker status' }
      );
    } else {
      const staleBefore = new Date(now.getTime() - FLOOR_TTL_MS);
      updated = await GDRoom.findOneAndUpdate(
        {
          _id: req.params.id,
          $or: [
            { 'activeSpeaker.student': req.user._id },
            { 'activeSpeaker.startedAt': { $lt: staleBefore } },
            { 'activeSpeaker.student': null },
          ],
        },
        {
          $set: {
            activeSpeaker: { student: null, studentName: '', startedAt: null },
          },
        },
        { returnDocument: 'after', select: 'activeSpeaker status' }
      );
      if (!updated) {
        updated = await GDRoom.findById(req.params.id).select('activeSpeaker status');
      }
    }

    if (!updated) return res.status(404).json({ error: 'GD Room not found' });
    res.json({ activeSpeaker: updated.activeSpeaker || null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/gd/rooms/:id/speech — Atomically append a speech contribution (prevents VersionError races)
router.post('/rooms/:id/speech', requireAuth, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Speech text is required' });
    }

    const entry = {
      student: req.user._id,
      studentName: req.user.name || 'Student',
      text: text.trim(),
      timestamp: new Date(),
    };

    const updated = await GDRoom.findByIdAndUpdate(
      req.params.id,
      { $push: { transcripts: entry } },
      { returnDocument: 'after', select: 'transcripts activeSpeaker' }
    );
    if (!updated) return res.status(404).json({ error: 'GD Room not found' });

    // Clear soft floor indicator if this student was holding it
    if (updated.activeSpeaker && String(updated.activeSpeaker.student || '') === String(req.user._id)) {
      await GDRoom.findOneAndUpdate(
        { _id: req.params.id, 'activeSpeaker.student': req.user._id },
        { $set: { activeSpeaker: { student: null, studentName: '', startedAt: null } } }
      ).catch(() => {});
    }

    res.json({ success: true, transcripts: updated.transcripts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/gd/rooms/:id/end — End GD session & trigger local AI report evaluation (teacher/admin only)
router.post('/rooms/:id/end', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'teacher' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only the host teacher or an admin can end this GD session.' });
    }
    const room = await GDRoom.findById(req.params.id).populate('participants', 'name email');
    if (!room) return res.status(404).json({ error: 'GD Room not found' });

    const evaluatedRoom = await evaluateGdSession(room);
    const populated = await GDRoom.findById(evaluatedRoom._id)
      .populate('teacher', 'name email')
      .populate('participants', 'name email')
      .populate('reports.student', 'name email');

    res.json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/gd/rooms/:id/report — Retrieve GD session report for student and teacher
router.get('/rooms/:id/report', requireAuth, async (req, res) => {
  try {
    const room = await GDRoom.findById(req.params.id)
      .populate('teacher', 'name email')
      .populate('participants', 'name email')
      .populate('reports.student', 'name email');

    if (!room) return res.status(404).json({ error: 'GD Room not found' });
    res.json(room);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
