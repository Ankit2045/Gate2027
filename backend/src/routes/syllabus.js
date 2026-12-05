const express = require('express');
const { getDb, toObjectId, getUserPaperCode } = require('../config/mongo');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

// Full syllabus tree with lecture progress + topic status + PYQ stats scoped to user's paper_code
router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const paperCode = await getUserPaperCode(db, userId);

    const [subjects, topics, sylDocs, lecDocs, pyqCountsByTopic, userStatusRows] = await Promise.all([
      db.collection('subjects').find({ paper_code: paperCode }).sort({ sort_order: 1, name: 1 }).toArray(),
      db.collection('topics').find({ paper_code: paperCode }).sort({ name: 1 }).toArray(),
      db.collection('syllabus_progress').find({ user_id: userId }).toArray(),
      db.collection('lecture_progress').find({ user_id: userId }).toArray(),
      db
        .collection('questions')
        .aggregate([{ $match: { paper_code: paperCode } }, { $group: { _id: '$topic_id', total_pyqs: { $sum: 1 } } }])
        .toArray(),
      db
        .collection('question_user_status')
        .aggregate([
          { $match: { user_id: userId, status: { $in: ['correct', 'mastered', 'attempted', 'incorrect', 'needs_revision'] } } },
          {
            $lookup: {
              from: 'questions',
              localField: 'question_id',
              foreignField: '_id',
              as: 'q',
            },
          },
          { $unwind: '$q' },
          { $match: { 'q.paper_code': paperCode } },
          {
            $group: {
              _id: '$q.topic_id',
              attempted_pyqs: { $sum: 1 },
              solved_pyqs: {
                $sum: { $cond: [{ $in: ['$status', ['correct', 'mastered']] }, 1, 0] },
              },
            },
          },
        ])
        .toArray(),
    ]);

    const sylMap = new Map(sylDocs.map((s) => [s.topic_id.toString(), s]));
    const lecMap = new Map(lecDocs.map((l) => [l.topic_id.toString(), l]));
    const totalPyqMap = new Map(pyqCountsByTopic.map((r) => [String(r._id), r.total_pyqs]));
    const userPyqMap = new Map(userStatusRows.map((r) => [String(r._id), r]));

    const statusWeight = {
      not_started: 0,
      learning: 0.25,
      completed: 0.5,
      pyqs_completed: 0.75,
      revision_completed: 0.9,
      test_completed: 1.0,
    };

    const bySubject = new Map();
    for (const s of subjects) {
      const sId = s._id.toString();
      bySubject.set(sId, {
        id: sId,
        name: s.name,
        slug: s.slug,
        sort_order: s.sort_order,
        is_ga: s.is_ga ? 1 : 0,
        topics: [],
        completion_pct: 0,
        lecture_completion_pct: 0,
      });
    }

    for (const t of topics) {
      const tId = t._id.toString();
      const sId = t.subject_id.toString();
      if (!bySubject.has(sId)) continue;
      const sp = sylMap.get(tId);
      const lp = lecMap.get(tId);
      const up = userPyqMap.get(tId);

      bySubject.get(sId).topics.push({
        topic_id: tId,
        subject_id: sId,
        topic_name: t.name,
        status: sp?.status || 'not_started',
        important_concepts: sp?.important_concepts || null,
        formula_sheet: sp?.formula_sheet || null,
        notes: sp?.notes || null,
        updated_at: sp?.updated_at || null,
        total_lectures: Number(lp?.total_lectures || 0),
        completed_lectures: Number(lp?.completed_lectures || 0),
        lecture_source: lp?.lecture_source || null,
        total_pyqs: Number(totalPyqMap.get(tId) || 0),
        attempted_pyqs: Number(up?.attempted_pyqs || 0),
        solved_pyqs: Number(up?.solved_pyqs || 0),
      });
    }

    let totalTopicWeight = 0;
    let totalTopicCount = 0;
    for (const subj of bySubject.values()) {
      const cnt = subj.topics.length;
      if (cnt > 0) {
        const wSum = subj.topics.reduce((acc, t) => acc + (statusWeight[t.status] || 0), 0);
        subj.completion_pct = Number(((wSum / cnt) * 100).toFixed(1));
        totalTopicWeight += wSum;
        totalTopicCount += cnt;

        const totLec = subj.topics.reduce((acc, t) => acc + Number(t.total_lectures || 0), 0);
        const compLec = subj.topics.reduce((acc, t) => acc + Number(t.completed_lectures || 0), 0);
        subj.lecture_completion_pct = totLec > 0 ? Number(((Math.min(compLec, totLec) / totLec) * 100).toFixed(1)) : 0;
      }
    }

    const overallCompletionPct = totalTopicCount > 0 ? Number(((totalTopicWeight / totalTopicCount) * 100).toFixed(1)) : 0;

    res.json({
      paperCode,
      overallCompletionPct,
      subjects: Array.from(bySubject.values()),
    });
  } catch (err) {
    next(err);
  }
});

// Update topic syllabus progress & notes/formula sheet
router.put('/topic/:topicId', async (req, res, next) => {
  try {
    const db = await getDb();
    const topicId = toObjectId(req.params.topicId);
    const userId = toObjectId(req.user.id);
    if (!topicId) return res.status(400).json({ error: 'Invalid topicId.' });

    const topicDoc = await db.collection('topics').findOne({ _id: topicId });
    if (!topicDoc) return res.status(404).json({ error: 'Topic not found.' });

    const { status, important_concepts, formula_sheet, notes, total_lectures, completed_lectures, lecture_source } = req.body || {};
    const now = new Date();

    const setFields = {
      subject_id: topicDoc.subject_id,
      updated_at: now,
    };
    if (status !== undefined) setFields.status = status;
    if (important_concepts !== undefined) setFields.important_concepts = important_concepts;
    if (formula_sheet !== undefined) setFields.formula_sheet = formula_sheet;
    if (notes !== undefined) setFields.notes = notes;

    const setOnInsert = { created_at: now };
    if (status === undefined) setOnInsert.status = 'not_started';

    await db.collection('syllabus_progress').updateOne(
      { user_id: userId, topic_id: topicId },
      { $set: setFields, $setOnInsert: setOnInsert },
      { upsert: true }
    );

    if (total_lectures !== undefined || completed_lectures !== undefined || lecture_source !== undefined) {
      const lecSet = { subject_id: topicDoc.subject_id, updated_at: now };
      const lecInsert = { created_at: now };
      if (total_lectures !== undefined) lecSet.total_lectures = Math.max(0, Number(total_lectures) || 0);
      else lecInsert.total_lectures = 0;
      if (completed_lectures !== undefined) lecSet.completed_lectures = Math.max(0, Number(completed_lectures) || 0);
      else lecInsert.completed_lectures = 0;
      if (lecture_source !== undefined) lecSet.lecture_source = lecture_source;

      await db.collection('lecture_progress').updateOne(
        { user_id: userId, topic_id: topicId },
        { $set: lecSet, $setOnInsert: lecInsert },
        { upsert: true }
      );
    }

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
