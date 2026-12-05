import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Flag,
  Layers,
  Play,
  RotateCcw,
  Search,
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import { AnswerInput, DiagramViewer, QuestionFeedback, StatusBadge } from '../components/QuestionParts';
import { formatDurationSeconds } from '../utils/formatters';

const QUICK_MODES = [
  { id: 'unattempted', label: 'Unattempted' },
  { id: 'incorrect', label: 'Incorrect' },
  { id: 'bookmarked', label: 'Bookmarked' },
  { id: 'revision', label: 'Revision' },
  { id: 'year', label: 'Year-wise' },
  { id: 'random', label: 'Random Mix' },
];

const EMPTY_FILTERS = {
  yearFrom: '',
  yearTo: '',
  session: '',
  questionType: 'ALL',
  marks: '',
  difficulty: 'ALL',
  attemptStatus: 'ALL',
  hasSolution: 'ALL',
};

export default function PracticePage({ fixedPaperCode = '' } = {}) {
  const [searchParams] = useSearchParams();
  const initialSubjectId = searchParams.get('subjectId') || '';
  const initialTopicId = searchParams.get('topicId') || '';
  const initialMode = searchParams.get('mode') || '';

  const [meta, setMeta] = useState({ subjects: [], topics: [], subtopics: [], concepts: [], years: [], sessions: [] });
  const [metaLoading, setMetaLoading] = useState(true);

  // Progressive drill-down state: 'topics' | 'subtopics' | 'questions' | 'solve'
  const [stage, setStage] = useState('topics');
  const [browseSubjectId, setBrowseSubjectId] = useState(initialSubjectId);
  const [topicSearch, setTopicSearch] = useState('');

  // Selected hierarchy & mode
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [selectedSubtopic, setSelectedSubtopic] = useState(null); // null => all in topic/mode, or { id, name }
  const [activeMode, setActiveMode] = useState('browse'); // 'browse' | one of QUICK_MODES

  // Question list & filters
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);

  // Solver state
  const [sessionId, setSessionId] = useState(null);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [markedReview, setMarkedReview] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [attemptHistory, setAttemptHistory] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [qSeconds, setQSeconds] = useState(0);
  const timerRef = useRef(null);

  function refreshMeta() {
    const qs = fixedPaperCode ? `?paperCode=${encodeURIComponent(fixedPaperCode)}` : '';
    return apiFetch(`/questions/meta${qs}`)
      .then((res) => {
        setMeta(res);
        return res;
      })
      .catch((err) => {
        console.error(err);
        return null;
      });
  }

  useEffect(() => {
    setMetaLoading(true);
    refreshMeta().then((loaded) => {
      setMetaLoading(false);
      if (!loaded) return;
      if (initialTopicId) {
        const t = loaded.topics.find((x) => String(x.id) === String(initialTopicId));
        if (t) {
          const s = loaded.subjects.find((x) => String(x.id) === String(t.subject_id)) || null;
          setSelectedSubject(s);
          setSelectedTopic(t);
          setStage('subtopics');
          return;
        }
      }
      if (initialMode && QUICK_MODES.some((m) => m.id === initialMode)) {
        openQuickMode(initialMode);
      }
    });
  }, []);

  const subjectMap = useMemo(() => new Map(meta.subjects.map((s) => [String(s.id), s])), [meta.subjects]);

  const subtopicsByTopic = useMemo(() => {
    const map = new Map();
    for (const st of meta.subtopics) {
      const k = String(st.topic_id);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(st);
    }
    return map;
  }, [meta.subtopics]);

  const groupedSubjects = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    const subjList = browseSubjectId
      ? meta.subjects.filter((s) => String(s.id) === String(browseSubjectId))
      : meta.subjects;

    return subjList
      .map((subj) => {
        const topics = meta.topics.filter((t) => {
          if (String(t.subject_id) !== String(subj.id)) return false;
          if (!q) return true;
          if (t.name.toLowerCase().includes(q) || subj.name.toLowerCase().includes(q)) return true;
          const sts = subtopicsByTopic.get(String(t.id)) || [];
          return sts.some((st) => st.name.toLowerCase().includes(q));
        });
        return { subject: subj, topics };
      })
      .filter((g) => g.topics.length > 0);
  }, [meta.subjects, meta.topics, browseSubjectId, topicSearch, subtopicsByTopic]);

  async function fetchQuestionsList({
    targetPage = 1,
    targetIdx = 0,
    subjObj = selectedSubject,
    topicObj = selectedTopic,
    subtopicObj = selectedSubtopic,
    modeVal = activeMode,
    filterVal = filters,
  } = {}) {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('page', String(targetPage));
      qs.set('limit', '25');
      if (fixedPaperCode) qs.set('paperCode', fixedPaperCode);
      if (modeVal && modeVal !== 'browse') {
        qs.set('mode', modeVal);
        if (modeVal === 'random') qs.set('shuffle', '1');
      }
      if (subjObj?.id) qs.set('subjectId', subjObj.id);
      if (topicObj?.id) qs.set('topicId', topicObj.id);
      if (subtopicObj?.id) qs.set('subtopicId', subtopicObj.id);
      Object.entries(filterVal).forEach(([k, v]) => {
        if (v && v !== 'ALL') qs.set(k, v);
      });

      const data = await apiFetch(`/questions?${qs.toString()}`);
      const loadedQs = data.questions || [];
      setQuestions(loadedQs);
      setPagination(data.pagination || { total: 0, totalPages: 1 });
      setPage(targetPage);
      setCurrentIdx(targetIdx === 'last' ? Math.max(0, loadedQs.length - 1) : targetIdx);
      setEvaluation(null);
      setSelectedAnswer('');
      setMarkedReview(false);
      setQSeconds(0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  function handleSelectTopic(topic) {
    const subj = subjectMap.get(String(topic.subject_id)) || null;
    setActiveMode('browse');
    setSelectedSubject(subj);
    setSelectedTopic(topic);
    setSelectedSubtopic(null);
    setFilters(EMPTY_FILTERS);
    setStage('subtopics');
  }

  function handleSelectSubtopic(subtopicObj) {
    setActiveMode('browse');
    setSelectedSubtopic(subtopicObj);
    setFilters(EMPTY_FILTERS);
    setStage('questions');
    fetchQuestionsList({
      targetPage: 1,
      subjObj: selectedSubject,
      topicObj: selectedTopic,
      subtopicObj,
      modeVal: 'browse',
      filterVal: EMPTY_FILTERS,
    });
  }

  function openQuickMode(modeId) {
    const subj = browseSubjectId ? subjectMap.get(String(browseSubjectId)) || null : null;
    setActiveMode(modeId);
    setSelectedSubject(subj);
    setSelectedTopic(null);
    setSelectedSubtopic(null);
    setFilters(EMPTY_FILTERS);
    setStage('questions');
    fetchQuestionsList({
      targetPage: 1,
      subjObj: subj,
      topicObj: null,
      subtopicObj: null,
      modeVal: modeId,
      filterVal: EMPTY_FILTERS,
    });
  }

  function startSolvingAt(index) {
    setCurrentIdx(index);
    setStage('solve');
  }

  function resetToTopics() {
    setStage('topics');
    setSelectedSubject(null);
    setSelectedTopic(null);
    setSelectedSubtopic(null);
    setActiveMode('browse');
    setQuestions([]);
  }

  async function ensureSession() {
    if (sessionId) return sessionId;
    const res = await apiFetch('/practice/sessions', {
      method: 'POST',
      body: JSON.stringify({
        mode: activeMode,
        filters: {
          ...filters,
          subjectId: selectedSubject?.id || '',
          topicId: selectedTopic?.id || '',
          subtopicId: selectedSubtopic?.id || '',
        },
      }),
    });
    setSessionId(res.sessionId);
    return res.sessionId;
  }

  const currentQ = stage === 'solve' ? questions[currentIdx] || null : null;

  useEffect(() => {
    clearInterval(timerRef.current);
    setQSeconds(0);
    if (!currentQ) return undefined;
    timerRef.current = setInterval(() => setQSeconds((s) => s + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, [currentQ?.id]);

  useEffect(() => {
    setEvaluation(null);
    setSelectedAnswer('');
    setMarkedReview(false);
    if (!currentQ) {
      setAttemptHistory([]);
      return;
    }
    apiFetch(`/questions/${currentQ.id}`)
      .then((res) => setAttemptHistory(res.attemptHistory || []))
      .catch(() => setAttemptHistory([]));
  }, [currentQ?.id]);

  async function handleSubmit() {
    if (!currentQ) return;
    setSubmitting(true);
    try {
      const sid = await ensureSession();
      const res = await apiFetch('/practice/attempts', {
        method: 'POST',
        body: JSON.stringify({
          questionId: currentQ.id,
          sessionId: sid,
          selectedAnswer,
          timeTakenSeconds: qSeconds,
          markedForReview: markedReview,
        }),
      });
      setEvaluation(res.evaluation);
      setAttemptHistory(res.attemptHistory || []);
      setQuestions((prev) =>
        prev.map((q) => (q.id === currentQ.id ? { ...q, user_status: res.userStatus, attempt_count: (q.attempt_count || 0) + 1 } : q))
      );
      refreshMeta();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleBookmark() {
    if (!currentQ) return;
    try {
      const res = await apiFetch('/practice/bookmarks/toggle', {
        method: 'POST',
        body: JSON.stringify({ questionId: currentQ.id }),
      });
      setQuestions((prev) => prev.map((q) => (q.id === currentQ.id ? { ...q, is_bookmarked: res.bookmarked } : q)));
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleUpdateStatus(newStatus) {
    if (!currentQ) return;
    await apiFetch(`/practice/status/${currentQ.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus }),
    });
    setQuestions((prev) => prev.map((q) => (q.id === currentQ.id ? { ...q, user_status: newStatus } : q)));
    refreshMeta();
  }

  const activeSubtopics = useMemo(() => {
    if (!selectedTopic) return [];
    return subtopicsByTopic.get(String(selectedTopic.id)) || [];
  }, [selectedTopic, subtopicsByTopic]);

  const activeModeLabel = QUICK_MODES.find((m) => m.id === activeMode)?.label || '';

  return (
    <div className="space-y-4">
      {/* Top Header + Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            {fixedPaperCode === 'CUET-ENG' ? 'CUET PG English — Practice' : 'Practice Arena'}
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <button type="button" onClick={resetToTopics} className="hover:text-indigo-500 font-medium">
              All Topics
            </button>
            {selectedSubject && (
              <>
                <span>/</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">{selectedSubject.name}</span>
              </>
            )}
            {selectedTopic && (
              <>
                <span>/</span>
                <button
                  type="button"
                  onClick={() => setStage('subtopics')}
                  className="hover:text-indigo-500 font-medium text-slate-700 dark:text-slate-300"
                >
                  {selectedTopic.name}
                </button>
              </>
            )}
            {selectedSubtopic && (
              <>
                <span>/</span>
                <button
                  type="button"
                  onClick={() => setStage('questions')}
                  className="hover:text-indigo-500 font-medium text-slate-700 dark:text-slate-300"
                >
                  {selectedSubtopic.name}
                </button>
              </>
            )}
            {activeMode !== 'browse' && (
              <>
                <span>/</span>
                <button
                  type="button"
                  onClick={() => setStage('questions')}
                  className="hover:text-indigo-500 font-medium text-indigo-600 dark:text-indigo-400"
                >
                  {activeModeLabel}
                </button>
              </>
            )}
            {stage === 'solve' && currentQ && (
              <>
                <span>/</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400">
                  Q.{(page - 1) * 25 + currentIdx + 1}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stage === 'subtopics' && (
            <button
              type="button"
              onClick={resetToTopics}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Topics
            </button>
          )}
          {stage === 'questions' && (
            <>
              <button
                type="button"
                onClick={() => (selectedTopic ? setStage('subtopics') : resetToTopics())}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> {selectedTopic ? 'Back to Subtopics' : 'Back to Topics'}
              </button>
              <button
                type="button"
                onClick={() => setShowFilters((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Filter className="h-3.5 w-3.5" /> {showFilters ? 'Hide Filters' : 'Filters'}
              </button>
            </>
          )}
          {stage === 'solve' && (
            <button
              type="button"
              onClick={() => setStage('questions')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Question List
            </button>
          )}
        </div>
      </div>

      {/* STAGE 1: TOPICS DIRECTORY */}
      {stage === 'topics' && (
        <div className="space-y-4">
          {/* Search + Quick Practice Queues */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder="Search a topic or subtopic (e.g. Pipelining, SQL, Dynamic Programming)..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 mr-1">Quick Modes:</span>
                {QUICK_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => openQuickMode(m.id)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-indigo-500 hover:text-indigo-500 text-xs font-medium transition-colors"
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subject Filter Pills */}
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setBrowseSubjectId('')}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  !browseSubjectId
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                All Subjects ({meta.subjects.reduce((acc, s) => acc + (s.total_pyqs || 0), 0)})
              </button>
              {meta.subjects.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setBrowseSubjectId(String(s.id))}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    String(browseSubjectId) === String(s.id)
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {s.name} ({s.total_pyqs || 0})
                </button>
              ))}
            </div>
          </div>

          {metaLoading ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
              Loading topics from MongoDB...
            </div>
          ) : groupedSubjects.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
              No topics match "{topicSearch}".
            </div>
          ) : (
            <div className="space-y-5">
              {groupedSubjects.map(({ subject, topics }) => (
                <div
                  key={subject.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-indigo-500" />
                      <h2 className="text-sm font-bold">{subject.name}</h2>
                    </div>
                    <span className="text-xs text-slate-500">
                      {topics.length} topics • {subject.correct_pyqs || 0} / {subject.total_pyqs || 0} solved
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {topics.map((topic) => {
                      const stCount = (subtopicsByTopic.get(String(topic.id)) || []).length;
                      const pct =
                        topic.total_pyqs > 0 ? Math.round(((topic.correct_pyqs || 0) / topic.total_pyqs) * 100) : 0;
                      return (
                        <button
                          key={topic.id}
                          type="button"
                          onClick={() => handleSelectTopic(topic)}
                          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-indigo-500/70 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 p-3.5 transition-colors flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                              {topic.name}
                            </span>
                            <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                              <span>
                                {topic.total_pyqs} PYQs • {stCount} {stCount === 1 ? 'subtopic' : 'subtopics'}
                              </span>
                              <span className="font-mono">
                                {topic.correct_pyqs || 0}/{topic.total_pyqs} solved
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* STAGE 2: SUBTOPICS OF SELECTED TOPIC */}
      {stage === 'subtopics' && selectedTopic && (
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {selectedSubject?.name}
              </div>
              <h2 className="text-lg font-bold mt-0.5">{selectedTopic.name}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Pick a subtopic below to focus on specific concepts, or practice all {selectedTopic.total_pyqs} PYQs in this topic.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSelectSubtopic(null)}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-xs font-semibold"
            >
              <Play className="h-3.5 w-3.5" /> Practice All {selectedTopic.total_pyqs} Topic PYQs
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeSubtopics.map((st) => {
              const pct = st.total_pyqs > 0 ? Math.round(((st.correct_pyqs || 0) / st.total_pyqs) * 100) : 0;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleSelectSubtopic(st)}
                  className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-500 p-4 transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <Layers className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
                      <span className="text-sm font-semibold leading-snug">{st.name}</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{st.total_pyqs} PYQs</span>
                      <span className="font-mono">
                        {st.attempted_pyqs || 0} attempted • {st.correct_pyqs || 0} solved
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </button>
              );
            })}

            {selectedTopic.unassigned_pyqs > 0 && (
              <button
                type="button"
                onClick={() => handleSelectSubtopic({ id: 'none', name: `General (${selectedTopic.name})` })}
                className="text-left rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-500 p-4 transition-colors flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <Layers className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                    <span className="text-sm font-semibold leading-snug">General / Other Topic PYQs</span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                </div>
                <div className="text-xs text-slate-500">{selectedTopic.unassigned_pyqs} PYQs</div>
              </button>
            )}
          </div>
        </div>
      )}

      {/* STAGE 3: QUESTIONS LIST INSIDE TOPIC / SUBTOPIC / QUICK MODE */}
      {stage === 'questions' && (
        <div className="space-y-4">
          {showFilters && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
                <select
                  value={filters.yearFrom}
                  onChange={(e) => setFilters({ ...filters, yearFrom: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                >
                  <option value="">From Year</option>
                  {[...meta.years].reverse().map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>

                <select
                  value={filters.yearTo}
                  onChange={(e) => setFilters({ ...filters, yearTo: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                >
                  <option value="">To Year</option>
                  {meta.years.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>

                <select
                  value={filters.session}
                  onChange={(e) => setFilters({ ...filters, session: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                >
                  <option value="">All Sessions</option>
                  <option value="Single">Single</option>
                  <option value="CS-1">CS-1</option>
                  <option value="CS-2">CS-2</option>
                  <option value="CS-3">CS-3</option>
                </select>

                <select
                  value={filters.questionType}
                  onChange={(e) => setFilters({ ...filters, questionType: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                >
                  <option value="ALL">All Types (MCQ/MSQ/NAT)</option>
                  <option value="MCQ">MCQ</option>
                  <option value="MSQ">MSQ</option>
                  <option value="NAT">NAT</option>
                </select>

                <select
                  value={filters.marks}
                  onChange={(e) => setFilters({ ...filters, marks: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                >
                  <option value="">All Marks</option>
                  <option value="1">1 Mark</option>
                  <option value="2">2 Marks</option>
                  <option value="4">4 Marks</option>
                </select>

                <select
                  value={filters.difficulty}
                  onChange={(e) => setFilters({ ...filters, difficulty: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                >
                  <option value="ALL">All Difficulties</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>

                <select
                  value={filters.attemptStatus}
                  onChange={(e) => setFilters({ ...filters, attemptStatus: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="unattempted">Unattempted</option>
                  <option value="attempted">Attempted</option>
                  <option value="correct">Correct</option>
                  <option value="incorrect">Incorrect</option>
                  <option value="needs_revision">Needs Revision</option>
                  <option value="mastered">Mastered</option>
                </select>

                <select
                  value={filters.hasSolution}
                  onChange={(e) => setFilters({ ...filters, hasSolution: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
                >
                  <option value="ALL">Solutions: Any</option>
                  <option value="true">Has Detailed Solution</option>
                  <option value="false">No Detailed Solution</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fetchQuestionsList({ targetPage: 1 })}
                  className="rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-1.5 text-xs font-semibold"
                >
                  Apply Filters
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilters(EMPTY_FILTERS);
                    fetchQuestionsList({ targetPage: 1, filterVal: EMPTY_FILTERS });
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Reset
                </button>
              </div>
            </div>
          )}

          {/* Questions Header Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold">
                {selectedSubtopic?.name || selectedTopic?.name || activeModeLabel || 'Selected Questions'}
              </h2>
              <p className="text-xs text-slate-500">
                {pagination.total} matching PYQs • Click any question below to solve
              </p>
            </div>

            {questions.length > 0 && (
              <button
                type="button"
                onClick={() => startSolvingAt(0)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" /> Start Solving (#{(page - 1) * 25 + 1})
              </button>
            )}
          </div>

          {loading ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
              Loading questions from MongoDB...
            </div>
          ) : questions.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
              No questions match this selection. Try another subtopic or reset filters.
            </div>
          ) : (
            <div className="space-y-2.5">
              {questions.map((q, idx) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => startSolvingAt(idx)}
                  className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-500 p-4 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-500">#{(page - 1) * 25 + idx + 1}</span>
                      <span className="font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {q.paper_code === 'CUET-ENG' ? 'CUET' : 'GATE'} {q.year} {q.session !== 'Single' ? `• ${q.session}` : ''} • Q.{q.original_q_no}
                      </span>
                      <span className="font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        {q.question_type}
                      </span>
                      <span className="font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        {q.marks} {q.marks === 1 ? 'Mark' : 'Marks'}
                      </span>
                      <StatusBadge status={q.user_status} />
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      {q.is_bookmarked && <Bookmark className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />}
                      <span className="text-indigo-600 dark:text-indigo-400 font-medium">Solve →</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {q.question_text}
                  </p>
                </button>
              ))}

              {/* List Pagination */}
              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => fetchQuestionsList({ targetPage: page - 1 })}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous Page
                  </button>
                  <span className="text-slate-500 font-mono">
                    Page {page} of {pagination.totalPages} ({pagination.total} questions)
                  </span>
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => fetchQuestionsList({ targetPage: page + 1 })}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 disabled:opacity-40"
                  >
                    Next Page <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* STAGE 4: QUESTION SOLVING WORKSPACE */}
      {stage === 'solve' && currentQ && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 md:p-6">
          {/* Header Meta */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                {currentQ.paper_code === 'CUET-ENG' ? 'CUET' : 'GATE'} {currentQ.year} {currentQ.session !== 'Single' ? `• ${currentQ.session}` : ''} • {currentQ.section} Q.{currentQ.original_q_no}
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                {currentQ.question_type}
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                {currentQ.marks} {currentQ.marks === 1 ? 'Mark' : 'Marks'}
              </span>
              <StatusBadge status={currentQ.user_status} />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-mono text-slate-500 dark:text-slate-400 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800">
                <Clock className="h-3.5 w-3.5" /> {formatDurationSeconds(qSeconds)}
              </span>
              <button
                type="button"
                onClick={handleToggleBookmark}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium ${
                  currentQ.is_bookmarked
                    ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" /> {currentQ.is_bookmarked ? 'Bookmarked' : 'Bookmark'}
              </button>
              <button
                type="button"
                onClick={() => setMarkedReview((m) => !m)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium ${
                  markedReview
                    ? 'border-purple-500 bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Flag className="h-3.5 w-3.5" /> Review
              </button>
            </div>
          </div>

          {/* Tags */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-medium">{currentQ.subject_name}</span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{currentQ.topic_name}</span>
            {currentQ.subtopic_name && <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{currentQ.subtopic_name}</span>}
            {currentQ.concepts?.map((c) => (
              <span key={c.id} className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                #{c.name}
              </span>
            ))}
          </div>

          {/* Common Data Context */}
          {currentQ.common_data_context && (
            <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs leading-relaxed whitespace-pre-wrap">
              <div className="font-semibold text-indigo-600 dark:text-indigo-400 mb-1">Common / Linked Context</div>
              {currentQ.common_data_context}
            </div>
          )}

          {/* Question Statement */}
          <div className="mt-4 text-sm md:text-[15px] leading-relaxed whitespace-pre-wrap text-slate-900 dark:text-slate-100">
            {currentQ.question_text}
          </div>

          <DiagramViewer diagramRef={currentQ.diagram_ref} questionUid={currentQ.question_uid} />

          {/* Input */}
          <AnswerInput question={currentQ} value={selectedAnswer} onChange={setSelectedAnswer} disabled={submitting} />

          {/* Actions */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white"
              >
                <Check className="h-4 w-4" />
                {submitting ? 'Submitting...' : 'Submit Answer'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedAnswer('')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Clear Answer
              </button>
              <select
                value={currentQ.user_status || 'unattempted'}
                onChange={(e) => handleUpdateStatus(e.target.value)}
                title="Update Mastery Status"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
              >
                <option value="unattempted">Status: Unattempted</option>
                <option value="attempted">Status: Attempted</option>
                <option value="correct">Status: Correct</option>
                <option value="incorrect">Status: Incorrect</option>
                <option value="needs_revision">Status: Needs Revision</option>
                <option value="mastered">Status: Mastered</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIdx === 0 && page <= 1}
                onClick={() => {
                  if (currentIdx > 0) setCurrentIdx((i) => i - 1);
                  else if (page > 1) fetchQuestionsList({ targetPage: page - 1, targetIdx: 'last' });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <span className="text-xs text-slate-500 font-mono">
                {(page - 1) * 25 + currentIdx + 1} / {pagination.total}
              </span>
              <button
                type="button"
                disabled={currentIdx >= questions.length - 1 && page >= pagination.totalPages}
                onClick={() => {
                  if (currentIdx < questions.length - 1) setCurrentIdx((i) => i + 1);
                  else if (page < pagination.totalPages) fetchQuestionsList({ targetPage: page + 1 });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <QuestionFeedback evaluation={evaluation} attemptHistory={attemptHistory} />
        </div>
      )}
    </div>
  );
}
