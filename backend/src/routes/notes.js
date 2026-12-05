const express = require('express');
const { getDb, toObjectId } = require('../config/mongo');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const userId = toObjectId(req.user.id);

    const [noteDocs, subjects, topics] = await Promise.all([
      db.collection('notes').find({ user_id: userId }).sort({ updated_at: -1 }).toArray(),
      db.collection('subjects').find({}, { projection: { name: 1 } }).toArray(),
      db.collection('topics').find({}, { projection: { name: 1 } }).toArray(),
    ]);

    const subjMap = new Map(subjects.map((s) => [s._id.toString(), s.name]));
    const topicMap = new Map(topics.map((t) => [t._id.toString(), t.name]));

    const notes = noteDocs.map((n) => ({
      id: n._id.toString(),
      title: n.title,
      content: n.content,
      note_type: n.note_type || 'general',
      subject_id: n.subject_id ? n.subject_id.toString() : null,
      topic_id: n.topic_id ? n.topic_id.toString() : null,
      question_id: n.question_id ? n.question_id.toString() : null,
      subject_name: n.subject_id ? subjMap.get(n.subject_id.toString()) || null : null,
      topic_name: n.topic_id ? topicMap.get(n.topic_id.toString()) || null : null,
      created_at: n.created_at,
      updated_at: n.updated_at,
    }));

    res.json({ notes });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const { subject_id = null, topic_id = null, question_id = null, title, content, note_type = 'general' } = req.body || {};
    if (!title || !content) return res.status(400).json({ error: 'Title and content are required.' });

    const now = new Date();
    const r = await db.collection('notes').insertOne({
      user_id: toObjectId(req.user.id),
      subject_id: toObjectId(subject_id),
      topic_id: toObjectId(topic_id),
      question_id: toObjectId(question_id),
      title: String(title).trim(),
      content: String(content),
      note_type: String(note_type),
      created_at: now,
      updated_at: now,
    });

    res.status(201).json({ id: r.insertedId.toString() });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const db = await getDb();
    const noteId = toObjectId(req.params.id);
    if (!noteId) return res.status(400).json({ error: 'Invalid note id.' });
    await db.collection('notes').deleteOne({ _id: noteId, user_id: toObjectId(req.user.id) });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
