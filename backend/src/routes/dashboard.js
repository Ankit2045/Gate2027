const express = require('express');
const { getDb, toObjectId, getUserPaperCode } = require('../config/mongo');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

const istDateLabelFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
});

async function buildUserProgressSummary(db, userId) {
  const paperCode = await getUserPaperCode(db, userId);
  const now = Date.now();
  const thirtyDaysAgo = new Date(now - 30 * 86400000);
  const eightyFourDaysAgo = new Date(now - 84 * 86400000);

  const [
    totalPyqs,
    statusStats,
    totalPracticeSessions,
    testReports,
    subjects,
    topics,
    sylDocs,
    subjPyqCounts,
    subjUserCounts,
    studyDailyAgg,
    dailySolved,
    weeklyPerf,
    monthlyProgress,
    recentSolvedRaw,
    recentMistakesRaw,
    recentRevisedRaw,
  ] = await Promise.all([
    db.collection('questions').countDocuments({ paper_code: paperCode }),
    db
      .collection('question_user_status')
      .aggregate([
        { $match: { user_id: userId } },
        { $lookup: { from: 'questions', localField: 'question_id', foreignField: '_id', as: 'q' } },
        { $unwind: '$q' },
        { $match: { 'q.paper_code': paperCode } },
        {
          $group: {
            _id: null,
            attempted_pyqs: {
              $sum: {
                $cond: [
                  { $in: ['$status', ['attempted', 'correct', 'incorrect', 'needs_revision', 'mastered']] },
                  1,
                  0,
                ],
              },
            },
            solved_correct: {
              $sum: { $cond: [{ $in: ['$status', ['correct', 'mastered']] }, 1, 0] },
            },
            solved_incorrect: {
              $sum: { $cond: [{ $eq: ['$status', 'incorrect'] }, 1, 0] },
            },
          },
        },
      ])
      .toArray(),
    db.collection('practice_sessions').countDocuments({ user_id: userId }),
    db.collection('test_reports').find({ user_id: userId }).sort({ generated_at: 1 }).toArray(),
    db.collection('subjects').find({ paper_code: paperCode }).sort({ sort_order: 1, name: 1 }).toArray(),
    db.collection('topics').find({ paper_code: paperCode }, { projection: { subject_id: 1 } }).toArray(),
    db.collection('syllabus_progress').find({ user_id: userId }).toArray(),
    db
      .collection('questions')
      .aggregate([{ $match: { paper_code: paperCode } }, { $group: { _id: '$subject_id', total_pyqs: { $sum: 1 } } }])
      .toArray(),
    db
      .collection('question_user_status')
      .aggregate([
        {
          $match: {
            user_id: userId,
            status: { $in: ['attempted', 'correct', 'incorrect', 'needs_revision', 'mastered'] },
          },
        },
        { $lookup: { from: 'questions', localField: 'question_id', foreignField: '_id', as: 'q' } },
        { $unwind: '$q' },
        { $match: { 'q.paper_code': paperCode } },
        {
          $group: {
            _id: '$q.subject_id',
            attempted_pyqs: { $sum: 1 },
            correct_pyqs: { $sum: { $cond: [{ $in: ['$status', ['correct', 'mastered']] }, 1, 0] } },
            incorrect_pyqs: { $sum: { $cond: [{ $eq: ['$status', 'incorrect'] }, 1, 0] } },
          },
        },
      ])
      .toArray(),
    db
      .collection('study_logs')
      .aggregate([
        { $match: { user_id: userId } },
        {
          $group: {
            _id: '$log_date',
            minutes: { $sum: '$duration_minutes' },
            pyqs: { $sum: '$pyqs_attempted' },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
    db
      .collection('practice_attempts')
      .aggregate([
        { $match: { user_id: userId, attempted_at: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$attempted_at', timezone: 'Asia/Kolkata' } },
            attempted: { $sum: 1 },
            correct: { $sum: { $cond: [{ $eq: ['$is_correct', 1] }, 1, 0] } },
            incorrect: { $sum: { $cond: [{ $eq: ['$is_correct', 0] }, 1, 0] } },
          },
        },
        { $project: { _id: 0, day: '$_id', attempted: 1, correct: 1, incorrect: 1 } },
        { $sort: { day: 1 } },
      ])
      .toArray(),
    db
      .collection('practice_attempts')
      .aggregate([
        { $match: { user_id: userId, attempted_at: { $gte: eightyFourDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%G-W%V', date: '$attempted_at', timezone: 'Asia/Kolkata' } },
            attempted: { $sum: 1 },
            correct: { $sum: { $cond: [{ $eq: ['$is_correct', 1] }, 1, 0] } },
            evaluableCount: { $sum: { $cond: [{ $ne: ['$is_correct', null] }, 1, 0] } },
          },
        },
        {
          $project: {
            _id: 0,
            week: '$_id',
            attempted: 1,
            correct: 1,
            accuracy: {
              $cond: [
                { $gt: ['$evaluableCount', 0] },
                { $round: [{ $multiply: [{ $divide: ['$correct', '$evaluableCount'] }, 100] }, 1] },
                null,
              ],
            },
          },
        },
        { $sort: { week: 1 } },
      ])
      .toArray(),
    db
      .collection('practice_attempts')
      .aggregate([
        { $match: { user_id: userId } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$attempted_at', timezone: 'Asia/Kolkata' } },
            pyqs_attempted: { $sum: 1 },
            pyqs_correct: { $sum: { $cond: [{ $eq: ['$is_correct', 1] }, 1, 0] } },
          },
        },
        { $project: { _id: 0, month: '$_id', pyqs_attempted: 1, pyqs_correct: 1 } },
        { $sort: { month: 1 } },
      ])
      .toArray(),
    db.collection('practice_attempts').find({ user_id: userId }).sort({ attempted_at: -1 }).limit(8).toArray(),
    db.collection('practice_attempts').find({ user_id: userId, is_correct: 0 }).sort({ attempted_at: -1 }).limit(6).toArray(),
    db.collection('revision_history').find({ user_id: userId }).sort({ revised_at: -1 }).limit(6).toArray(),
  ]);

  const pa = statusStats[0] || { attempted_pyqs: 0, solved_correct: 0, solved_incorrect: 0 };
  const totalAttempted = Number(pa.attempted_pyqs || 0);
  const totalCorrect = Number(pa.solved_correct || 0);
  const totalIncorrect = Number(pa.solved_incorrect || 0);
  const overallAccuracy =
    totalCorrect + totalIncorrect > 0 ? Number(((totalCorrect / (totalCorrect + totalIncorrect)) * 100).toFixed(1)) : 0;

  const testIds = [...new Set(testReports.map((r) => r.test_id))];
  const attemptIds = [...new Set(testReports.map((r) => r.attempt_id))];
  const [testDocs, attemptDocs] = await Promise.all([
    testIds.length > 0 ? db.collection('tests').find({ _id: { $in: testIds } }, { projection: { title: 1 } }).toArray() : [],
    attemptIds.length > 0
      ? db.collection('test_attempts').find({ _id: { $in: attemptIds } }, { projection: { attempt_number: 1 } }).toArray()
      : [],
  ]);
  const testTitleMap = new Map(testDocs.map((t) => [t._id.toString(), t.title]));
  const attemptNumMap = new Map(attemptDocs.map((a) => [a._id.toString(), a.attempt_number]));

  let bestTestScore = null;
  let scoreSum = 0;
  const testProgression = testReports.map((r) => {
    const m = Number(r.marks_obtained || 0);
    scoreSum += m;
    if (bestTestScore === null || m > bestTestScore) bestTestScore = m;
    return {
      id: r._id.toString(),
      attempt_id: r.attempt_id.toString(),
      title: testTitleMap.get(r.test_id.toString()) || 'GATE Test',
      attempt_number: attemptNumMap.get(r.attempt_id.toString()) || 1,
      marks_obtained: r.marks_obtained,
      total_marks: r.total_marks,
      accuracy_pct: r.accuracy_pct,
      generated_at: r.generated_at,
      date_label: r.generated_at ? istDateLabelFmt.format(new Date(r.generated_at)) : '',
    };
  });
  const avgTestScore = testReports.length > 0 ? Number((scoreSum / testReports.length).toFixed(2)) : null;

  let totalStudyMinutes = 0;
  const studyDaily = studyDailyAgg.map((d) => {
    const mins = Number(d.minutes || 0);
    totalStudyMinutes += mins;
    return {
      day: d._id,
      hours: Number((mins / 60).toFixed(2)),
      pyqs: Number(d.pyqs || 0),
    };
  });

  const sylByTopic = new Map(sylDocs.map((s) => [s.topic_id.toString(), s.status]));
  const weight = {
    not_started: 0,
    learning: 0.25,
    completed: 0.5,
    pyqs_completed: 0.75,
    revision_completed: 0.9,
    test_completed: 1,
  };
  const sylBySubj = new Map();
  let totW = 0;
  for (const t of topics) {
    const st = sylByTopic.get(t._id.toString()) || 'not_started';
    const w = weight[st] || 0;
    totW += w;
    const sId = t.subject_id.toString();
    if (!sylBySubj.has(sId)) sylBySubj.set(sId, { sum: 0, cnt: 0 });
    const cur = sylBySubj.get(sId);
    cur.sum += w;
    cur.cnt += 1;
  }
  const overallSyllabusPct = topics.length > 0 ? Number(((totW / topics.length) * 100).toFixed(1)) : 0;

  const totalBySubj = new Map(subjPyqCounts.map((r) => [String(r._id), r.total_pyqs]));
  const userBySubj = new Map(subjUserCounts.map((r) => [String(r._id), r]));

  const subjectProgress = subjects.map((s) => {
    const sId = s._id.toString();
    const total = Number(totalBySubj.get(sId) || 0);
    const u = userBySubj.get(sId) || {};
    const attempted = Number(u.attempted_pyqs || 0);
    const correct = Number(u.correct_pyqs || 0);
    const incorrect = Number(u.incorrect_pyqs || 0);
    const unattempted = Math.max(0, total - attempted);
    const accuracy = correct + incorrect > 0 ? Number(((correct / (correct + incorrect)) * 100).toFixed(1)) : 0;
    const syl = sylBySubj.get(sId);
    const syllabusPct = syl && syl.cnt > 0 ? Number(((syl.sum / syl.cnt) * 100).toFixed(1)) : 0;
    return {
      id: sId,
      name: s.name,
      slug: s.slug,
      total_pyqs: total,
      attempted_pyqs: attempted,
      correct_pyqs: correct,
      incorrect_pyqs: incorrect,
      unattempted_pyqs: unattempted,
      accuracy,
      completion_pct: total > 0 ? Number(((attempted / total) * 100).toFixed(1)) : 0,
      syllabus_pct: syllabusPct,
    };
  });

  const recentQIds = [
    ...recentSolvedRaw.map((r) => r.question_id),
    ...recentMistakesRaw.map((r) => r.question_id),
    ...recentRevisedRaw.map((r) => r.question_id),
  ];
  const recentQDocs = recentQIds.length > 0
    ? await db
        .collection('questions')
        .find(
          { _id: { $in: recentQIds } },
          { projection: { question_uid: 1, year: 1, original_q_no: 1, subject_name: 1, topic_name: 1, question_text: 1 } }
        )
        .toArray()
    : [];
  const recentQMap = new Map(recentQDocs.map((q) => [q._id.toString(), q]));

  const recentSolved = recentSolvedRaw.map((paItem) => {
    const q = recentQMap.get(paItem.question_id.toString()) || {};
    return {
      id: paItem._id.toString(),
      question_id: paItem.question_id.toString(),
      is_correct: paItem.is_correct,
      selected_answer: paItem.selected_answer,
      attempted_at: paItem.attempted_at,
      question_uid: q.question_uid || null,
      year: q.year || null,
      original_q_no: q.original_q_no || null,
      subject_name: q.subject_name || null,
      topic_name: q.topic_name || null,
    };
  });

  const recentTests = testProgression.slice(-6).reverse();

  const recentMistakes = recentMistakesRaw.map((m) => {
    const q = recentQMap.get(m.question_id.toString()) || {};
    return {
      id: m._id.toString(),
      question_id: m.question_id.toString(),
      selected_answer: m.selected_answer,
      correct_answer_snapshot: m.correct_answer_snapshot,
      attempted_at: m.attempted_at,
      question_uid: q.question_uid || null,
      subject_name: q.subject_name || null,
      topic_name: q.topic_name || null,
      snippet: q.question_text ? String(q.question_text).slice(0, 120) : '',
    };
  });

  const recentRevised = recentRevisedRaw.map((rv) => {
    const q = recentQMap.get(rv.question_id.toString()) || {};
    return {
      id: rv._id.toString(),
      question_id: rv.question_id.toString(),
      revised_at: rv.revised_at,
      confidence_rating: rv.confidence_rating,
      question_uid: q.question_uid || null,
      subject_name: q.subject_name || null,
      topic_name: q.topic_name || null,
    };
  });

  return {
    paperCode,
    overview: {
      overallSyllabusPct,
      totalPyqs,
      attemptedPyqs: totalAttempted,
      solvedCorrect: totalCorrect,
      solvedIncorrect: totalIncorrect,
      overallAccuracy,
      totalPracticeSessions,
      totalTestsAttempted: testReports.length,
      bestTestScore,
      avgTestScore,
      totalStudyHours: Number((totalStudyMinutes / 60).toFixed(2)),
    },
    subjectProgress,
    charts: {
      dailySolved,
      weeklyPerf,
      monthlyProgress,
      testProgression: testProgression.map(({ id, title, attempt_number, marks_obtained, total_marks, accuracy_pct, date_label }) => ({
        id,
        title,
        attempt_number,
        marks_obtained,
        total_marks,
        accuracy_pct,
        date_label,
      })),
      studyDaily,
    },
    recentActivity: {
      recentSolved,
      recentTests,
      recentMistakes,
      recentRevised,
    },
  };
}

// Complete preparation dashboard + dynamic analytics charts from real DB records
router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const data = await buildUserProgressSummary(db, userId);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.buildUserProgressSummary = buildUserProgressSummary;
