const express = require('express');
const { getDb, toObjectId, getUserPaperCode } = require('../config/mongo');
const { authenticateToken } = require('../middleware/auth');
const { evaluateResponse } = require('../utils/evaluator');
const { hydrateQuestionsForUser } = require('./questions');

const router = express.Router();
router.use(authenticateToken);

router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const userPaperCode = await getUserPaperCode(db, userId);
    const requestedPaperCode = req.query.paperCode ? String(req.query.paperCode) : userPaperCode;
    const paperCode =
      requestedPaperCode === 'CUET-ENG' && userPaperCode === 'XH-C2' ? 'CUET-ENG' : userPaperCode;
    const { category } = req.query;
    const filter = { paper_code: paperCode };
    if (category && category !== 'ALL') filter.category = String(category);

    const tests = await db
      .collection('tests')
      .find(filter, { projection: { questions: 0 } })
      .sort({ year: -1, created_at: -1 })
      .toArray();

    const [attempts, reports] = await Promise.all([
      db.collection('test_attempts').find({ user_id: userId }).sort({ attempt_number: 1 }).toArray(),
      db.collection('test_reports').find({ user_id: userId }).toArray(),
    ]);

    const repByAttempt = new Map(reports.map((r) => [r.attempt_id.toString(), r]));
    const attemptsByTest = new Map();

    for (const a of attempts) {
      const tid = a.test_id.toString();
      const rep = repByAttempt.get(a._id.toString());
      const item = {
        attempt_id: a._id.toString(),
        test_id: tid,
        attempt_number: a.attempt_number,
        status: a.status,
        started_at: a.started_at,
        submitted_at: a.submitted_at,
        elapsed_seconds: a.elapsed_seconds,
        remaining_seconds: a.remaining_seconds,
        report_id: rep ? rep._id.toString() : null,
        marks_obtained: rep ? rep.marks_obtained : null,
        total_marks: rep ? rep.total_marks : null,
        accuracy_pct: rep ? rep.accuracy_pct : null,
        correct_count: rep ? rep.correct_count : null,
        incorrect_count: rep ? rep.incorrect_count : null,
        unattempted_count: rep ? rep.unattempted_count : null,
      };
      if (!attemptsByTest.has(tid)) attemptsByTest.set(tid, []);
      attemptsByTest.get(tid).push(item);
    }

    const enriched = tests.map((t) => {
      const idStr = t._id.toString();
      const list = attemptsByTest.get(idStr) || [];
      const submitted = list.filter((x) => x.status === 'submitted' && x.marks_obtained !== null);
      const bestScore = submitted.length > 0 ? Math.max(...submitted.map((x) => Number(x.marks_obtained))) : null;
      const inProg = list.find((x) => x.status === 'in_progress') || null;
      return {
        id: idStr,
        title: t.title,
        category: t.category,
        year: t.year,
        session: t.session,
        paper_key: t.paper_key,
        duration_minutes: t.duration_minutes,
        total_marks: t.total_marks,
        question_count: t.question_count,
        created_at: t.created_at,
        attempts: list,
        attempt_count: list.length,
        best_score: bestScore,
        in_progress_attempt_id: inProg ? inProg.attempt_id : null,
      };
    });

    res.json({ tests: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/create', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const {
      title,
      category = 'custom',
      subjectIds = [],
      topicIds = [],
      years = [],
      questionTypes = [],
      marksFilter = null,
      difficulty = null,
      questionCount = 25,
      durationMinutes = 60,
      paperCode: reqPaperCode = null,
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Test title is required.' });
    }

    const limitCount = Math.min(100, Math.max(1, Number(questionCount) || 25));
    const userPaperCode = await getUserPaperCode(db, userId);
    const paperCode =
      reqPaperCode === 'CUET-ENG' && userPaperCode === 'XH-C2' ? 'CUET-ENG' : userPaperCode;
    let selected = [];

    if (category === 'full_mock') {
      if (paperCode === 'CUET-ENG') {
        selected = await db
          .collection('questions')
          .aggregate([{ $match: { paper_code: 'CUET-ENG' } }, { $sample: { size: 75 } }])
          .toArray();
      } else if (paperCode === 'XH-C2') {
        const [ga1, ga2, b1, b2, c1, c2] = await Promise.all([
          db.collection('questions').aggregate([{ $match: { paper_code: 'XH-C2', section: 'GA', marks: 1 } }, { $sample: { size: 5 } }]).toArray(),
          db.collection('questions').aggregate([{ $match: { paper_code: 'XH-C2', section: 'GA', marks: 2 } }, { $sample: { size: 5 } }]).toArray(),
          db.collection('questions').aggregate([{ $match: { paper_code: 'XH-C2', section: 'XH-B1', marks: 1 } }, { $sample: { size: 7 } }]).toArray(),
          db.collection('questions').aggregate([{ $match: { paper_code: 'XH-C2', section: 'XH-B1', marks: 2 } }, { $sample: { size: 9 } }]).toArray(),
          db.collection('questions').aggregate([{ $match: { paper_code: 'XH-C2', section: 'XH-C2', marks: 1 } }, { $sample: { size: 18 } }]).toArray(),
          db.collection('questions').aggregate([{ $match: { paper_code: 'XH-C2', section: 'XH-C2', marks: 2 } }, { $sample: { size: 21 } }]).toArray(),
        ]);
        selected = [...ga1, ...ga2, ...b1, ...b2, ...c1, ...c2];
      } else {
        const [ga1, ga2, cs1, cs2] = await Promise.all([
          db.collection('questions').aggregate([{ $match: { paper_code: 'CS', section: 'GA', marks: 1, answer_status: 'VERIFIED_OFFICIAL' } }, { $sample: { size: 5 } }]).toArray(),
          db.collection('questions').aggregate([{ $match: { paper_code: 'CS', section: 'GA', marks: 2, answer_status: 'VERIFIED_OFFICIAL' } }, { $sample: { size: 5 } }]).toArray(),
          db.collection('questions').aggregate([{ $match: { paper_code: 'CS', section: 'CS', marks: 1, answer_status: 'VERIFIED_OFFICIAL' } }, { $sample: { size: 25 } }]).toArray(),
          db.collection('questions').aggregate([{ $match: { paper_code: 'CS', section: 'CS', marks: 2, answer_status: 'VERIFIED_OFFICIAL' } }, { $sample: { size: 30 } }]).toArray(),
        ]);
        selected = [...ga1, ...ga2, ...cs1, ...cs2];
      }
    } else {
      const match = { paper_code: paperCode };
      if (Array.isArray(subjectIds) && subjectIds.length > 0) {
        match.subject_id = { $in: subjectIds.map(toObjectId).filter(Boolean) };
      }
      if (Array.isArray(topicIds) && topicIds.length > 0) {
        match.topic_id = { $in: topicIds.map(toObjectId).filter(Boolean) };
      }
      if (Array.isArray(years) && years.length > 0) {
        match.year = { $in: years.map(Number) };
      }
      if (Array.isArray(questionTypes) && questionTypes.length > 0) {
        match.question_type = { $in: questionTypes.map(String) };
      }
      if (marksFilter === 1 || marksFilter === 2) match.marks = Number(marksFilter);
      if (difficulty && difficulty !== 'ALL') match.difficulty = String(difficulty);

      selected = await db
        .collection('questions')
        .aggregate([{ $match: match }, { $sample: { size: limitCount } }])
        .toArray();
    }

    if (selected.length === 0) {
      return res.status(400).json({ error: 'No matching questions found for this test configuration.' });
    }

    const totalMarks = selected.reduce((acc, q) => acc + Number(q.marks), 0);
    const dur = Math.max(5, Number(durationMinutes) || (category === 'full_mock' ? 180 : 60));

    const tRes = await db.collection('tests').insertOne({
      created_by: userId,
      title: String(title).trim(),
      paper_code: paperCode,
      category,
      year: null,
      session: null,
      duration_minutes: dur,
      total_marks: totalMarks,
      question_count: selected.length,
      questions: selected.map((q, idx) => ({
        question_id: q._id,
        question_order: idx + 1,
        section_name: q.section,
      })),
      config_json: { subjectIds, topicIds, years, questionTypes, marksFilter, difficulty },
      created_at: new Date(),
    });

    const created = await db.collection('tests').findOne({ _id: tRes.insertedId }, { projection: { questions: 0 } });
    res.status(201).json({ test: { id: created._id.toString(), ...created } });
  } catch (err) {
    next(err);
  }
});

