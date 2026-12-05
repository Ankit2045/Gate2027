const express = require('express');
const { getDb, toObjectId, getUserPaperCode } = require('../config/mongo');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.get('/meta', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const paperCode = req.query.paperCode ? String(req.query.paperCode) : await getUserPaperCode(db, userId);

    const [
      subjects,
      topics,
      subtopics,
      usedConceptIds,
      years,
      sessions,
      subjTotals,
      topicTotals,
      subtopicTotals,
      unassignedTotals,
      userSubjStats,
      userTopicStats,
      userSubtopicStats,
    ] = await Promise.all([
      db.collection('subjects').find({ paper_code: paperCode }).sort({ sort_order: 1, name: 1 }).toArray(),
      db.collection('topics').find({ paper_code: paperCode }).sort({ name: 1 }).toArray(),
      db.collection('subtopics').find({ paper_code: paperCode }).sort({ name: 1 }).toArray(),
      db.collection('questions').distinct('concept_ids', { paper_code: paperCode }),
      db.collection('questions').distinct('year', { paper_code: paperCode }),
      db
        .collection('questions')
        .aggregate([
          { $match: { paper_code: paperCode } },
          { $group: { _id: { paper_key: '$paper_key', year: '$year', session: '$session' } } },
          { $project: { _id: 0, paper_key: '$_id.paper_key', year: '$_id.year', session: '$_id.session' } },
          { $sort: { year: -1, paper_key: 1 } },
        ])
        .toArray(),
      db
        .collection('questions')
        .aggregate([{ $match: { paper_code: paperCode } }, { $group: { _id: '$subject_id', total: { $sum: 1 } } }])
        .toArray(),
      db
        .collection('questions')
        .aggregate([{ $match: { paper_code: paperCode } }, { $group: { _id: '$topic_id', total: { $sum: 1 } } }])
        .toArray(),
      db
        .collection('questions')
        .aggregate([
          { $match: { paper_code: paperCode, subtopic_id: { $ne: null } } },
          { $group: { _id: '$subtopic_id', total: { $sum: 1 } } },
        ])
        .toArray(),
      db
        .collection('questions')
        .aggregate([
          { $match: { paper_code: paperCode, subtopic_id: null } },
          { $group: { _id: '$topic_id', total: { $sum: 1 } } },
        ])
        .toArray(),
      db
        .collection('question_user_status')
        .aggregate([
          { $match: { user_id: userId, status: { $in: ['attempted', 'correct', 'incorrect', 'needs_revision', 'mastered'] } } },
          { $lookup: { from: 'questions', localField: 'question_id', foreignField: '_id', as: 'q' } },
          { $unwind: '$q' },
          { $match: { 'q.paper_code': paperCode } },
          {
            $group: {
              _id: '$q.subject_id',
              attempted: { $sum: 1 },
              correct: { $sum: { $cond: [{ $in: ['$status', ['correct', 'mastered']] }, 1, 0] } },
            },
          },
        ])
        .toArray(),
      db
        .collection('question_user_status')
        .aggregate([
          { $match: { user_id: userId, status: { $in: ['attempted', 'correct', 'incorrect', 'needs_revision', 'mastered'] } } },
          { $lookup: { from: 'questions', localField: 'question_id', foreignField: '_id', as: 'q' } },
          { $unwind: '$q' },
          { $match: { 'q.paper_code': paperCode } },
          {
            $group: {
              _id: '$q.topic_id',
              attempted: { $sum: 1 },
              correct: { $sum: { $cond: [{ $in: ['$status', ['correct', 'mastered']] }, 1, 0] } },
            },
          },
        ])
        .toArray(),
      db
        .collection('question_user_status')
        .aggregate([
          { $match: { user_id: userId, status: { $in: ['attempted', 'correct', 'incorrect', 'needs_revision', 'mastered'] } } },
          { $lookup: { from: 'questions', localField: 'question_id', foreignField: '_id', as: 'q' } },
          { $unwind: '$q' },
          { $match: { 'q.paper_code': paperCode, 'q.subtopic_id': { $ne: null } } },
          {
            $group: {
              _id: '$q.subtopic_id',
              attempted: { $sum: 1 },
              correct: { $sum: { $cond: [{ $in: ['$status', ['correct', 'mastered']] }, 1, 0] } },
            },
          },
        ])
        .toArray(),
    ]);

    const concepts = usedConceptIds.length > 0
      ? await db.collection('concepts').find({ _id: { $in: usedConceptIds } }).sort({ name: 1 }).toArray()
      : [];

    const toCountMap = (arr) => new Map(arr.map((x) => [String(x._id), x]));
    const subjTotalMap = toCountMap(subjTotals);
    const topicTotalMap = toCountMap(topicTotals);
    const subtopicTotalMap = toCountMap(subtopicTotals);
    const unassignedTotalMap = toCountMap(unassignedTotals);
    const userSubjMap = toCountMap(userSubjStats);
    const userTopicMap = toCountMap(userTopicStats);
    const userSubtopicMap = toCountMap(userSubtopicStats);

    res.json({
      paperCode,
      subjects: subjects.map((s) => {
        const id = s._id.toString();
        const u = userSubjMap.get(id) || {};
        return {
          id,
          name: s.name,
          slug: s.slug,
          sort_order: s.sort_order,
          is_ga: s.is_ga ? 1 : 0,
          total_pyqs: Number(subjTotalMap.get(id)?.total || 0),
          attempted_pyqs: Number(u.attempted || 0),
          correct_pyqs: Number(u.correct || 0),
        };
      }),
      topics: topics.map((t) => {
        const id = t._id.toString();
        const u = userTopicMap.get(id) || {};
        return {
          id,
          subject_id: t.subject_id.toString(),
          name: t.name,
          slug: t.slug,
          total_pyqs: Number(topicTotalMap.get(id)?.total || 0),
          unassigned_pyqs: Number(unassignedTotalMap.get(id)?.total || 0),
          attempted_pyqs: Number(u.attempted || 0),
          correct_pyqs: Number(u.correct || 0),
        };
      }),
      subtopics: subtopics.map((st) => {
        const id = st._id.toString();
        const u = userSubtopicMap.get(id) || {};
        return {
          id,
          topic_id: st.topic_id.toString(),
          name: st.name,
          slug: st.slug,
          total_pyqs: Number(subtopicTotalMap.get(id)?.total || 0),
          attempted_pyqs: Number(u.attempted || 0),
          correct_pyqs: Number(u.correct || 0),
        };
      }),
      concepts: concepts.map((c) => ({ id: c._id.toString(), name: c.name, slug: c.slug })),
      years: years.sort((a, b) => b - a),
      sessions,
    });
  } catch (err) {
    next(err);
  }
});

