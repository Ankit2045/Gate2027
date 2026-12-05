const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { getDb, toObjectId, inferPaperCodeFromBranch, getUserPaperCode } = require('../config/mongo');
const { authenticateToken, getJwtSecret } = require('../middleware/auth');

const router = express.Router();

async function seedInitialUserSyllabus(db, userId, paperCode = 'CS') {
  const topics = await db.collection('topics').find({ paper_code: paperCode }).toArray();
  if (topics.length === 0) return;
  const now = new Date();
  await db.collection('syllabus_progress').bulkWrite(
    topics.map((t) => ({
      updateOne: {
        filter: { user_id: userId, topic_id: t._id },
        update: {
          $setOnInsert: {
            user_id: userId,
            subject_id: t.subject_id,
            topic_id: t._id,
            status: 'not_started',
            important_concepts: '',
            formula_sheet: '',
            notes: '',
            created_at: now,
            updated_at: now,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false }
  );
  await db.collection('lecture_progress').bulkWrite(
    topics.map((t) => ({
      updateOne: {
        filter: { user_id: userId, topic_id: t._id },
        update: {
          $setOnInsert: {
            user_id: userId,
            subject_id: t.subject_id,
            topic_id: t._id,
            total_lectures: 0,
            completed_lectures: 0,
            lecture_source: '',
            created_at: now,
            updated_at: now,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false }
  );
}

async function autoLinkKnownStudyPartner(db, newUserId, newUsernameLower) {
  // Automatically connect Ankit (CS) and Nitika (XH-C2) as study friends when both accounts exist
  const partnerUsernames = ['ankit', 'nitika'].filter((u) => u !== newUsernameLower);
  if (partnerUsernames.length === 0) return;
  const partners = await db
    .collection('users')
    .find({ username_lower: { $in: partnerUsernames } }, { projection: { _id: 1 } })
    .toArray();
  const now = new Date();
  for (const p of partners) {
    await Promise.all([
      db.collection('friendships').updateOne(
        { user_id: newUserId, friend_id: p._id },
        { $setOnInsert: { user_id: newUserId, friend_id: p._id, status: 'accepted', created_at: now } },
        { upsert: true }
      ),
      db.collection('friendships').updateOne(
        { user_id: p._id, friend_id: newUserId },
        { $setOnInsert: { user_id: p._id, friend_id: newUserId, status: 'accepted', created_at: now } },
        { upsert: true }
      ),
    ]);
  }
}

router.get('/setup-status', async (req, res, next) => {
  try {
    const db = await getDb();
    const count = await db.collection('users').countDocuments();
    res.json({ initialized: count > 0 });
  } catch (err) {
    next(err);
  }
});

router.post('/setup', async (req, res, next) => {
  try {
    const db = await getDb();
    const count = await db.collection('users').countDocuments();
    if (count > 0) {
      return res.status(400).json({ error: 'Platform is already initialized. Please sign in.' });
    }

    const {
      username = 'Ankit',
      password,
      fullName = 'Ankit Singh',
      gateYear = 2027,
      paperCode,
      branch = 'Computer Science and Information Technology',
      targetMarks = '70+ marks',
      targetInstitute = 'IIT Roorkee',
      dailyStudyTargetHours = 6.0,
    } = req.body || {};

    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }
    const cleanUsername = String(username).trim();
    if (!cleanUsername) {
      return res.status(400).json({ error: 'Username is required.' });
    }

    const effectivePaperCode =
      paperCode === 'XH-C2' || paperCode === 'CS'
        ? paperCode
        : inferPaperCodeFromBranch(branch, cleanUsername);

    const now = new Date();
    const hash = await bcrypt.hash(String(password), 12);
    const uRes = await db.collection('users').insertOne({
      username: cleanUsername,
      username_lower: cleanUsername.toLowerCase(),
      password_hash: hash,
      role: 'admin',
      is_active: true,
      created_at: now,
      updated_at: now,
    });
    const userId = uRes.insertedId;

    await db.collection('profiles').insertOne({
      user_id: userId,
      full_name: fullName,
      avatar_url: null,
      gate_year: Number(gateYear),
      paper_code: effectivePaperCode,
      branch,
      target_marks: targetMarks,
      target_institute: targetInstitute,
      daily_study_target_hours: Number(dailyStudyTargetHours),
      prep_start_date: now.toISOString().slice(0, 10),
      privacy_share_progress: true,
      privacy_share_tests: true,
      privacy_share_study_logs: true,
      created_at: now,
      updated_at: now,
    });

    await db.collection('user_settings').insertOne({
      user_id: userId,
      theme: 'dark',
      default_revision_intervals_json: [1, 3, 7, 14],
      timezone: 'Asia/Kolkata',
      updated_at: now,
    });

    await seedInitialUserSyllabus(db, userId, effectivePaperCode);

    const token = jwt.sign(
      { id: userId.toString(), username: cleanUsername, role: 'admin', paperCode: effectivePaperCode },
      getJwtSecret(),
      { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
    );

    res.status(201).json({
      token,
      user: { id: userId.toString(), username: cleanUsername, role: 'admin', fullName, paper_code: effectivePaperCode },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const db = await getDb();
    const {
      username,
      password,
      fullName,
      gateYear = 2027,
      paperCode,
      branch,
      targetMarks,
      targetInstitute,
      dailyStudyTargetHours = 6.0,
    } = req.body || {};
    if (!username || !password || String(password).length < 6) {
      return res.status(400).json({ error: 'Valid username and password (min 6 chars) are required.' });
    }
    const cleanUsername = String(username).trim();
    const usernameLower = cleanUsername.toLowerCase();
    const existing = await db.collection('users').findOne({ username_lower: usernameLower });
    if (existing) {
      return res.status(409).json({ error: 'Username already taken.' });
    }

    const effectivePaperCode =
      paperCode === 'XH-C2' || paperCode === 'CS'
        ? paperCode
        : inferPaperCodeFromBranch(branch, cleanUsername);

    const defaultBranch =
      effectivePaperCode === 'XH-C2'
        ? 'Humanities & Social Sciences — English (XH-C2)'
        : 'Computer Science and Information Technology';

    const now = new Date();
    const hash = await bcrypt.hash(String(password), 12);
    const uRes = await db.collection('users').insertOne({
      username: cleanUsername,
      username_lower: usernameLower,
      password_hash: hash,
      role: 'user',
      is_active: true,
      created_at: now,
      updated_at: now,
    });
    const userId = uRes.insertedId;

    await db.collection('profiles').insertOne({
      user_id: userId,
      full_name: fullName || cleanUsername,
      avatar_url: null,
      gate_year: Number(gateYear) || 2027,
      paper_code: effectivePaperCode,
      branch: branch || defaultBranch,
      target_marks: targetMarks || '70+ marks',
      target_institute: targetInstitute || (effectivePaperCode === 'XH-C2' ? 'IIT Delhi / IIT Madras' : 'IIT Roorkee'),
      daily_study_target_hours: Number(dailyStudyTargetHours) || 6.0,
      prep_start_date: now.toISOString().slice(0, 10),
      privacy_share_progress: true,
      privacy_share_tests: true,
      privacy_share_study_logs: true,
      created_at: now,
      updated_at: now,
    });

    await db.collection('user_settings').insertOne({
      user_id: userId,
      theme: 'dark',
      default_revision_intervals_json: [1, 3, 7, 14],
      timezone: 'Asia/Kolkata',
      updated_at: now,
    });

    await seedInitialUserSyllabus(db, userId, effectivePaperCode);
    await autoLinkKnownStudyPartner(db, userId, usernameLower);

    const token = jwt.sign(
      { id: userId.toString(), username: cleanUsername, role: 'user', paperCode: effectivePaperCode },
      getJwtSecret(),
      { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
    );
    res.status(201).json({
      token,
      user: {
        id: userId.toString(),
        username: cleanUsername,
        role: 'user',
        fullName: fullName || cleanUsername,
        paper_code: effectivePaperCode,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const db = await getDb();
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const user = await db.collection('users').findOne({ username_lower: String(username).trim().toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is disabled.' });
    }

    const valid = await bcrypt.compare(String(password), user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const [profile, paperCode] = await Promise.all([
      db.collection('profiles').findOne({ user_id: user._id }),
      getUserPaperCode(db, user._id),
    ]);
    await seedInitialUserSyllabus(db, user._id, paperCode);

    const token = jwt.sign(
      { id: user._id.toString(), username: user.username, role: user.role, paperCode },
      getJwtSecret(),
      { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
    );

    res.json({
      token,
      user: {
        id: user._id.toString(),
        username: user.username,
        role: user.role,
        fullName: profile?.full_name || user.username,
        paper_code: paperCode,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const user = await db.collection('users').findOne({ _id: userId });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const [profile, settings, paperCode] = await Promise.all([
      db.collection('profiles').findOne({ user_id: userId }),
      db.collection('user_settings').findOne({ user_id: userId }),
      getUserPaperCode(db, userId),
    ]);

    res.json({
      user: {
        id: user._id.toString(),
        username: user.username,
        role: user.role,
        created_at: user.created_at,
        full_name: profile?.full_name || user.username,
        avatar_url: profile?.avatar_url || null,
        paper_code: paperCode,
        branch: profile?.branch || '',
        gate_year: profile?.gate_year || 2027,
        theme: settings?.theme || 'dark',
        default_revision_intervals_json: settings?.default_revision_intervals_json || [1, 3, 7, 14],
        timezone: settings?.timezone || 'Asia/Kolkata',
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', authenticateToken, async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'Current password and new password (min 6 chars) are required.' });
    }
    const user = await db.collection('users').findOne({ _id: userId });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const ok = await bcrypt.compare(String(currentPassword), user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Current password is incorrect.' });

    const newHash = await bcrypt.hash(String(newPassword), 12);
    await db.collection('users').updateOne({ _id: userId }, { $set: { password_hash: newHash, updated_at: new Date() } });
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.seedInitialUserSyllabus = seedInitialUserSyllabus;