router.get('/:testId', async (req, res, next) => {
  try {
    const db = await getDb();
    const testId = toObjectId(req.params.testId);
    const userId = toObjectId(req.user.id);
    if (!testId) return res.status(400).json({ error: 'Invalid testId.' });

    const test = await db.collection('tests').findOne({ _id: testId }, { projection: { questions: 0 } });
    if (!test) return res.status(404).json({ error: 'Test not found.' });

    const attempts = await db.collection('test_attempts').find({ test_id: testId, user_id: userId }).sort({ attempt_number: 1 }).toArray();
    const reports = await db.collection('test_reports').find({ test_id: testId, user_id: userId }).toArray();
    const repMap = new Map(reports.map((r) => [r.attempt_id.toString(), r]));

    res.json({
      test: { id: test._id.toString(), ...test },
      attempts: attempts.map((a) => {
        const rep = repMap.get(a._id.toString());
        return {
          id: a._id.toString(),
          attempt_number: a.attempt_number,
          status: a.status,
          started_at: a.started_at,
          submitted_at: a.submitted_at,
          report_id: rep?._id.toString() || null,
          ...(rep || {}),
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:testId/start', async (req, res, next) => {
  try {
    const db = await getDb();
    const testId = toObjectId(req.params.testId);
    const userId = toObjectId(req.user.id);
    const { forceNew = false } = req.body || {};

    if (!testId) return res.status(400).json({ error: 'Invalid testId.' });
    const test = await db.collection('tests').findOne({ _id: testId });
    if (!test) return res.status(404).json({ error: 'Test not found.' });

    if (!forceNew) {
      const inProg = await db
        .collection('test_attempts')
        .findOne({ test_id: testId, user_id: userId, status: 'in_progress' }, { sort: { _id: -1 } });
      if (inProg) {
        return res.json({ attemptId: inProg._id.toString(), resumed: true });
      }
    }

    const latest = await db
      .collection('test_attempts')
      .find({ test_id: testId, user_id: userId })
      .sort({ attempt_number: -1 })
      .limit(1)
      .toArray();
    const nextNum = (latest[0]?.attempt_number || 0) + 1;
    const remainingSec = Number(test.duration_minutes) * 60;
    const now = new Date();

    const attRes = await db.collection('test_attempts').insertOne({
      test_id: testId,
      user_id: userId,
      attempt_number: nextNum,
      status: 'in_progress',
      started_at: now,
      submitted_at: null,
      elapsed_seconds: 0,
      remaining_seconds: remainingSec,
      current_question_order: 1,
      last_saved_at: now,
    });
    const attemptId = attRes.insertedId;

    const sortedItems = [...(test.questions || [])].sort((a, b) => a.question_order - b.question_order);
    if (sortedItems.length > 0) {
      await db.collection('test_responses').insertMany(
        sortedItems.map((item) => ({
          attempt_id: attemptId,
          question_id: item.question_id,
          selected_answer: null,
          palette_state: 'not_visited',
          time_spent_seconds: 0,
          is_correct: null,
          marks_obtained: null,
          updated_at: now,
        }))
      );
    }

    res.status(201).json({ attemptId: attemptId.toString(), attemptNumber: nextNum, resumed: false });
  } catch (err) {
    next(err);
  }
});

router.get('/attempts/:attemptId/session', async (req, res, next) => {
  try {
    const db = await getDb();
    const attemptId = toObjectId(req.params.attemptId);
    const userId = toObjectId(req.user.id);
    if (!attemptId) return res.status(400).json({ error: 'Invalid attemptId.' });

    const attempt = await db.collection('test_attempts').findOne({ _id: attemptId, user_id: userId });
    if (!attempt) return res.status(404).json({ error: 'Test attempt not found.' });

    const test = await db.collection('tests').findOne({ _id: attempt.test_id });
    if (!test) return res.status(404).json({ error: 'Test not found.' });

    const sortedItems = [...(test.questions || [])].sort((a, b) => a.question_order - b.question_order);
    const qIds = sortedItems.map((x) => x.question_id);

    const [qDocs, respRows] = await Promise.all([
      db.collection('questions').find({ _id: { $in: qIds } }).toArray(),
      db.collection('test_responses').find({ attempt_id: attemptId }).toArray(),
    ]);

    const qById = new Map(qDocs.map((q) => [q._id.toString(), q]));
    const orderedDocs = sortedItems
      .map((item) => {
        const q = qById.get(item.question_id.toString());
        return q ? { ...q, question_order: item.question_order, section_name: item.section_name } : null;
      })
      .filter(Boolean);

    const hydrated = (await hydrateQuestionsForUser(db, orderedDocs, userId)).map((q, idx) => {
      // Never leak official answers during live exam
      const { correct_answer, answer_key_ref, detailed_solution, ...safeQ } = q;
      return {
        ...safeQ,
        question_order: orderedDocs[idx].question_order,
        section_name: orderedDocs[idx].section_name,
      };
    });

    res.json({
      attempt: {
        id: attempt._id.toString(),
        test_id: attempt.test_id.toString(),
        attempt_number: attempt.attempt_number,
        status: attempt.status,
        started_at: attempt.started_at,
        elapsed_seconds: attempt.elapsed_seconds,
        remaining_seconds: attempt.remaining_seconds,
        current_question_order: attempt.current_question_order,
        title: test.title,
        category: test.category,
        year: test.year,
        session: test.session,
        duration_minutes: test.duration_minutes,
        total_marks: test.total_marks,
        question_count: test.question_count,
      },
      questions: hydrated,
      responses: respRows.map((r) => ({
        question_id: r.question_id.toString(),
        selected_answer: r.selected_answer,
        palette_state: r.palette_state,
        time_spent_seconds: r.time_spent_seconds,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.put('/attempts/:attemptId/response', async (req, res, next) => {
  try {
    const db = await getDb();
    const attemptId = toObjectId(req.params.attemptId);
    const userId = toObjectId(req.user.id);
    if (!attemptId) return res.status(400).json({ error: 'Invalid attemptId.' });

    const attempt = await db.collection('test_attempts').findOne({ _id: attemptId, user_id: userId });
    if (!attempt) return res.status(404).json({ error: 'Attempt not found.' });
    if (attempt.status !== 'in_progress') return res.status(400).json({ error: 'Attempt already submitted.' });

    const {
      questionId,
      selectedAnswer = null,
      paletteState = 'not_answered',
      timeSpentDelta = 0,
      remainingSeconds,
      elapsedSeconds,
      currentQuestionOrder,
    } = req.body || {};

    const now = new Date();
    const qId = toObjectId(questionId);
    if (qId) {
      await db.collection('test_responses').updateOne(
        { attempt_id: attemptId, question_id: qId },
        {
          $set: {
            selected_answer:
              selectedAnswer !== null && selectedAnswer !== undefined && String(selectedAnswer).trim() !== ''
                ? String(selectedAnswer).trim()
                : null,
            palette_state: paletteState,
            updated_at: now,
          },
          $inc: { time_spent_seconds: Math.max(0, Number(timeSpentDelta) || 0) },
        }
      );
    }

    const attUpdates = { last_saved_at: now };
    if (remainingSeconds !== undefined) attUpdates.remaining_seconds = Math.max(0, Number(remainingSeconds));
    if (elapsedSeconds !== undefined) attUpdates.elapsed_seconds = Math.max(0, Number(elapsedSeconds));
    if (currentQuestionOrder !== undefined) attUpdates.current_question_order = Number(currentQuestionOrder);

    await db.collection('test_attempts').updateOne({ _id: attemptId }, { $set: attUpdates });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/attempts/:attemptId/submit', async (req, res, next) => {
  try {
    const db = await getDb();
    const attemptId = toObjectId(req.params.attemptId);
    const userId = toObjectId(req.user.id);
    const { elapsedSeconds, remainingSeconds } = req.body || {};
    if (!attemptId) return res.status(400).json({ error: 'Invalid attemptId.' });

    const attempt = await db.collection('test_attempts').findOne({ _id: attemptId, user_id: userId });
    if (!attempt) return res.status(404).json({ error: 'Attempt not found.' });

    if (attempt.status === 'submitted') {
      const existingRep = await db.collection('test_reports').findOne({ attempt_id: attemptId });
      return res.json({ reportId: existingRep?._id.toString(), alreadySubmitted: true });
    }

    const test = await db.collection('tests').findOne({ _id: attempt.test_id });
    const sortedItems = [...(test.questions || [])].sort((a, b) => a.question_order - b.question_order);
    const qIds = sortedItems.map((x) => x.question_id);

    const [qDocs, respRows] = await Promise.all([
      db.collection('questions').find({ _id: { $in: qIds } }).toArray(),
      db.collection('test_responses').find({ attempt_id: attemptId }).toArray(),
    ]);

    const qById = new Map(qDocs.map((q) => [q._id.toString(), q]));
    const respByQ = new Map(respRows.map((r) => [r.question_id.toString(), r]));

    let totalMarks = 0;
    let marksObtained = 0;
    let negativeDeducted = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let markedReviewCount = 0;

    const subjectStats = new Map();
    const topicStats = new Map();
    const now = new Date();

    for (const item of sortedItems) {
      const q = qById.get(item.question_id.toString());
      if (!q) continue;
      const resp = respByQ.get(q._id.toString());

      totalMarks += Number(q.marks);
      if (resp?.palette_state === 'marked_review' || resp?.palette_state === 'answered_marked_review') {
        markedReviewCount++;
      }

      if (!subjectStats.has(q.subject_name)) {
        subjectStats.set(q.subject_name, {
          subject: q.subject_name,
          total_marks: 0,
          marks_obtained: 0,
          correct: 0,
          incorrect: 0,
          unattempted: 0,
          total_questions: 0,
          time_seconds: 0,
        });
      }
      if (!topicStats.has(q.topic_name)) {
        topicStats.set(q.topic_name, {
          topic: q.topic_name,
          subject: q.subject_name,
          correct: 0,
          incorrect: 0,
          unattempted: 0,
          marks_obtained: 0,
          total_marks: 0,
        });
      }

      const ss = subjectStats.get(q.subject_name);
      const ts = topicStats.get(q.topic_name);
      ss.total_marks += Number(q.marks);
      ss.total_questions += 1;
      ss.time_seconds += Number(resp?.time_spent_seconds || 0);
      ts.total_marks += Number(q.marks);

      const sel = resp?.selected_answer;
      const hasAnswer = sel !== null && sel !== undefined && String(sel).trim() !== '';

      if (!hasAnswer) {
        unattemptedCount++;
        ss.unattempted++;
        ts.unattempted++;
        await db.collection('test_responses').updateOne(
          { attempt_id: attemptId, question_id: q._id },
          { $set: { is_correct: null, marks_obtained: 0 } }
        );
        continue;
      }

      const ev = evaluateResponse({
        questionType: q.question_type,
        marks: q.marks,
        negativeMarks: q.negative_marks,
        correctAnswer: q.correct_answer,
        answerStatus: q.answer_status,
        selectedAnswer: sel,
      });

      if (!ev.evaluable) {
        await db.collection('test_responses').updateOne(
          { attempt_id: attemptId, question_id: q._id },
          { $set: { is_correct: null, marks_obtained: 0 } }
        );
      } else if (ev.isCorrect) {
        correctCount++;
        marksObtained += ev.marksAwarded;
        ss.correct++;
        ss.marks_obtained += ev.marksAwarded;
        ts.correct++;
        ts.marks_obtained += ev.marksAwarded;
        await db.collection('test_responses').updateOne(
          { attempt_id: attemptId, question_id: q._id },
          { $set: { is_correct: 1, marks_obtained: ev.marksAwarded } }
        );
      } else {
        incorrectCount++;
        marksObtained += ev.marksAwarded;
        negativeDeducted += ev.negativeDeducted;
        ss.incorrect++;
        ss.marks_obtained += ev.marksAwarded;
        ts.incorrect++;
        ts.marks_obtained += ev.marksAwarded;
        await db.collection('test_responses').updateOne(
          { attempt_id: attemptId, question_id: q._id },
          { $set: { is_correct: 0, marks_obtained: ev.marksAwarded } }
        );

        const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        const existingRev = await db.collection('revisions').findOne({ user_id: userId, question_id: q._id });
        const cat = existingRev?.category === 'previously_incorrect' ? 'repeated_mistakes' : (existingRev?.category || 'previously_incorrect');
        await db.collection('revisions').updateOne(
          { user_id: userId, question_id: q._id },
          {
            $set: { category: cat, is_active: true, updated_at: now },
            $setOnInsert: { interval_days: 1, revision_count: 0, last_revised_at: null, next_due_at: tomorrow, notes: null, created_at: now },
          },
          { upsert: true }
        );
      }
    }

    const attemptedEval = correctCount + incorrectCount;
    const accuracyPct = attemptedEval > 0 ? Number(((correctCount / attemptedEval) * 100).toFixed(2)) : 0;
    const finalElapsed = elapsedSeconds !== undefined ? Number(elapsedSeconds) : attempt.elapsed_seconds;

    await db.collection('test_attempts').updateOne(
      { _id: attemptId },
      {
        $set: {
          status: 'submitted',
          submitted_at: now,
          elapsed_seconds: finalElapsed,
          ...(remainingSeconds !== undefined ? { remaining_seconds: Number(remainingSeconds) } : {}),
        },
      }
    );

    const subjectArr = Array.from(subjectStats.values()).map((s) => ({
      ...s,
      marks_obtained: Number(s.marks_obtained.toFixed(2)),
      accuracy_pct: s.correct + s.incorrect > 0 ? Number(((s.correct / (s.correct + s.incorrect)) * 100).toFixed(2)) : 0,
    }));
    const topicArr = Array.from(topicStats.values()).map((t) => ({
      ...t,
      marks_obtained: Number(t.marks_obtained.toFixed(2)),
      accuracy_pct: t.correct + t.incorrect > 0 ? Number(((t.correct / (t.correct + t.incorrect)) * 100).toFixed(2)) : 0,
    }));

    const repRes = await db.collection('test_reports').insertOne({
      attempt_id: attemptId,
      test_id: attempt.test_id,
      user_id: userId,
      total_marks: totalMarks,
      marks_obtained: Number(marksObtained.toFixed(2)),
      negative_marks_deducted: Number(negativeDeducted.toFixed(2)),
      correct_count: correctCount,
      incorrect_count: incorrectCount,
      unattempted_count: unattemptedCount,
      marked_review_count: markedReviewCount,
      accuracy_pct: accuracyPct,
      time_taken_seconds: finalElapsed,
      subject_breakdown_json: subjectArr,
      topic_breakdown_json: topicArr,
      generated_at: now,
    });

    res.json({ reportId: repRes.insertedId.toString(), attemptId: attemptId.toString() });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/:attemptId', async (req, res, next) => {
  try {
    const db = await getDb();
    const attemptId = toObjectId(req.params.attemptId);
    const userId = toObjectId(req.user.id);
    if (!attemptId) return res.status(400).json({ error: 'Invalid attemptId.' });

    const report = await db.collection('test_reports').findOne({ attempt_id: attemptId, user_id: userId });
    if (!report) return res.status(404).json({ error: 'Test report not found.' });

    const [attempt, test] = await Promise.all([
      db.collection('test_attempts').findOne({ _id: attemptId }),
      db.collection('tests').findOne({ _id: report.test_id }),
    ]);

    const sortedItems = [...(test.questions || [])].sort((a, b) => a.question_order - b.question_order);
    const qIds = sortedItems.map((x) => x.question_id);

    const [qDocs, respRows] = await Promise.all([
      db.collection('questions').find({ _id: { $in: qIds } }).toArray(),
      db.collection('test_responses').find({ attempt_id: attemptId }).toArray(),
    ]);

    const qById = new Map(qDocs.map((q) => [q._id.toString(), q]));
    const respByQ = new Map(respRows.map((r) => [r.question_id.toString(), r]));
    const orderedDocs = sortedItems.map((item) => qById.get(item.question_id.toString())).filter(Boolean);
    const hydrated = await hydrateQuestionsForUser(db, orderedDocs, userId);

    const questions = hydrated.map((q, idx) => {
      const r = respByQ.get(q.id);
      return {
        ...q,
        question_order: sortedItems[idx].question_order,
        selected_answer: r?.selected_answer || null,
        palette_state: r?.palette_state || 'not_visited',
        time_spent_seconds: r?.time_spent_seconds || 0,
        is_correct: r?.is_correct ?? null,
        marks_obtained: r?.marks_obtained ?? 0,
      };
    });

    res.json({
      report: {
        id: report._id.toString(),
        ...report,
        attempt_number: attempt?.attempt_number,
        started_at: attempt?.started_at,
        submitted_at: attempt?.submitted_at,
        title: test?.title,
        category: test?.category,
        year: test?.year,
        session: test?.session,
        duration_minutes: test?.duration_minutes,
      },
      questions,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:testId/compare', async (req, res, next) => {
  try {
    const db = await getDb();
    const testId = toObjectId(req.params.testId);
    const userId = toObjectId(req.user.id);
    if (!testId) return res.status(400).json({ error: 'Invalid testId.' });

    const attempts = await db.collection('test_attempts').find({ test_id: testId, user_id: userId, status: 'submitted' }).sort({ attempt_number: 1 }).toArray();
    const reports = await db.collection('test_reports').find({ test_id: testId, user_id: userId }).toArray();
    const repByAttempt = new Map(reports.map((r) => [r.attempt_id.toString(), r]));

    const orderedReports = attempts
      .map((a) => {
        const rep = repByAttempt.get(a._id.toString());
        return rep ? { ...rep, id: rep._id.toString(), attempt_id: a._id.toString(), attempt_number: a.attempt_number, started_at: a.started_at, submitted_at: a.submitted_at } : null;
      })
      .filter(Boolean);

    if (orderedReports.length === 0) {
      return res.json({ attempts: [], comparison: null });
    }

    const attemptIds = orderedReports.map((r) => toObjectId(r.attempt_id));
    const respRows = await db.collection('test_responses').find({ attempt_id: { $in: attemptIds } }).toArray();
    const qIds = Array.from(new Set(respRows.map((r) => r.question_id.toString()))).map(toObjectId);
    const qDocs = await db.collection('questions').find({ _id: { $in: qIds } }).toArray();
    const qMap = new Map(qDocs.map((q) => [q._id.toString(), q]));

    const byQuestion = new Map();
    for (const r of respRows) {
      const qidStr = r.question_id.toString();
      const q = qMap.get(qidStr);
      if (!q) continue;
      if (!byQuestion.has(qidStr)) {
        byQuestion.set(qidStr, {
          question_id: qidStr,
          question_uid: q.question_uid,
          original_q_no: q.original_q_no,
          section: q.section,
          subject_name: q.subject_name,
          topic_name: q.topic_name,
          snippet: (q.question_text || '').slice(0, 140),
          outcomes: {},
        });
      }
      byQuestion.get(qidStr).outcomes[r.attempt_id.toString()] = r.is_correct;
    }

    const first = orderedReports[0];
    const latest = orderedReports[orderedReports.length - 1];
    const improvedQuestions = [];
    const repeatedlyIncorrect = [];

    for (const item of byQuestion.values()) {
      const fOut = item.outcomes[first.attempt_id];
      const lOut = item.outcomes[latest.attempt_id];
      if (fOut === 0 && lOut === 1) improvedQuestions.push(item);
      const wrongCount = Object.values(item.outcomes).filter((v) => v === 0).length;
      if (wrongCount >= 2 || (orderedReports.length === 1 && wrongCount === 1)) {
        repeatedlyIncorrect.push({ ...item, wrong_count: wrongCount });
      }
    }

    const firstSubj = new Map((first.subject_breakdown_json || []).map((x) => [x.subject, x]));
    const latestSubj = latest.subject_breakdown_json || [];
    const subjectsImproved = [];
    const subjectsWeakened = [];

    if (orderedReports.length >= 2) {
      for (const ls of latestSubj) {
        const fs = firstSubj.get(ls.subject);
        if (!fs) continue;
        const delta = Number((ls.marks_obtained - fs.marks_obtained).toFixed(2));
        if (delta > 0) subjectsImproved.push({ subject: ls.subject, delta, from: fs.marks_obtained, to: ls.marks_obtained });
        else if (delta < 0) subjectsWeakened.push({ subject: ls.subject, delta, from: fs.marks_obtained, to: ls.marks_obtained });
      }
    }

    res.json({
      attempts: orderedReports,
      comparison: {
        scoreImprovement: orderedReports.length >= 2 ? Number((latest.marks_obtained - first.marks_obtained).toFixed(2)) : 0,
        accuracyImprovement: orderedReports.length >= 2 ? Number((latest.accuracy_pct - first.accuracy_pct).toFixed(2)) : 0,
        timeImprovementSeconds: orderedReports.length >= 2 ? first.time_taken_seconds - latest.time_taken_seconds : 0,
        subjectsImproved,
        subjectsWeakened,
        improvedQuestions,
        repeatedlyIncorrect,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
