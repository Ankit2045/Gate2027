const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

let client = null;
let dbInstance = null;

function toObjectId(val) {
  if (!val) return null;
  if (val instanceof ObjectId) return val;
  if (typeof val === 'string' && ObjectId.isValid(val)) {
    return new ObjectId(val);
  }
  return null;
}

function mapId(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: _id.toString(), ...rest };
}

async function getDb() {
  if (dbInstance) return dbInstance;
  const uri = process.env.MONGODB_URI;
  if (!uri || uri.includes('<username>')) {
    throw new Error('MONGODB_URI is not configured in backend/.env');
  }
  client = new MongoClient(uri, {
    maxPoolSize: 15,
    serverSelectionTimeoutMS: 8000,
  });
  await client.connect();
  dbInstance = client.db(process.env.DB_NAME || undefined);
  return dbInstance;
}

async function getClient() {
  if (!client) await getDb();
  return client;
}

async function closeDb() {
  if (client) {
    await client.close();
    client = null;
    dbInstance = null;
  }
}

async function ensureIndexes(db) {
  // Drop legacy single-branch global subject indexes if migrating from CS-only setup
  try {
    await db.collection('subjects').dropIndex('name_1');
  } catch {}
  try {
    await db.collection('subjects').dropIndex('slug_1');
  } catch {}

  await Promise.all([
    db.collection('users').createIndex({ username_lower: 1 }, { unique: true }),
    db.collection('profiles').createIndex({ user_id: 1 }, { unique: true }),
    db.collection('user_settings').createIndex({ user_id: 1 }, { unique: true }),
    db.collection('friendships').createIndex({ user_id: 1, friend_id: 1 }, { unique: true }),

    db.collection('subjects').createIndex({ paper_code: 1, name: 1 }, { unique: true }),
    db.collection('subjects').createIndex({ paper_code: 1, slug: 1 }, { unique: true }),
    db.collection('subjects').createIndex({ paper_code: 1, sort_order: 1 }),
    db.collection('topics').createIndex({ subject_id: 1, name: 1 }, { unique: true }),
    db.collection('topics').createIndex({ paper_code: 1 }),
    db.collection('subtopics').createIndex({ topic_id: 1, name: 1 }, { unique: true }),
    db.collection('subtopics').createIndex({ paper_code: 1 }),
    db.collection('concepts').createIndex({ name: 1 }, { unique: true }),

    db.collection('questions').createIndex({ question_uid: 1 }, { unique: true }),
    db.collection('questions').createIndex({ paper_code: 1, year: -1, paper_key: 1, paper_q_order: 1 }),
    db.collection('questions').createIndex({ paper_code: 1, subject_id: 1, topic_id: 1 }),
    db.collection('questions').createIndex({ concept_ids: 1 }),
    db.collection('questions').createIndex({ question_type: 1, marks: 1 }),
    db.collection('questions').createIndex({ question_text: 'text', subject_name: 'text', topic_name: 'text' }),

    db.collection('question_user_status').createIndex({ user_id: 1, question_id: 1 }, { unique: true }),
    db.collection('question_user_status').createIndex({ user_id: 1, status: 1 }),
    db.collection('practice_sessions').createIndex({ user_id: 1, started_at: -1 }),
    db.collection('practice_attempts').createIndex({ user_id: 1, attempted_at: -1 }),
    db.collection('practice_attempts').createIndex({ user_id: 1, question_id: 1, attempted_at: -1 }),
    db.collection('bookmarks').createIndex({ user_id: 1, question_id: 1 }, { unique: true }),

    db.collection('tests').createIndex({ paper_key: 1 }, { unique: true, sparse: true }),
    db.collection('tests').createIndex({ paper_code: 1, category: 1, year: -1 }),
    db.collection('test_attempts').createIndex({ test_id: 1, user_id: 1, attempt_number: 1 }, { unique: true }),
    db.collection('test_attempts').createIndex({ user_id: 1, test_id: 1, status: 1 }),
    db.collection('test_responses').createIndex({ attempt_id: 1, question_id: 1 }, { unique: true }),
    db.collection('test_reports').createIndex({ attempt_id: 1 }, { unique: true }),
    db.collection('test_reports').createIndex({ user_id: 1, test_id: 1, generated_at: -1 }),

    db.collection('syllabus_progress').createIndex({ user_id: 1, topic_id: 1 }, { unique: true }),
    db.collection('lecture_progress').createIndex({ user_id: 1, topic_id: 1 }, { unique: true }),
    db.collection('revisions').createIndex({ user_id: 1, question_id: 1 }, { unique: true }),
    db.collection('revisions').createIndex({ user_id: 1, is_active: 1, next_due_at: 1 }),
    db.collection('revision_history').createIndex({ user_id: 1, revised_at: -1 }),
    db.collection('study_logs').createIndex({ user_id: 1, log_date: -1 }),
    db.collection('notes').createIndex({ user_id: 1, note_type: 1 }),
  ]);
}

function inferPaperCodeFromBranch(branch = '', username = '') {
  const b = String(branch || '').toLowerCase();
  const u = String(username || '').toLowerCase();
  if (b.includes('xh-c2') || b.includes('xh2') || b.includes('english') || b.includes('humanities') || u.includes('nitika')) {
    return 'XH-C2';
  }
  return 'CS';
}

async function getUserPaperCode(db, userId) {
  const oId = toObjectId(userId);
  if (!oId) return 'CS';
  const [profile, user] = await Promise.all([
    db.collection('profiles').findOne({ user_id: oId }, { projection: { paper_code: 1, branch: 1 } }),
    db.collection('users').findOne({ _id: oId }, { projection: { username: 1 } }),
  ]);
  if (profile?.paper_code === 'CS' || profile?.paper_code === 'XH-C2') {
    return profile.paper_code;
  }
  return inferPaperCodeFromBranch(profile?.branch, user?.username);
}

module.exports = {
  ObjectId,
  toObjectId,
  mapId,
  getDb,
  getClient,
  closeDb,
  ensureIndexes,
  inferPaperCodeFromBranch,
  getUserPaperCode,
};