async function hydrateQuestionsForUser(db, qDocs, userId) {
  if (qDocs.length === 0) return [];
  const qIds = qDocs.map((q) => q._id);

  const [statusRows, bmRows] = await Promise.all([
    db.collection('question_user_status').find({ user_id: userId, question_id: { $in: qIds } }).toArray(),
    db.collection('bookmarks').find({ user_id: userId, question_id: { $in: qIds } }).toArray(),
  ]);

  const statusMap = new Map(statusRows.map((s) => [s.question_id.toString(), s]));
  const bmSet = new Set(bmRows.map((b) => b.question_id.toString()));

  return qDocs.map((q) => {
    const idStr = q._id.toString();
    const st = statusMap.get(idStr);
    return {
      id: idStr,
      question_uid: q.question_uid,
      year: q.year,
      paper_code: q.paper_code,
      session: q.session,
      paper_key: q.paper_key,
      section: q.section,
      original_q_no: q.original_q_no,
      paper_q_order: q.paper_q_order,
      question_type: q.question_type,
      marks: q.marks,
      negative_marks: q.negative_marks,
      difficulty: q.difficulty,
      common_data_context: q.common_data_context,
      question_text: q.question_text,
      options: q.options || null,
      subject_id: q.subject_id?.toString(),
      subject_name: q.subject_name,
      topic_id: q.topic_id?.toString(),
      topic_name: q.topic_name,
      subtopic_id: q.subtopic_id ? q.subtopic_id.toString() : null,
      subtopic_name: q.subtopic_name,
      concepts: q.concepts || [],
      classification_confidence: q.classification_confidence,
      needs_manual_review: q.needs_manual_review ? 1 : 0,
      has_visual_element: q.has_visual_element ? 1 : 0,
      diagram_ref: q.diagram_ref,
      source_pdf: q.source_pdf,
      source_pages: q.source_pages,
      correct_answer: q.correct_answer,
      answer_status: q.answer_status,
      answer_key_ref: q.answer_key_ref,
      detailed_solution: q.detailed_solution,
      concept_explanation: q.concept_explanation,
      solution_status: q.solution_status,
      user_status: st?.status || 'unattempted',
      attempt_count: st?.attempt_count || 0,
      correct_count: st?.correct_count || 0,
      incorrect_count: st?.incorrect_count || 0,
      last_attempted_at: st?.last_attempted_at || null,
      is_bookmarked: bmSet.has(idStr),
    };
  });
}

