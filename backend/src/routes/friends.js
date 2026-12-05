const express = require('express');
const { getDb, toObjectId, getUserPaperCode } = require('../config/mongo');
const { authenticateToken } = require('../middleware/auth');
const { buildUserProgressSummary } = require('./dashboard');

const router = express.Router();
router.use(authenticateToken);

async function buildFriendCard(db, targetUserId) {
  const [user, profile, summary] = await Promise.all([
    db.collection('users').findOne({ _id: targetUserId }, { projection: { username: 1, created_at: 1 } }),
    db.collection('profiles').findOne({ user_id: targetUserId }),
    buildUserProgressSummary(db, targetUserId),
  ]);
  if (!user || !profile) return null;

  const shareProg = profile.privacy_share_progress !== false;
  const shareTests = profile.privacy_share_tests !== false;
  const shareStudy = profile.privacy_share_study_logs !== false;

  return {
    id: user._id.toString(),
    username: user.username,
    full_name: profile.full_name || user.username,
    avatar_url: profile.avatar_url || null,
    gate_year: profile.gate_year || 2027,
    paper_code: summary.paperCode,
    branch: profile.branch || '',
    target_marks: profile.target_marks || '',
    target_institute: profile.target_institute || '',
    daily_study_target_hours: profile.daily_study_target_hours || 6,
    privacy: {
      share_progress: shareProg,
      share_tests: shareTests,
      share_study_logs: shareStudy,
    },
    overview: {
      overallSyllabusPct: shareProg ? summary.overview.overallSyllabusPct : null,
      totalPyqs: summary.overview.totalPyqs,
      attemptedPyqs: shareProg ? summary.overview.attemptedPyqs : null,
      solvedCorrect: shareProg ? summary.overview.solvedCorrect : null,
      solvedIncorrect: shareProg ? summary.overview.solvedIncorrect : null,
      overallAccuracy: shareProg ? summary.overview.overallAccuracy : null,
      totalTestsAttempted: shareTests ? summary.overview.totalTestsAttempted : null,
      bestTestScore: shareTests ? summary.overview.bestTestScore : null,
      avgTestScore: shareTests ? summary.overview.avgTestScore : null,
      totalStudyHours: shareStudy ? summary.overview.totalStudyHours : null,
    },
  };
}

// List connected friends, other platform users to connect with, and my own summary
router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);

    const [mySummary, myCard, links, allUsers] = await Promise.all([
      buildUserProgressSummary(db, userId),
      buildFriendCard(db, userId),
      db.collection('friendships').find({ user_id: userId }).toArray(),
      db.collection('users').find({ _id: { $ne: userId }, is_active: true }, { projection: { username: 1 } }).toArray(),
    ]);

    const friendIdSet = new Set(links.map((l) => l.friend_id.toString()));
    const friendCards = (
      await Promise.all(Array.from(friendIdSet).map((fid) => buildFriendCard(db, toObjectId(fid))))
    ).filter(Boolean);

    const discoverableRaw = allUsers.filter((u) => !friendIdSet.has(u._id.toString()));
    const discoverableProfiles = discoverableRaw.length
      ? await db
          .collection('profiles')
          .find({ user_id: { $in: discoverableRaw.map((u) => u._id) } })
          .toArray()
      : [];
    const discProfMap = new Map(discoverableProfiles.map((p) => [p.user_id.toString(), p]));
    const discoverable = await Promise.all(
      discoverableRaw.map(async (u) => {
        const prof = discProfMap.get(u._id.toString());
        const code = await getUserPaperCode(db, u._id);
        return {
          id: u._id.toString(),
          username: u.username,
          full_name: prof?.full_name || u.username,
          paper_code: code,
          branch: prof?.branch || '',
          target_institute: prof?.target_institute || '',
        };
      })
    );

    res.json({
      me: myCard,
      myFull: mySummary,
      friends: friendCards,
      discoverable,
    });
  } catch (err) {
    next(err);
  }
});

