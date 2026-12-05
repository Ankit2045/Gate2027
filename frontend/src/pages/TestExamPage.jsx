import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, Flag, ChevronLeft, ChevronRight, Send, RotateCcw, Save } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { AnswerInput, DiagramViewer } from '../components/QuestionParts';
import { formatDurationSeconds } from '../utils/formatters';

const PALETTE_STYLE = {
  not_visited: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
  not_answered: 'bg-rose-500 text-white border-rose-600',
  answered: 'bg-emerald-600 text-white border-emerald-700',
  marked_review: 'bg-purple-600 text-white border-purple-700',
  answered_marked_review: 'bg-indigo-600 text-white border-indigo-700 ring-2 ring-emerald-400',
};

export default function TestExamPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();

  const [attempt, setAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [responses, setResponses] = useState({}); // qId -> { selected_answer, palette_state, time_spent_seconds }
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const qStartRef = useRef(Date.now());
  const remainingRef = useRef(0);
  const elapsedRef = useRef(0);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const data = await apiFetch(`/tests/attempts/${attemptId}/session`);
        if (data.attempt.status === 'submitted') {
          navigate(`/tests/report/${attemptId}`, { replace: true });
          return;
        }
        setAttempt(data.attempt);
        setQuestions(data.questions || []);
        const map = {};
        for (const r of data.responses || []) {
          map[r.question_id] = {
            selected_answer: r.selected_answer || '',
            palette_state: r.palette_state || 'not_visited',
            time_spent_seconds: r.time_spent_seconds || 0,
          };
        }
        setResponses(map);
        const startOrder = Math.max(1, Number(data.attempt.current_question_order || 1));
        setCurrentIdx(Math.min(startOrder - 1, Math.max(0, (data.questions || []).length - 1)));
        setRemainingSec(data.attempt.remaining_seconds);
        setElapsedSec(data.attempt.elapsed_seconds || 0);
        remainingRef.current = data.attempt.remaining_seconds;
        elapsedRef.current = data.attempt.elapsed_seconds || 0;
        qStartRef.current = Date.now();
      } catch (err) {
        alert(err.message);
        navigate('/tests');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [attemptId]);

  // Countdown timer
  useEffect(() => {
    if (loading || !attempt) return undefined;
    const iv = setInterval(() => {
      setRemainingSec((prev) => {
        const next = Math.max(0, prev - 1);
        remainingRef.current = next;
        if (next === 0) {
          clearInterval(iv);
          handleFinalSubmit();
        }
        return next;
      });
      setElapsedSec((prev) => {
        const next = prev + 1;
        elapsedRef.current = next;
        return next;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [loading, attempt?.id]);

  // Warn before accidentally closing/refreshing tab during active exam
  useEffect(() => {
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const currentQ = questions[currentIdx] || null;
  const currentResp = currentQ ? responses[currentQ.id] || { selected_answer: '', palette_state: 'not_visited' } : null;

  async function persistQuestion(qId, ans, paletteState, nextIdx) {
    const delta = Math.max(0, Math.round((Date.now() - qStartRef.current) / 1000));
    qStartRef.current = Date.now();

    setResponses((prev) => ({
      ...prev,
      [qId]: {
        selected_answer: ans,
        palette_state: paletteState,
        time_spent_seconds: (prev[qId]?.time_spent_seconds || 0) + delta,
      },
    }));

    try {
      await apiFetch(`/tests/attempts/${attemptId}/response`, {
        method: 'PUT',
        body: JSON.stringify({
          questionId: qId,
          selectedAnswer: ans,
          paletteState,
          timeSpentDelta: delta,
          remainingSeconds: remainingRef.current,
          elapsedSeconds: elapsedRef.current,
          currentQuestionOrder: nextIdx + 1,
        }),
      });
    } catch (err) {
      console.error('Autosave failed:', err);
    }
  }

  function updateLocalAnswer(val) {
    if (!currentQ) return;
    setResponses((prev) => ({
      ...prev,
      [currentQ.id]: {
        ...(prev[currentQ.id] || {}),
        selected_answer: val,
      },
    }));
  }

  async function goToQuestion(targetIdx) {
    if (targetIdx < 0 || targetIdx >= questions.length) return;
    if (currentQ) {
      const hasAns = Boolean(String(currentResp?.selected_answer || '').trim());
      const curState = currentResp?.palette_state;
      let nextState = curState;
      if (curState === 'not_visited') {
        nextState = hasAns ? 'answered' : 'not_answered';
      }
      await persistQuestion(currentQ.id, currentResp?.selected_answer || '', nextState, targetIdx);
    }
    setCurrentIdx(targetIdx);
  }

  async function handleSaveAndNext() {
    if (!currentQ) return;
    const hasAns = Boolean(String(currentResp?.selected_answer || '').trim());
    const nextState = hasAns ? 'answered' : 'not_answered';
    const nextIdx = Math.min(questions.length - 1, currentIdx + 1);
    await persistQuestion(currentQ.id, currentResp?.selected_answer || '', nextState, nextIdx);
    if (currentIdx < questions.length - 1) setCurrentIdx(nextIdx);
  }

  async function handleMarkReviewAndNext() {
    if (!currentQ) return;
    const hasAns = Boolean(String(currentResp?.selected_answer || '').trim());
    const nextState = hasAns ? 'answered_marked_review' : 'marked_review';
    const nextIdx = Math.min(questions.length - 1, currentIdx + 1);
    await persistQuestion(currentQ.id, currentResp?.selected_answer || '', nextState, nextIdx);
    if (currentIdx < questions.length - 1) setCurrentIdx(nextIdx);
  }

  async function handleClearResponse() {
    if (!currentQ) return;
    await persistQuestion(currentQ.id, '', 'not_answered', currentIdx);
  }

  async function handleFinalSubmit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (currentQ) {
        const hasAns = Boolean(String(currentResp?.selected_answer || '').trim());
        const st =
          currentResp?.palette_state === 'marked_review' || currentResp?.palette_state === 'answered_marked_review'
            ? hasAns
              ? 'answered_marked_review'
              : 'marked_review'
            : hasAns
            ? 'answered'
            : 'not_answered';
        await persistQuestion(currentQ.id, currentResp?.selected_answer || '', st, currentIdx);
      }
      await apiFetch(`/tests/attempts/${attemptId}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          elapsedSeconds: elapsedRef.current,
          remainingSeconds: remainingRef.current,
        }),
      });
      navigate(`/tests/report/${attemptId}`, { replace: true });
    } catch (err) {
      alert(err.message);
      setSubmitting(false);
    }
  }

  if (loading || !currentQ) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading GATE Examination Interface...</div>;
  }

  const paletteCounts = {
    answered: Object.values(responses).filter((r) => r.palette_state === 'answered').length,
    not_answered: Object.values(responses).filter((r) => r.palette_state === 'not_answered').length,
    marked_review: Object.values(responses).filter((r) => r.palette_state === 'marked_review').length,
    answered_marked_review: Object.values(responses).filter((r) => r.palette_state === 'answered_marked_review').length,
    not_visited: Object.values(responses).filter((r) => r.palette_state === 'not_visited').length,
  };

  return (
    <div className="space-y-4">
      {/* Exam Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
        <div>
          <div className="text-sm font-bold">{attempt.title} (Attempt {attempt.attempt_number})</div>
          <div className="text-xs text-slate-500">
            Question {currentIdx + 1} of {questions.length} • {currentQ.section_name} Section
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-sm font-bold border ${
              remainingSec <= 300
                ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800'
            }`}
          >
            <Clock className="h-4 w-4" /> {formatDurationSeconds(remainingSec)}
          </div>
          <button
            type="button"
            onClick={() => setConfirmSubmit(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white"
          >
            <Send className="h-3.5 w-3.5" /> Submit Test
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Question Panel */}
        <div className="lg:col-span-8 xl:col-span-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between min-h-[540px]">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-indigo-600 dark:text-indigo-400">Question No. {currentIdx + 1}</span>
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">{currentQ.question_type}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">+{currentQ.marks} Mark(s)</span>
                <span className="text-rose-500">
                  {Number(currentQ.negative_marks) > 0 ? `-${Number(currentQ.negative_marks).toFixed(2)} Negative` : 'No Negative Marking'}
                </span>
              </div>
            </div>

            {currentQ.common_data_context && (
              <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs whitespace-pre-wrap">
                {currentQ.common_data_context}
              </div>
            )}

            <div className="mt-4 text-sm md:text-[15px] leading-relaxed whitespace-pre-wrap">{currentQ.question_text}</div>
            <DiagramViewer diagramRef={currentQ.diagram_ref} questionUid={currentQ.question_uid} />
            <AnswerInput question={currentQ} value={currentResp?.selected_answer || ''} onChange={updateLocalAnswer} disabled={false} />
          </div>

          {/* Bottom Exam Action Bar */}
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleMarkReviewAndNext}
                className="inline-flex items-center gap-1 rounded-lg bg-purple-600 hover:bg-purple-500 px-3 py-2 text-xs font-semibold text-white"
              >
                <Flag className="h-3.5 w-3.5" /> Mark for Review & Next
              </button>
              <button
                type="button"
                onClick={handleClearResponse}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Clear Response
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => goToQuestion(currentIdx - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <button
                type="button"
                onClick={handleSaveAndNext}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
              >
                <Save className="h-3.5 w-3.5" /> Save & Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Question Palette */}
        <div className="lg:col-span-4 xl:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 h-fit">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Question Palette</div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-600 inline-block" /> Answered ({paletteCounts.answered})</div>
            <div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-rose-500 inline-block" /> Not Answered ({paletteCounts.not_answered})</div>
            <div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-purple-600 inline-block" /> Review ({paletteCounts.marked_review})</div>
            <div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-indigo-600 inline-block" /> Ans+Rev ({paletteCounts.answered_marked_review})</div>
            <div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-slate-300 dark:bg-slate-700 inline-block" /> Not Visited ({paletteCounts.not_visited})</div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 max-h-[360px] overflow-y-auto pr-1">
            {questions.map((q, idx) => {
              const st = responses[q.id]?.palette_state || 'not_visited';
              const isCur = idx === currentIdx;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  className={`h-9 rounded-lg border text-xs font-bold transition-all ${PALETTE_STYLE[st]} ${
                    isCur ? 'ring-2 ring-amber-400 scale-105' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Submit Confirmation Modal */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 space-y-4">
            <h2 className="text-lg font-bold">Submit Test Attempt?</h2>
            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-950 p-3 rounded-lg border border-slate-800">
              <div>Answered: <strong>{paletteCounts.answered + paletteCounts.answered_marked_review}</strong></div>
              <div>Not Answered: <strong>{paletteCounts.not_answered}</strong></div>
              <div>Marked for Review: <strong>{paletteCounts.marked_review + paletteCounts.answered_marked_review}</strong></div>
              <div>Not Visited: <strong>{paletteCounts.not_visited}</strong></div>
            </div>
            <p className="text-xs text-slate-400">
              Once submitted, an immutable report will be generated using the official GATE marking scheme.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs"
              >
                Continue Test
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinalSubmit}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white"
              >
                {submitting ? 'Submitting...' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