router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const {
      paperCode: qPaperCode,
      subjectId,
      topicId,
      subtopicId,
      conceptId,
      year,
      yearFrom,
      yearTo,
      session,
      paperKey,
      questionType,
      marks,
      difficulty,
      attemptStatus,
      correctness,
      hasSolution,
      answerStatus,
      bookmarkedOnly,
      mode,
      search,
      page = '1',
      limit = '20',
      shuffle = '0',
    } = req.query;

    const effectivePaperCode = qPaperCode ? String(qPaperCode) : await getUserPaperCode(db, userId);

    const match = { paper_code: effectivePaperCode };
    if (subjectId && toObjectId(subjectId)) match.subject_id = toObjectId(subjectId);
    if (topicId && toObjectId(topicId)) match.topic_id = toObjectId(topicId);
    if (subtopicId === 'none') match.subtopic_id = null;
    else if (subtopicId && toObjectId(subtopicId)) match.subtopic_id = toObjectId(subtopicId);
    if (conceptId && toObjectId(conceptId)) match.concept_ids = toObjectId(conceptId);

    if (year) {
      match.year = Number(year);
    } else if (yearFrom || yearTo) {
      match.year = {};
      if (yearFrom) match.year.$gte = Number(yearFrom);
      if (yearTo) match.year.$lte = Number(yearTo);
    }
    if (session) match.session = String(session);
    if (paperKey) match.paper_key = String(paperKey);
    if (questionType && questionType !== 'ALL') match.question_type = String(questionType);
    if (marks) match.marks = Number(marks);
    if (difficulty && difficulty !== 'ALL') match.difficulty = String(difficulty);
    if (answerStatus && answerStatus !== 'ALL') match.answer_status = String(answerStatus);
    if (hasSolution === 'true' || hasSolution === '1') match.solution_status = 'AVAILABLE';
    else if (hasSolution === 'false' || hasSolution === '0') match.solution_status = 'NOT_AVAILABLE';

    if (search && String(search).trim()) {
      const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      match.$or = [
        { question_text: regex },
        { question_uid: regex },
        { topic_name: regex },
        { subject_name: regex },
      ];
    }

    const effectiveStatus =
      attemptStatus ||
      (mode === 'unattempted'
        ? 'unattempted'
        : mode === 'incorrect'
        ? 'incorrect'
        : mode === 'revision'
        ? 'needs_revision'
        : null);

    let idWhitelist = null;
    let idBlacklist = null;

    if (effectiveStatus && effectiveStatus !== 'ALL') {
      if (effectiveStatus === 'unattempted') {
        const nonUnattempted = await db
          .collection('question_user_status')
          .find({ user_id: userId, status: { $ne: 'unattempted' } }, { projection: { question_id: 1 } })
          .toArray();
        idBlacklist = nonUnattempted.map((x) => x.question_id);
      } else {
        const matchedSt = await db
          .collection('question_user_status')
          .find({ user_id: userId, status: String(effectiveStatus) }, { projection: { question_id: 1 } })
          .toArray();
        idWhitelist = matchedSt.map((x) => x.question_id);
      }
    }

    if (correctness === 'correct' || correctness === 'incorrect') {
      const field = correctness === 'correct' ? 'correct_count' : 'incorrect_count';
      const rows = await db
        .collection('question_user_status')
        .find({ user_id: userId, [field]: { $gt: 0 } }, { projection: { question_id: 1 } })
        .toArray();
      const setIds = rows.map((x) => x.question_id);
      idWhitelist = idWhitelist ? idWhitelist.filter((id) => setIds.some((s) => s.equals(id))) : setIds;
    }

    if (bookmarkedOnly === 'true' || bookmarkedOnly === '1' || mode === 'bookmarked') {
      const bms = await db.collection('bookmarks').find({ user_id: userId }, { projection: { question_id: 1 } }).toArray();
      const bmIds = bms.map((b) => b.question_id);
      idWhitelist = idWhitelist ? idWhitelist.filter((id) => bmIds.some((b) => b.equals(id))) : bmIds;
    }

    if (mode === 'revision') {
      const revs = await db
        .collection('revisions')
        .find({ user_id: userId, is_active: true }, { projection: { question_id: 1 } })
        .toArray();
      const revIds = revs.map((r) => r.question_id);
      idWhitelist = idWhitelist ? idWhitelist.filter((id) => revIds.some((r) => r.equals(id))) : revIds;
    }

    if (idWhitelist !== null) {
      match._id = { $in: idWhitelist };
    } else if (idBlacklist !== null && idBlacklist.length > 0) {
      match._id = { $nin: idBlacklist };
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const total = await db.collection('questions').countDocuments(match);
    let qDocs;
    if (shuffle === '1' || mode === 'random') {
      qDocs = await db
        .collection('questions')
        .aggregate([{ $match: match }, { $sample: { size: limitNum } }])
        .toArray();
    } else {
      qDocs = await db
        .collection('questions')
        .find(match)
        .sort({ year: -1, paper_key: 1, paper_q_order: 1 })
        .skip(skip)
        .limit(limitNum)
        .toArray();
    }

    const hydrated = await hydrateQuestionsForUser(db, qDocs, userId);

    res.json({
      questions: hydrated,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const qId = toObjectId(req.params.id);
    if (!qId) return res.status(400).json({ error: 'Invalid question ID' });

    const qDoc = await db.collection('questions').findOne({ _id: qId });
    if (!qDoc) return res.status(404).json({ error: 'Question not found' });

    const [hydrated] = await hydrateQuestionsForUser(db, [qDoc], userId);
    const history = await db
      .collection('practice_attempts')
      .find({ user_id: userId, question_id: qId })
      .sort({ attempted_at: -1 })
      .toArray();

    res.json({
      question: hydrated,
      attemptHistory: history.map((h) => ({
        id: h._id.toString(),
        session_id: h.session_id ? h.session_id.toString() : null,
        selected_answer: h.selected_answer,
        correct_answer_snapshot: h.correct_answer_snapshot,
        is_correct: h.is_correct,
        marks_awarded: h.marks_awarded,
        time_taken_seconds: h.time_taken_seconds,
        marked_for_review: h.marked_for_review,
        bookmarked_at_attempt: h.bookmarked_at_attempt,
        attempted_at: h.attempted_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.hydrateQuestionsForUser = hydrateQuestionsForUser;
