const fs = require('fs');
const path = require('path');
require('../backend/node_modules/dotenv').config({ path: path.join(__dirname, '../backend/.env') });
const { getDb, closeDb, ensureIndexes } = require('../backend/src/config/mongo');

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 140);
}

const SUBJECT_ORDER_BY_PAPER = {
  CS: [
    'Engineering Mathematics',
    'Digital Logic',
    'Computer Organization and Architecture',
    'Programming and Data Structures',
    'Algorithms',
    'Theory of Computation',
    'Compiler Design',
    'Operating Systems',
    'Databases',
    'Computer Networks',
    'General Aptitude',
  ],
  'XH-C2': [
    'General Aptitude',
    'Reasoning and Comprehension (XH-B1)',
    'British Literature & Literary Periods',
    'Indian Writing & Postcolonial Literature',
    'American & World Literatures',
    'Literary Criticism & Theory',
    'Literary Forms, Genres & Rhetoric',
  ],
  'CUET-ENG': [
    'Part A: General Ability & Verbal Aptitude',
    'History of English & British Literature',
    'Indian Writing in English & Bhasha Classics',
    'American & World Literatures',
    'Literary Criticism, Theory & Indian Aesthetics',
    'Literary Forms, Genres, Terms & Chronology',
    'Reading Comprehension & Literary Appreciation',
  ],
};

const SOURCES = [
  { file: 'QUESTIONS.json', defaultPaperCode: 'CS' },
  { file: 'QUESTIONS_XH_C2.json', defaultPaperCode: 'XH-C2' },
  { file: 'QUESTIONS_CUET_ENG.json', defaultPaperCode: 'CUET-ENG' },
];

async function importDataset(db, questions, defaultPaperCode) {
  const subjectOrder = SUBJECT_ORDER_BY_PAPER[defaultPaperCode] || [];

  // 1. Upsert Subjects scoped by (paper_code, name)
  const subjectMap = new Map();
  const seenSubjects = Array.from(new Set([...subjectOrder, ...questions.map((q) => q.primary_subject)]));

  for (let i = 0; i < seenSubjects.length; i++) {
    const name = seenSubjects[i];
    const slug = slugify(name);
    const isGa = name === 'General Aptitude';
    const orderIdx = subjectOrder.indexOf(name);
    const res = await db.collection('subjects').findOneAndUpdate(
      { paper_code: defaultPaperCode, name },
      { $set: { paper_code: defaultPaperCode, name, slug, sort_order: orderIdx >= 0 ? orderIdx + 1 : i + 1, is_ga: isGa } },
      { upsert: true, returnDocument: 'after' }
    );
    subjectMap.set(name, res._id);
  }

  // 2. Upsert Topics, Subtopics, Concepts
  const topicMap = new Map();
  const subtopicMap = new Map();
  const conceptMap = new Map();

  for (const q of questions) {
    const paperCode = q.paper_code || defaultPaperCode;
    const subjId = subjectMap.get(q.primary_subject);
    if (!subjId) throw new Error(`Unknown subject (${paperCode}): ${q.primary_subject}`);

    const tKey = `${subjId}:${q.primary_topic}`;
    if (!topicMap.has(tKey)) {
      const res = await db.collection('topics').findOneAndUpdate(
        { subject_id: subjId, name: q.primary_topic },
        {
          $set: {
            paper_code: paperCode,
            subject_id: subjId,
            name: q.primary_topic,
            slug: slugify(q.primary_topic),
            sort_order: 0,
          },
        },
        { upsert: true, returnDocument: 'after' }
      );
      topicMap.set(tKey, res._id);
    }
    const topicId = topicMap.get(tKey);

    const stKey = `${topicId}:${q.subtopic}`;
    if (q.subtopic && !subtopicMap.has(stKey)) {
      const res = await db.collection('subtopics').findOneAndUpdate(
        { topic_id: topicId, name: q.subtopic },
        { $set: { paper_code: paperCode, topic_id: topicId, name: q.subtopic, slug: slugify(q.subtopic) } },
        { upsert: true, returnDocument: 'after' }
      );
      subtopicMap.set(stKey, res._id);
    }

    for (const tag of q.concept_tags || []) {
      if (!conceptMap.has(tag)) {
        const res = await db.collection('concepts').findOneAndUpdate(
          { name: tag },
          { $set: { name: tag, slug: slugify(tag) } },
          { upsert: true, returnDocument: 'after' }
        );
        conceptMap.set(tag, res._id);
      }
    }
  }

  // 3. Bulk Upsert Questions
  const bulkOps = [];
  for (const q of questions) {
    const paperCode = q.paper_code || defaultPaperCode;
    const subjId = subjectMap.get(q.primary_subject);
    const topicId = topicMap.get(`${subjId}:${q.primary_topic}`);
    const subtopicId = q.subtopic ? subtopicMap.get(`${topicId}:${q.subtopic}`) : null;
    const difficulty = q.marks === 2 ? (q.question_type === 'MSQ' || q.question_type === 'NAT' ? 'hard' : 'medium') : 'easy';
    const conceptDocs = (q.concept_tags || []).map((tag) => ({
      id: conceptMap.get(tag).toString(),
      name: tag,
    }));
    const conceptIds = (q.concept_tags || []).map((tag) => conceptMap.get(tag));

    const doc = {
      question_uid: q.question_id,
      year: q.year,
      paper_code: paperCode,
      session: q.session || 'Single',
      paper_key: q.paper_key,
      section: q.section,
      original_q_no: q.original_q_no,
      paper_q_order: q.paper_q_order,
      question_type: q.question_type,
      marks: q.marks,
      negative_marks: q.negative_marks,
      difficulty,
      common_data_context: q.common_data_context || null,
      question_text: q.question_text,
      options: q.options || null,
      subject_id: subjId,
      subject_name: q.primary_subject,
      topic_id: topicId,
      topic_name: q.primary_topic,
      subtopic_id: subtopicId,
      subtopic_name: q.subtopic || null,
      concept_ids: conceptIds,
      concepts: conceptDocs,
      classification_confidence: q.classification_confidence || 'HIGH',
      needs_manual_review: Boolean(q.needs_manual_review),
      has_visual_element: Boolean(q.has_visual_element),
      diagram_ref: q.diagram_ref || null,
      source_pdf: q.source_pdf,
      source_pages: (q.source_pages || []).join(','),
      correct_answer: q.correct_answer || 'NOT_AVAILABLE',
      answer_status: q.answer_status || 'NOT_AVAILABLE',
      answer_key_ref: q.answer_key_ref || 'NOT_AVAILABLE',
      is_official_answer: q.answer_status === 'VERIFIED_OFFICIAL',
      detailed_solution: q.detailed_solution || null,
      concept_explanation: q.concept_explanation || null,
      solution_status: q.solution_status || 'NOT_AVAILABLE',
      updated_at: new Date(),
    };

    bulkOps.push({
      updateOne: {
        filter: { question_uid: q.question_id },
        update: { $set: doc, $setOnInsert: { created_at: new Date() } },
        upsert: true,
      },
    });
  }

  await db.collection('questions').bulkWrite(bulkOps, { ordered: false });
}

