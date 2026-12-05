const express = require('express');
const { getDb, toObjectId, getUserPaperCode, inferPaperCodeFromBranch } = require('../config/mongo');
const { authenticateToken } = require('../middleware/auth');
const { seedInitialUserSyllabus } = require('./auth');

const router = express.Router();
router.use(authenticateToken);

router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const [user, profile, settings, studyAgg] = await Promise.all([
      db.collection('users').findOne({ _id: userId }),
      db.collection('profiles').findOne({ user_id: userId }),
      db.collection('user_settings').findOne({ user_id: userId }),
      db.collection('study_logs').aggregate([
        { $match: { user_id: userId } },
        { $group: { _id: null, total_minutes: { $sum: '$duration_minutes' } } },
      ]).toArray(),
    ]);

    if (!user || !profile) return res.status(404).json({ error: 'Profile not found' });
    const totalMinutes = studyAgg[0]?.total_minutes || 0;
    const paperCode = await getUserPaperCode(db, userId);

    res.json({
      profile: {
        user_id: user._id.toString(),
        username: user.username,
        account_created_at: user.created_at,
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        gate_year: profile.gate_year,
        paper_code: paperCode,
        branch: profile.branch,
        target_marks: profile.target_marks,
        target_institute: profile.target_institute,
        daily_study_target_hours: profile.daily_study_target_hours,
        prep_start_date: profile.prep_start_date,
        privacy_share_progress: profile.privacy_share_progress ? 1 : 0,
        privacy_share_tests: profile.privacy_share_tests ? 1 : 0,
        privacy_share_study_logs: profile.privacy_share_study_logs ? 1 : 0,
        theme: settings?.theme || 'dark',
        default_revision_intervals_json: settings?.default_revision_intervals_json || [1, 3, 7, 14],
        timezone: settings?.timezone || 'Asia/Kolkata',
        total_study_hours: Number((totalMinutes / 60).toFixed(2)),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const body = req.body || {};
    const updates = { updated_at: new Date() };

    if (body.full_name !== undefined) updates.full_name = body.full_name;
    if (body.avatar_url !== undefined) updates.avatar_url = body.avatar_url;
    if (body.gate_year !== undefined) updates.gate_year = Number(body.gate_year);
    if (body.paper_code === 'CS' || body.paper_code === 'XH-C2') {
      updates.paper_code = body.paper_code;
      await seedInitialUserSyllabus(db, userId, body.paper_code);
    } else if (body.branch !== undefined && body.paper_code === undefined) {
      const inferred = inferPaperCodeFromBranch(body.branch, req.user.username);
      updates.paper_code = inferred;
      await seedInitialUserSyllabus(db, userId, inferred);
    }
    if (body.branch !== undefined) updates.branch = body.branch;
    if (body.target_marks !== undefined) updates.target_marks = body.target_marks;
    if (body.target_institute !== undefined) updates.target_institute = body.target_institute;
    if (body.daily_study_target_hours !== undefined) updates.daily_study_target_hours = Number(body.daily_study_target_hours);
    if (body.prep_start_date !== undefined) updates.prep_start_date = body.prep_start_date;
    if (body.privacy_share_progress !== undefined) updates.privacy_share_progress = Boolean(body.privacy_share_progress);
    if (body.privacy_share_tests !== undefined) updates.privacy_share_tests = Boolean(body.privacy_share_tests);
    if (body.privacy_share_study_logs !== undefined) updates.privacy_share_study_logs = Boolean(body.privacy_share_study_logs);

    const updated = await db.collection('profiles').findOneAndUpdate(
      { user_id: userId },
      { $set: updates },
      { returnDocument: 'after' }
    );
    res.json({ profile: updated });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const { theme, default_revision_intervals, timezone } = req.body || {};
    const updates = { updated_at: new Date() };
    if (theme) updates.theme = theme;
    if (Array.isArray(default_revision_intervals)) {
      updates.default_revision_intervals_json = default_revision_intervals.map(Number).filter((n) => n > 0);
    }
    if (timezone) updates.timezone = timezone;

    const updated = await db.collection('user_settings').findOneAndUpdate(
      { user_id: userId },
      { $set: updates },
      { returnDocument: 'after' }
    );
    res.json({ settings: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
