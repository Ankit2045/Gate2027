import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Plus, BarChart2, FileText, Clock, Award, ChevronDown, ChevronUp, GitCompare } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { formatIST } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = [
  { id: 'ALL', label: 'All Tests' },
  { id: 'previous_year', label: 'Previous-Year Papers' },
  { id: 'full_mock', label: 'Full-Length Mocks' },
  { id: 'subject_wise', label: 'Subject-wise' },
  { id: 'topic_wise', label: 'Topic-wise' },
  { id: 'custom', label: 'Custom Tests' },
];

export default function TestsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [paperCodeFilter, setPaperCodeFilter] = useState('');
  const [category, setCategory] = useState('ALL');
  const [tests, setTests] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [meta, setMeta] = useState({ subjects: [], topics: [], years: [] });

  const effectivePaper = paperCodeFilter || (user?.paper_code === 'XH-C2' ? 'XH-C2' : 'CS');

  const [form, setForm] = useState({
    title: '',
    category: 'custom',
    subjectIds: [],
    topicIds: [],
    years: [],
    questionTypes: [],
    marksFilter: '',
    difficulty: 'ALL',
    questionCount: 25,
    durationMinutes: 60,
  });
  const [creating, setCreating] = useState(false);

  async function loadTests() {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ category });
      if (paperCodeFilter) qs.set('paperCode', paperCodeFilter);
      const data = await apiFetch(`/tests?${qs.toString()}`);
      setTests(data.tests || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTests();
  }, [category, paperCodeFilter]);

  useEffect(() => {
    const qs = paperCodeFilter ? `?paperCode=${encodeURIComponent(paperCodeFilter)}` : '';
    apiFetch(`/questions/meta${qs}`).then(setMeta).catch(console.error);
  }, [paperCodeFilter]);

  async function handleStart(testId, forceNew = false) {
    try {
      const res = await apiFetch(`/tests/${testId}/start`, {
        method: 'POST',
        body: JSON.stringify({ forceNew }),
      });
      navigate(`/tests/attempt/${res.attemptId}`);
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setCreating(true);
    try {
      await apiFetch('/tests/create', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          paperCode: effectivePaper,
          marksFilter: form.marksFilter ? Number(form.marksFilter) : null,
          questionCount: Number(form.questionCount),
          durationMinutes: Number(form.durationMinutes),
        }),
      });
      setShowCreate(false);
      setForm({
        title: '',
        category: 'custom',
        subjectIds: [],
        topicIds: [],
        years: [],
        questionTypes: [],
        marksFilter: '',
        difficulty: 'ALL',
        questionCount: 25,
        durationMinutes: 60,
      });
      await loadTests();
    } catch (err) {
      alert(err.message);
    } finally {
      setCreating(false);
    }
  }

  function toggleArr(key, val) {
    setForm((prev) => {
      const set = new Set(prev[key]);
      if (set.has(val)) set.delete(val);
      else set.add(val);
      return { ...prev, [key]: Array.from(set) };
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            {effectivePaper === 'CUET-ENG' ? 'Test Center (CUET PG English)' : 'Test Center (GATE Exam Environment)'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Separate from Practice • Official {effectivePaper === 'CUET-ENG' ? 'CUET (+4/-1)' : 'GATE'} marking scheme • All attempts preserved
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user?.paper_code === 'XH-C2' && (
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPaperCodeFilter('')}
                className={`px-3 py-1.5 rounded-md font-semibold ${
                  effectivePaper === 'XH-C2' ? 'bg-indigo-600 text-white' : 'text-slate-500'
                }`}
              >
                GATE XH-C2
              </button>
              <button
                type="button"
                onClick={() => setPaperCodeFilter('CUET-ENG')}
                className={`px-3 py-1.5 rounded-md font-semibold ${
                  effectivePaper === 'CUET-ENG' ? 'bg-indigo-600 text-white' : 'text-slate-500'
                }`}
              >
                CUET PG English
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white"
          >
          <Plus className="h-4 w-4" /> Create Mock / Custom Test
        </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              category === c.id
                ? 'bg-indigo-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Create Test Builder */}
      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-xl border border-indigo-500/40 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="text-sm font-bold">Configure New Test</div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div className="md:col-span-2">
              <label className="block mb-1 font-medium">Test Title</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., OS + CN Mixed Mock #1"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              />
            </div>
            <div>
              <label className="block mb-1 font-medium">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              >
                <option value="custom">Custom Test</option>
                <option value="full_mock">Full-Length GATE Mock (65 Qs / 180m)</option>
                <option value="subject_wise">Subject-wise Test</option>
                <option value="topic_wise">Topic-wise Test</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block mb-1 font-medium">Questions</label>
                <input
                  type="number"
                  min="1"
                  max="85"
                  disabled={form.category === 'full_mock'}
                  value={form.category === 'full_mock' ? 65 : form.questionCount}
                  onChange={(e) => setForm({ ...form, questionCount: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Minutes</label>
                <input
                  type="number"
                  min="5"
                  max="300"
                  value={form.category === 'full_mock' ? 180 : form.durationMinutes}
                  onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                />
              </div>
            </div>
          </div>

          {form.category !== 'full_mock' && (
            <>
              <div className="text-xs">
                <div className="font-medium mb-1.5">Subjects (leave empty for all)</div>
                <div className="flex flex-wrap gap-1.5">
                  {meta.subjects.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleArr('subjectIds', s.id)}
                      className={`px-2.5 py-1 rounded-md border ${
                        form.subjectIds.includes(s.id)
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>

              {form.subjectIds.length > 0 && (
                <div className="text-xs">
                  <div className="font-medium mb-1.5">Topics (optional)</div>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                    {meta.topics
                      .filter((t) => form.subjectIds.includes(t.subject_id))
                      .map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleArr('topicIds', t.id)}
                          className={`px-2 py-0.5 rounded border ${
                            form.topicIds.includes(t.id)
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {t.name}
                        </button>
                      ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="font-medium mb-1">Question Types</div>
                  <div className="flex gap-1.5">
                    {['MCQ', 'MSQ', 'NAT'].map((qt) => (
                      <button
                        key={qt}
                        type="button"
                        onClick={() => toggleArr('questionTypes', qt)}
                        className={`px-2.5 py-1 rounded border ${
                          form.questionTypes.includes(qt) ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {qt}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="font-medium mb-1">Marks Filter</div>
                  <select
                    value={form.marksFilter}
                    onChange={(e) => setForm({ ...form, marksFilter: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5"
                  >
                    <option value="">1 & 2 Marks</option>
                    <option value="1">1 Mark only</option>
                    <option value="2">2 Marks only</option>
                  </select>
                </div>
                <div>
                  <div className="font-medium mb-1">Difficulty</div>
                  <select
                    value={form.difficulty}
                    onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5"
                  >
                    <option value="ALL">All</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-xs font-semibold"
            >
              {creating ? 'Building Test...' : 'Create Test'}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Tests List with Grouped Attempts */}
      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading tests...</div>
      ) : (
        <div className="space-y-3">
          {tests.map((t) => {
            const isOpen = Boolean(expanded[t.id]);
            const submittedAttempts = (t.attempts || []).filter((a) => a.status === 'submitted');
            return (
              <div key={t.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{t.title}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 capitalize">
                        {t.category.replace('_', ' ')}
                      </span>
                      {t.best_score !== null && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                          <Award className="h-3 w-3" /> Best: {t.best_score} / {t.total_marks}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1"><FileText className="h-3.5 w-3.5" /> {t.question_count} Questions</span>
                      <span>Total Marks: {t.total_marks}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {t.duration_minutes} mins</span>
                      <span>Attempts: {t.attempt_count}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {t.in_progress_attempt_id ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/tests/attempt/${t.in_progress_attempt_id}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white px-3 py-1.5 text-xs font-semibold"
                      >
                        <Play className="h-3.5 w-3.5" /> Resume Test
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => handleStart(t.id, true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 text-xs font-semibold"
                    >
                      <Play className="h-3.5 w-3.5" /> {t.attempt_count > 0 ? 'Attempt Again' : 'Start Test'}
                    </button>
                    {submittedAttempts.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => navigate(`/tests/${t.id}/compare`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <GitCompare className="h-3.5 w-3.5" /> Compare ({submittedAttempts.length})
                      </button>
                    )}
                    {t.attempt_count > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpanded((e) => ({ ...e, [t.id]: !e[t.id] }))}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs"
                      >
                        History {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Grouped Attempts Drawer */}
                {isOpen && t.attempts && t.attempts.length > 0 && (
                  <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-3 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      All Attempts for {t.title}
                    </div>
                    {t.attempts.map((a) => (
                      <div
                        key={a.attempt_id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-bold">Attempt {a.attempt_number}</span>
                          {a.status === 'submitted' ? (
                            <>
                              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                                {a.marks_obtained} / {a.total_marks} marks
                              </span>
                              <span className="text-slate-500">Accuracy: {a.accuracy_pct}%</span>
                              <span className="text-slate-500">
                                +{a.correct_count} / -{a.incorrect_count} / {a.unattempted_count} skip
                              </span>
                            </>
                          ) : (
                            <span className="text-amber-500 font-medium">In Progress</span>
                          )}
                          <span className="text-slate-400">{formatIST(a.submitted_at || a.started_at)}</span>
                        </div>

                        <div>
                          {a.status === 'submitted' ? (
                            <button
                              type="button"
                              onClick={() => navigate(`/tests/report/${a.attempt_id}`)}
                              className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                            >
                              <BarChart2 className="h-3.5 w-3.5" /> View Report
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => navigate(`/tests/attempt/${a.attempt_id}`)}
                              className="text-amber-600 dark:text-amber-400 font-semibold hover:underline"
                            >
                              Resume
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
