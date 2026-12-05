import React, { useEffect, useState } from 'react';
import { Search, Bookmark, Eye, EyeOff, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { DiagramViewer, StatusBadge } from '../components/QuestionParts';

export default function ExplorerPage() {
  const [meta, setMeta] = useState({ subjects: [], topics: [], years: [] });
  const [search, setSearch] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [year, setYear] = useState('');
  const [questionType, setQuestionType] = useState('ALL');
  const [answerStatus, setAnswerStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [questions, setQuestions] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [revealed, setRevealed] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch('/questions/meta').then(setMeta).catch(console.error);
  }, []);

  async function fetchExplorer(targetPage = 1) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(targetPage), limit: '15' });
      if (search.trim()) qs.set('search', search.trim());
      if (subjectId) qs.set('subjectId', subjectId);
      if (topicId) qs.set('topicId', topicId);
      if (year) qs.set('year', year);
      if (questionType !== 'ALL') qs.set('questionType', questionType);
      if (answerStatus !== 'ALL') qs.set('answerStatus', answerStatus);

      const data = await apiFetch(`/questions?${qs.toString()}`);
      setQuestions(data.questions || []);
      setPagination(data.pagination || { total: 0, totalPages: 1 });
      setPage(targetPage);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchExplorer(1);
  }, [subjectId, topicId, year, questionType, answerStatus]);

  async function toggleBookmark(qId) {
    const res = await apiFetch('/practice/bookmarks/toggle', {
      method: 'POST',
      body: JSON.stringify({ questionId: qId }),
    });
    setQuestions((prev) => prev.map((q) => (q.id === qId ? { ...q, is_bookmarked: res.bookmarked } : q)));
  }

  async function addToRevision(qId) {
    await apiFetch('/revision/add', {
      method: 'POST',
      body: JSON.stringify({ questionId: qId, category: 'important_pyqs', intervalDays: 3 }),
    });
    alert('Added to Revision queue (3-day interval).');
  }

  const filteredTopics = subjectId
    ? meta.topics.filter((t) => String(t.subject_id) === String(subjectId))
    : meta.topics;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">PYQ Explorer</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Browse and search all {pagination.total} extracted GATE CS PYQs (2007–2026) without starting a practice session
        </p>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchExplorer(1);
        }}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs"
      >
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-2.5 top-2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search text, topic, or question ID..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-2"
          />
        </div>
        <select
          value={subjectId}
          onChange={(e) => {
            setSubjectId(e.target.value);
            setTopicId('');
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
        >
          <option value="">All Subjects</option>
          {meta.subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select
          value={topicId}
          onChange={(e) => setTopicId(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
        >
          <option value="">All Topics</option>
          {filteredTopics.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
        >
          <option value="">All Years</option>
          {meta.years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={questionType}
            onChange={(e) => setQuestionType(e.target.value)}
            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2"
          >
            <option value="ALL">All Types</option>
            <option value="MCQ">MCQ</option>
            <option value="MSQ">MSQ</option>
            <option value="NAT">NAT</option>
          </select>
          <button type="submit" className="rounded-lg bg-indigo-600 text-white px-3 py-2 font-semibold">
            Go
          </button>
        </div>
      </form>

      {/* Results */}
      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading questions...</div>
      ) : (
        <div className="space-y-3">
          {questions.map((q) => {
            const isShown = Boolean(revealed[q.id]);
            return (
              <div key={q.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                      GATE {q.year} {q.session !== 'Single' ? `(${q.session})` : ''} • {q.section} Q.{q.original_q_no}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-medium">{q.question_type}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{q.marks}M</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{q.subject_name}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{q.topic_name}</span>
                    <StatusBadge status={q.user_status} />
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setRevealed((r) => ({ ...r, [q.id]: !r[q.id] }))}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {isShown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {isShown ? 'Hide Key' : 'Show Key'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(q.id)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 ${
                        q.is_bookmarked
                          ? 'border-amber-500 text-amber-600 dark:text-amber-300'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => addToRevision(q.id)}
                      title="Add to Revision"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {q.common_data_context && (
                  <div className="mt-3 rounded-lg bg-slate-50 dark:bg-slate-950 p-3 text-xs whitespace-pre-wrap border border-slate-200 dark:border-slate-800">
                    {q.common_data_context}
                  </div>
                )}

                <div className="mt-3 text-sm whitespace-pre-wrap leading-relaxed">{q.question_text}</div>
                <DiagramViewer diagramRef={q.diagram_ref} questionUid={q.question_uid} />

                {q.options && (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs">
                    {['A', 'B', 'C', 'D'].map((lbl) =>
                      q.options[lbl] !== undefined ? (
                        <div key={lbl} className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2">
                          <span className="font-bold mr-1.5">({lbl})</span>
                          {q.options[lbl]}
                        </div>
                      ) : null
                    )}
                  </div>
                )}

                {isShown && (
                  <div className="mt-3 rounded-lg bg-slate-100 dark:bg-slate-800/70 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong>Official Answer:</strong>{' '}
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {q.answer_status === 'VERIFIED_OFFICIAL' ? q.correct_answer : 'NOT_AVAILABLE'}
                      </span>
                    </div>
                    <div className="text-slate-500">
                      Source: {q.source_pdf} (p. {q.source_pages})
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between pt-2">
        <span className="text-xs text-slate-500">
          Page {page} of {pagination.totalPages} ({pagination.total} total)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => fetchExplorer(page - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => fetchExplorer(page + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
