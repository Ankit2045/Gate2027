const express = require('express');
const { getDb, toObjectId } = require('../config/mongo');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

const istDateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// List study logs + summary metrics + heatmap
router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);

    const [rawLogs, subjects, topics] = await Promise.all([
      db.collection('study_logs').find({ user_id: userId }).sort({ log_date: -1, _id: -1 }).limit(200).toArray(),
      db.collection('subjects').find({}, { projection: { name: 1 } }).toArray(),
      db.collection('topics').find({}, { projection: { name: 1 } }).toArray(),
    ]);

    const subjMap = new Map(subjects.map((s) => [s._id.toString(), s.name]));
    const topicMap = new Map(topics.map((t) => [t._id.toString(), t.name]));

    const logs = rawLogs.map((l) => ({
      id: l._id.toString(),
      log_date: l.log_date,
      subject_id: l.subject_id ? l.subject_id.toString() : null,
      topic_id: l.topic_id ? l.topic_id.toString() : null,
      subject_name: l.subject_id ? subjMap.get(l.subject_id.toString()) || null : null,
      topic_name: l.topic_id ? topicMap.get(l.topic_id.toString()) || null : null,
      duration_minutes: l.duration_minutes || 0,
      lectures_completed: l.lectures_completed || 0,
      pyqs_attempted: l.pyqs_attempted || 0,
      pyqs_correct: l.pyqs_correct || 0,
      tests_attempted: l.tests_attempted || 0,
      revisions_completed: l.revisions_completed || 0,
      notes: l.notes || null,
      created_at: l.created_at,
    }));

    const heatmap = await db
      .collection('study_logs')
      .aggregate([
        { $match: { user_id: userId } },
        {
          $group: {
            _id: '$log_date',
            minutes: { $sum: '$duration_minutes' },
            pyqs_attempted: { $sum: '$pyqs_attempted' },
            pyqs_correct: { $sum: '$pyqs_correct' },
          },
        },
        { $project: { _id: 0, day: '$_id', minutes: 1, pyqs_attempted: 1, pyqs_correct: 1 } },
        { $sort: { day: 1 } },
      ])
      .toArray();

    const nowMs = Date.now();
    const todayStr = istDateFmt.format(new Date(nowMs));
    const weekAgoStr = istDateFmt.format(new Date(nowMs - 7 * 86400000));
    const monthAgoStr = istDateFmt.format(new Date(nowMs - 30 * 86400000));

    let todayMinutes = 0;
    let weekMinutes = 0;
    let monthMinutes = 0;
    let totalMinutes = 0;
    for (const h of heatmap) {
      const m = Number(h.minutes || 0);
      totalMinutes += m;
      if (h.day === todayStr) todayMinutes += m;
      if (h.day >= weekAgoStr) weekMinutes += m;
      if (h.day >= monthAgoStr) monthMinutes += m;
    }
    const activeDays = heatmap.length;

    res.json({
      logs,
      heatmap,
      summary: {
        todayHours: Number((todayMinutes / 60).toFixed(2)),
        weeklyHours: Number((weekMinutes / 60).toFixed(2)),
        monthlyHours: Number((monthMinutes / 60).toFixed(2)),
        totalHours: Number((totalMinutes / 60).toFixed(2)),
        activeDays,
        avgDailyHours: activeDays > 0 ? Number((totalMinutes / 60 / activeDays).toFixed(2)) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Add study log entry (multiple entries per day allowed)
router.post('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const {
      log_date,
      subject_id = null,
      topic_id = null,
      duration_minutes = 0,
      lectures_completed = 0,
      pyqs_attempted = 0,
      pyqs_correct = 0,
      tests_attempted = 0,
      revisions_completed = 0,
      notes = null,
    } = req.body || {};

    if (!log_date || !/^\d{4}-\d{2}-\d{2}$/.test(String(log_date).slice(0, 10))) {
      return res.status(400).json({ error: 'log_date is required (YYYY-MM-DD).' });
    }

    const r = await db.collection('study_logs').insertOne({
      user_id: toObjectId(req.user.id),
      log_date: String(log_date).slice(0, 10),
      subject_id: toObjectId(subject_id),
      topic_id: toObjectId(topic_id),
      duration_minutes: Math.max(0, Number(duration_minutes) || 0),
      lectures_completed: Math.max(0, Number(lectures_completed) || 0),
      pyqs_attempted: Math.max(0, Number(pyqs_attempted) || 0),
      pyqs_correct: Math.max(0, Number(pyqs_correct) || 0),
      tests_attempted: Math.max(0, Number(tests_attempted) || 0),
      revisions_completed: Math.max(0, Number(revisions_completed) || 0),
      notes: notes || null,
      created_at: new Date(),
    });

    res.status(201).json({ id: r.insertedId.toString() });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const db = await getDb();
    const logId = toObjectId(req.params.id);
    if (!logId) return res.status(400).json({ error: 'Invalid study log id.' });
    await db.collection('study_logs').deleteOne({ _id: logId, user_id: toObjectId(req.user.id) });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