async function importAll() {
  const db = await getDb();

  // Backfill legacy subjects/questions without paper_code so CS upserts match existing IDs
  await Promise.all([
    db.collection('subjects').updateMany({ paper_code: { $exists: false } }, { $set: { paper_code: 'CS' } }),
    db.collection('topics').updateMany({ paper_code: { $exists: false } }, { $set: { paper_code: 'CS' } }),
    db.collection('subtopics').updateMany({ paper_code: { $exists: false } }, { $set: { paper_code: 'CS' } }),
    db.collection('questions').updateMany({ paper_code: { $exists: false } }, { $set: { paper_code: 'CS' } }),
    db.collection('tests').updateMany({ paper_code: { $exists: false } }, { $set: { paper_code: 'CS' } }),
  ]);

  await ensureIndexes(db);

  for (const src of SOURCES) {
    const jsonPath = path.join(__dirname, '..', src.file);
    if (!fs.existsSync(jsonPath)) {
      console.warn(`Skipping ${src.file} (not found).`);
      continue;
    }
    const questions = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    console.log(`Loaded ${questions.length} questions from ${src.file} (${src.defaultPaperCode}).`);
    await importDataset(db, questions, src.defaultPaperCode);
  }

  // Rebuild/verify all previous-year paper tests across both CS and XH-C2
  const allQDocs = await db
    .collection('questions')
    .find({}, { projection: { _id: 1, paper_code: 1, paper_key: 1, year: 1, session: 1, paper_q_order: 1, section: 1, marks: 1 } })
    .toArray();

  const paperGroups = new Map();
  for (const qd of allQDocs) {
    if (!paperGroups.has(qd.paper_key)) {
      paperGroups.set(qd.paper_key, {
        paper_code: qd.paper_code || 'CS',
        year: qd.year,
        session: qd.session,
        paper_key: qd.paper_key,
        questions: [],
      });
    }
    paperGroups.get(qd.paper_key).questions.push({
      question_id: qd._id,
      question_order: qd.paper_q_order,
      section_name: qd.section,
      marks: qd.marks,
    });
  }

  let testsCreated = 0;
  for (const [paperKey, grp] of paperGroups.entries()) {
    grp.questions.sort((a, b) => a.question_order - b.question_order);
    const totalMarks = grp.questions.reduce((acc, x) => acc + Number(x.marks), 0);
    const sessSuffix = grp.session === 'Single' ? '' : ` (${grp.session})`;
    const title =
      grp.paper_code === 'CUET-ENG'
        ? `CUET PG English ${grp.year}${sessSuffix}`
        : `GATE ${grp.paper_code} ${grp.year}${sessSuffix}`;
    const durMins =
      grp.paper_code === 'CUET-ENG'
        ? grp.year === 2025
          ? 90
          : grp.year === 2024
          ? 105
          : 120
        : 180;

    await db.collection('tests').updateOne(
      { paper_key: paperKey },
      {
        $set: {
          title,
          paper_code: grp.paper_code,
          category: 'previous_year',
          year: grp.year,
          session: grp.session,
          paper_key: paperKey,
          duration_minutes: durMins,
          total_marks: totalMarks,
          question_count: grp.questions.length,
          questions: grp.questions.map((x) => ({
            question_id: x.question_id,
            question_order: x.question_order,
            section_name: x.section_name,
          })),
          config_json: { officialPaper: true, paperKey, paperCode: grp.paper_code },
        },
        $setOnInsert: { created_by: null, created_at: new Date() },
      },
      { upsert: true }
    );
    testsCreated++;
  }

  console.log(`Imported/verified ${allQDocs.length} total questions and ${testsCreated} previous-year tests into MongoDB.`);
  await closeDb();
}

importAll().catch(async (err) => {
  console.error('MongoDB PYQ import failed:', err);
  await closeDb();
  process.exit(1);
});