// Connect a study partner by username (creates mutual friend link)
router.post('/connect', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const { username } = req.body || {};
    if (!username || !String(username).trim()) {
      return res.status(400).json({ error: 'Friend username is required.' });
    }

    const target = await db.collection('users').findOne({
      username_lower: String(username).trim().toLowerCase(),
      is_active: true,
    });
    if (!target) {
      return res.status(404).json({ error: `No user found with username "@${String(username).trim()}".` });
    }
    if (target._id.equals(userId)) {
      return res.status(400).json({ error: 'You cannot add yourself as a friend.' });
    }

    const now = new Date();
    await Promise.all([
      db.collection('friendships').updateOne(
        { user_id: userId, friend_id: target._id },
        { $setOnInsert: { user_id: userId, friend_id: target._id, status: 'accepted', created_at: now } },
        { upsert: true }
      ),
      db.collection('friendships').updateOne(
        { user_id: target._id, friend_id: userId },
        { $setOnInsert: { user_id: target._id, friend_id: userId, status: 'accepted', created_at: now } },
        { upsert: true }
      ),
    ]);

    const card = await buildFriendCard(db, target._id);
    res.status(201).json({ friend: card });
  } catch (err) {
    next(err);
  }
});

// Detailed progress & side-by-side comparison for one friend
router.get('/:friendId/progress', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const friendId = toObjectId(req.params.friendId);
    if (!friendId) return res.status(400).json({ error: 'Invalid friendId.' });

    const link = await db.collection('friendships').findOne({ user_id: userId, friend_id: friendId });
    if (!link) return res.status(403).json({ error: 'You are not connected with this study partner.' });

    const [friendUser, friendProfile, friendSummary, mySummary] = await Promise.all([
      db.collection('users').findOne({ _id: friendId }, { projection: { username: 1, created_at: 1 } }),
      db.collection('profiles').findOne({ user_id: friendId }),
      buildUserProgressSummary(db, friendId),
      buildUserProgressSummary(db, userId),
    ]);

    if (!friendUser || !friendProfile) {
      return res.status(404).json({ error: 'Friend profile not found.' });
    }

    const shareProg = friendProfile.privacy_share_progress !== false;
    const shareTests = friendProfile.privacy_share_tests !== false;
    const shareStudy = friendProfile.privacy_share_study_logs !== false;

    res.json({
      friend: {
        id: friendUser._id.toString(),
        username: friendUser.username,
        full_name: friendProfile.full_name || friendUser.username,
        avatar_url: friendProfile.avatar_url || null,
        gate_year: friendProfile.gate_year || 2027,
        paper_code: friendSummary.paperCode,
        branch: friendProfile.branch || '',
        target_marks: friendProfile.target_marks || '',
        target_institute: friendProfile.target_institute || '',
        daily_study_target_hours: friendProfile.daily_study_target_hours || 6,
      },
      privacy: {
        share_progress: shareProg,
        share_tests: shareTests,
        share_study_logs: shareStudy,
      },
      overview: {
        overallSyllabusPct: shareProg ? friendSummary.overview.overallSyllabusPct : null,
        totalPyqs: friendSummary.overview.totalPyqs,
        attemptedPyqs: shareProg ? friendSummary.overview.attemptedPyqs : null,
        solvedCorrect: shareProg ? friendSummary.overview.solvedCorrect : null,
        solvedIncorrect: shareProg ? friendSummary.overview.solvedIncorrect : null,
        overallAccuracy: shareProg ? friendSummary.overview.overallAccuracy : null,
        totalPracticeSessions: shareProg ? friendSummary.overview.totalPracticeSessions : null,
        totalTestsAttempted: shareTests ? friendSummary.overview.totalTestsAttempted : null,
        bestTestScore: shareTests ? friendSummary.overview.bestTestScore : null,
        avgTestScore: shareTests ? friendSummary.overview.avgTestScore : null,
        totalStudyHours: shareStudy ? friendSummary.overview.totalStudyHours : null,
      },
      subjectProgress: shareProg ? friendSummary.subjectProgress : [],
      charts: {
        dailySolved: shareProg ? friendSummary.charts.dailySolved : [],
        weeklyPerf: shareProg ? friendSummary.charts.weeklyPerf : [],
        testProgression: shareTests ? friendSummary.charts.testProgression : [],
        studyDaily: shareStudy ? friendSummary.charts.studyDaily : [],
      },
      recentActivity: {
        recentSolved: shareProg ? friendSummary.recentActivity.recentSolved : [],
        recentTests: shareTests ? friendSummary.recentActivity.recentTests : [],
      },
      myComparison: {
        paperCode: mySummary.paperCode,
        overview: mySummary.overview,
        dailySolved: mySummary.charts.dailySolved,
        studyDaily: mySummary.charts.studyDaily,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:friendId', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const friendId = toObjectId(req.params.friendId);
    if (!friendId) return res.status(400).json({ error: 'Invalid friendId.' });

    await db.collection('friendships').deleteMany({
      $or: [
        { user_id: userId, friend_id: friendId },
        { user_id: friendId, friend_id: userId },
      ],
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
