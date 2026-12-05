const path = require('path');
require('../backend/node_modules/dotenv').config({ path: path.join(__dirname, '../backend/.env') });
const { getDb, closeDb, ensureIndexes, inferPaperCodeFromBranch } = require('../backend/src/config/mongo');

async function migrate() {
  const db = await getDb();

  // Backfill paper_code on existing CS records before creating compound indexes
  await Promise.all([
    db.collection('subjects').updateMany({ paper_code: { $exists: false } }, { $set: { paper_code: 'CS' } }),
    db.collection('topics').updateMany({ paper_code: { $exists: false } }, { $set: { paper_code: 'CS' } }),
    db.collection('subtopics').updateMany({ paper_code: { $exists: false } }, { $set: { paper_code: 'CS' } }),
    db.collection('questions').updateMany({ paper_code: { $exists: false } }, { $set: { paper_code: 'CS' } }),
    db.collection('tests').updateMany({ paper_code: { $exists: false } }, { $set: { paper_code: 'CS' } }),
  ]);

  const profiles = await db.collection('profiles').find({ paper_code: { $exists: false } }).toArray();
  for (const p of profiles) {
    const user = await db.collection('users').findOne({ _id: p.user_id });
    const code = inferPaperCodeFromBranch(p.branch, user?.username);
    await db.collection('profiles').updateOne({ _id: p._id }, { $set: { paper_code: code } });
  }

  await ensureIndexes(db);
  console.log(`MongoDB multi-paper indexes & paper_code backfill verified on '${db.databaseName}'.`);
  await closeDb();
}

migrate().catch(async (err) => {
  console.error('MongoDB migration failed:', err.message);
  await closeDb();
  process.exit(1);
});
