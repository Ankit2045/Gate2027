const express = require('express');
const { getDb, toObjectId } = require('../config/mongo');
const { authenticateToken } = require('../middleware/auth');
const { evaluateResponse } = require('../utils/evaluator');

const router = express.Router();
router.use(authenticateToken);

router.post('/sessions', async (req, res, next) => {
  try {
    const db = await getDb();
    const { mode = 'custom', filters = {} } = req.body || {};
    const r = await db.collection('practice_sessions').insertOne({
      user_id: toObjectId(req.user.id),
      mode: String(mode),
      filters_json: filters,
      started_at: new Date(),
      ended_at: null,
      questions_attempted: 0,
      questions_correct: 0,
    });
    res.status(201).json({ sessionId: r.insertedId.toString() });
  } catch (err) {
    next(err);
  }
});

router.post('/sessions/:id/end', async (req, res, next) => {
  try {
    const db = await getDb();
    const sId = toObjectId(req.params.id);
    if (sId) {
      await db.collection('practice_sessions').updateOne(
        { _id: sId, user_id: toObjectId(req.user.id) },
        { $set: { ended_at: new Date() } }
      );
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/attempts', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const {
      questionId,
      sessionId = null,
      selectedAnswer = '',
      timeTakenSeconds = 0,
      markedForReview = false,
    } = req.body || {};

    const qId = toObjectId(questionId);
    if (!qId) return res.status(400).json({ error: 'Valid questionId is required.' });

    const q = await db.collection('questions').findOne({ _id: qId });
    if (!q) return res.status(404).json({ error: 'Question not found.' });

    const evalRes = evaluateResponse({
      questionType: q.question_type,
      marks: q.marks,
      negativeMarks: q.negative_marks,
      correctAnswer: q.correct_answer,
      answerStatus: q.answer_status,
      selectedAnswer,
    });

    const bm = await db.collection('bookmarks').findOne({ user_id: userId, question_id: qId });
    const now = new Date();

    const attRes = await db.collection('practice_attempts').insertOne({
      user_id: userId,
      session_id: toObjectId(sessionId),
      question_id: qId,
      selected_answer: selectedAnswer !== null && selectedAnswer !== undefined ? String(selectedAnswer).trim() : null,
      correct_answer_snapshot: q.correct_answer || 'NOT_AVAILABLE',
      is_correct: evalRes.evaluable ? (evalRes.isCorrect ? 1 : 0) : null,
      marks_awarded: evalRes.evaluable ? evalRes.marksAwarded : null,
      time_taken_seconds: Math.max(0, Number(timeTakenSeconds) || 0),
      marked_for_review: Boolean(markedForReview),
      bookmarked_at_attempt: Boolean(bm),
      attempted_at: now,
    });

    const prev = await db.collection('question_user_status').findOne({ user_id: userId, question_id: qId });
    const newAttemptCount = (prev?.attempt_count || 0) + 1;
    const newCorrectCount = (prev?.correct_count || 0) + (evalRes.evaluable && evalRes.isCorrect ? 1 : 0);
    const newIncorrectCount = (prev?.incorrect_count || 0) + (evalRes.evaluable && evalRes.isCorrect === false ? 1 : 0);

    let newStatus = 'attempted';
    if (markedForReview) {
      newStatus = 'needs_revision';
    } else if (evalRes.evaluable) {
      if (evalRes.isCorrect) {
        newStatus = newCorrectCount >= 2 && newIncorrectCount === 0 ? 'mastered' : 'correct';
      } else {
        newStatus = 'incorrect';
      }
    }

    await db.collection('question_user_status').updateOne(
      { user_id: userId, question_id: qId },
      {
        $set: {
          status: newStatus,
          attempt_count: newAttemptCount,
          correct_count: newCorrectCount,
          incorrect_count: newIncorrectCount,
          last_attempted_at: now,
        },
      },
      { upsert: true }
    );

    if ((evalRes.evaluable && evalRes.isCorrect === false) || markedForReview) {
      const revCategory = newIncorrectCount >= 2 ? 'repeated_mistakes' : evalRes.isCorrect === false ? 'previously_incorrect' : 'weak_concepts';
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      await db.collection('revisions').updateOne(
        { user_id: userId, question_id: qId },
        {
          $set: { category: revCategory, is_active: true, updated_at: now },
          $min: { next_due_at: tomorrow },
          $setOnInsert: { interval_days: 1, revision_count: 0, last_revised_at: null, notes: null, created_at: now },
        },
        { upsert: true }
      );
    }

    const sId = toObjectId(sessionId);
    if (sId) {
      await db.collection('practice_sessions').updateOne(
        { _id: sId, user_id: userId },
        { $inc: { questions_attempted: 1, questions_correct: evalRes.evaluable && evalRes.isCorrect ? 1 : 0 } }
      );
    }

    const history = await db
      .collection('practice_attempts')
      .find({ user_id: userId, question_id: qId })
      .sort({ attempted_at: -1 })
      .toArray();

    res.status(201).json({
      attemptId: attRes.insertedId.toString(),
      evaluation: {
        evaluable: evalRes.evaluable,
        isCorrect: evalRes.isCorrect,
        marksAwarded: evalRes.marksAwarded,
        negativeDeducted: evalRes.negativeDeducted,
        correctAnswer: q.correct_answer,
        answerStatus: q.answer_status,
        answerKeyRef: q.answer_key_ref,
        detailedSolution: q.detailed_solution,
        conceptExplanation: q.concept_explanation,
        solutionStatus: q.solution_status,
        sourcePdf: q.source_pdf,
        sourcePages: q.source_pages,
      },
      userStatus: newStatus,
      attemptHistory: history.map((h) => ({
        id: h._id.toString(),
        selected_answer: h.selected_answer,
        correct_answer_snapshot: h.correct_answer_snapshot,
        is_correct: h.is_correct,
        marks_awarded: h.marks_awarded,
        time_taken_seconds: h.time_taken_seconds,
        attempted_at: h.attempted_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/bookmarks/toggle', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const { questionId, note = null } = req.body || {};
    const qId = toObjectId(questionId);
    if (!qId) return res.status(400).json({ error: 'Valid questionId is required.' });

    const existing = await db.collection('bookmarks').findOne({ user_id: userId, question_id: qId });
    if (existing) {
      await db.collection('bookmarks').deleteOne({ _id: existing._id });
      return res.json({ bookmarked: false });
    }

    const now = new Date();
    await db.collection('bookmarks').insertOne({ user_id: userId, question_id: qId, note, created_at: now });
    const nextDue = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    await db.collection('revisions').updateOne(
      { user_id: userId, question_id: qId },
      {
        $setOnInsert: {
          category: 'important_pyqs',
          interval_days: 7,
          revision_count: 0,
          last_revised_at: null,
          next_due_at: nextDue,
          is_active: true,
          notes: null,
          created_at: now,
          updated_at: now,
        },
      },
      { upsert: true }
    );
    res.json({ bookmarked: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/status/:questionId', async (req, res, next) => {
  try {
    const db = await getDb();
    const { status } = req.body || {};
    const allowed = ['unattempted', 'attempted', 'correct', 'incorrect', 'needs_revision', 'mastered'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid question status.' });
    }
    const qId = toObjectId(req.params.questionId);
    if (!qId) return res.status(400).json({ error: 'Invalid questionId.' });

    await db.collection('question_user_status').updateOne(
      { user_id: toObjectId(req.user.id), question_id: qId },
      { $set: { status }, $setOnInsert: { attempt_count: 0, correct_count: 0, incorrect_count: 0, last_attempted_at: null } },
      { upsert: true }
    );
    res.json({ ok: true, status });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
