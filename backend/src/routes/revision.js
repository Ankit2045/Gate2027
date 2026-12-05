const express = require('express');
const { getDb, toObjectId } = require('../config/mongo');
const { authenticateToken } = require('../middleware/auth');
const { hydrateQuestionsForUser } = require('./questions');

const router = express.Router();
router.use(authenticateToken);

// List all revision items (auto-collected + manual) across categories
router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const { category } = req.query;
    const now = new Date();

    const filter = { user_id: userId, is_active: true };
    if (category && category !== 'ALL') {
      if (category === 'due_for_revision') {
        filter.next_due_at = { $lte: now };
      } else {
        filter.category = String(category);
      }
    }

    const revDocs = await db
      .collection('revisions')
      .find(filter)
      .sort({ next_due_at: 1, updated_at: -1 })
      .toArray();

    // Put due items first while preserving next_due_at order inside each group
    revDocs.sort((a, b) => {
      const aDue = a.next_due_at && a.next_due_at <= now ? 1 : 0;
      const bDue = b.next_due_at && b.next_due_at <= now ? 1 : 0;
      if (aDue !== bDue) return bDue - aDue;
      return new Date(a.next_due_at || 0) - new Date(b.next_due_at || 0);
    });

    const qIds = revDocs.map((r) => r.question_id);
    const qDocs = qIds.length > 0
      ? await db.collection('questions').find({ _id: { $in: qIds } }).toArray()
      : [];
    const hydratedList = await hydrateQuestionsForUser(db, qDocs, userId);
    const hydratedMap = new Map(hydratedList.map((q) => [q.id, q]));

    const items = [];
    for (const r of revDocs) {
      const qHydrated = hydratedMap.get(r.question_id.toString());
      if (!qHydrated) continue;
      items.push({
        ...qHydrated,
        revision_id: r._id.toString(),
        category: r.category,
        interval_days: r.interval_days,
        revision_count: r.revision_count || 0,
        last_revised_at: r.last_revised_at || null,
        next_due_at: r.next_due_at || null,
        is_active: r.is_active ? 1 : 0,
        notes: r.notes || null,
      });
    }

    const historyDocs = await db
      .collection('revision_history')
      .find({ user_id: userId })
      .sort({ revised_at: -1 })
      .limit(40)
      .toArray();

    const histQIds = historyDocs.map((h) => h.question_id);
    const histQDocs = histQIds.length > 0
      ? await db
          .collection('questions')
          .find({ _id: { $in: histQIds } }, { projection: { question_uid: 1, subject_name: 1, topic_name: 1 } })
          .toArray()
      : [];
    const histQMap = new Map(histQDocs.map((q) => [q._id.toString(), q]));

    const history = historyDocs.map((h) => {
      const qMeta = histQMap.get(h.question_id.toString()) || {};
      return {
        id: h._id.toString(),
        revision_id: h.revision_id ? h.revision_id.toString() : null,
        question_id: h.question_id.toString(),
        confidence_rating: h.confidence_rating,
        notes: h.notes || null,
        revised_at: h.revised_at,
        question_uid: qMeta.question_uid || null,
        subject_name: qMeta.subject_name || null,
        topic_name: qMeta.topic_name || null,
      };
    });

    const catCounts = await db
      .collection('revisions')
      .aggregate([
        { $match: { user_id: userId, is_active: true } },
        {
          $group: {
            _id: '$category',
            cnt: { $sum: 1 },
            due_cnt: { $sum: { $cond: [{ $lte: ['$next_due_at', now] }, 1, 0] } },
          },
        },
        { $project: { _id: 0, category: '$_id', cnt: 1, due_cnt: 1 } },
      ])
      .toArray();

    res.json({ items, history, categoryCounts: catCounts });
  } catch (err) {
    next(err);
  }
});

// Manually add a question to revision
router.post('/add', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);
    const { questionId, category = 'important_pyqs', intervalDays = 3, notes = null } = req.body || {};
    const qId = toObjectId(questionId);
    if (!qId) return res.status(400).json({ error: 'Valid questionId is required.' });

    const interval = Math.max(1, Number(intervalDays) || 3);
    const now = new Date();
    const nextDue = new Date(now.getTime() + interval * 24 * 60 * 60 * 1000);

    const updateSet = {
      category: String(category),
      interval_days: interval,
      next_due_at: nextDue,
      is_active: true,
      updated_at: now,
    };
    if (notes !== null && notes !== undefined) {
      updateSet.notes = notes;
    }

    await db.collection('revisions').updateOne(
      { user_id: userId, question_id: qId },
      {
        $set: updateSet,
        $setOnInsert: { revision_count: 0, last_revised_at: null, created_at: now },
      },
      { upsert: true }
    );

    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Mark a question as revised and schedule next spaced-repetition date
router.post('/:revisionId/mark-revised', async (req, res, next) => {
  try {
    const db = await getDb();
    const revId = toObjectId(req.params.revisionId);
    const userId = toObjectId(req.user.id);
    if (!revId) return res.status(400).json({ error: 'Invalid revisionId.' });

    const { nextIntervalDays, confidenceRating = 4, notes = null } = req.body || {};
    const rev = await db.collection('revisions').findOne({ _id: revId, user_id: userId });
    if (!rev) return res.status(404).json({ error: 'Revision entry not found.' });

    const interval = nextIntervalDays ? Math.max(1, Number(nextIntervalDays)) : Number(rev.interval_days || 3);
    const now = new Date();
    const nextDue = new Date(now.getTime() + interval * 24 * 60 * 60 * 1000);

    const updateDoc = {
      $inc: { revision_count: 1 },
      $set: {
        last_revised_at: now,
        interval_days: interval,
        next_due_at: nextDue,
        updated_at: now,
      },
    };
    if (notes !== null && notes !== undefined) {
      updateDoc.$set.notes = notes;
    }

    await db.collection('revisions').updateOne({ _id: revId, user_id: userId }, updateDoc);
    await db.collection('revision_history').insertOne({
      revision_id: revId,
      user_id: userId,
      question_id: rev.question_id,
      confidence_rating: Number(confidenceRating) || 4,
      notes: notes !== undefined ? notes : null,
      revised_at: now,
    });

    res.json({ ok: true, nextIntervalDays: interval });
  } catch (err) {
    next(err);
  }
});

// Update revision category or interval
router.patch('/:revisionId', async (req, res, next) => {
  try {
    const db = await getDb();
    const revId = toObjectId(req.params.revisionId);
    const userId = toObjectId(req.user.id);
    if (!revId) return res.status(400).json({ error: 'Invalid revisionId.' });

    const { category, intervalDays, isActive, notes } = req.body || {};
    const setFields = { updated_at: new Date() };
    if (category) setFields.category = String(category);
    if (intervalDays !== undefined) setFields.interval_days = Math.max(1, Number(intervalDays) || 1);
    if (isActive !== undefined) setFields.is_active = Boolean(isActive);
    if (notes !== undefined) setFields.notes = notes;

    await db.collection('revisions').updateOne({ _id: revId, user_id: userId }, { $set: setFields });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
