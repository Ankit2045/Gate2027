import React, { useState } from 'react';
import { Bookmark, Flag, Maximize2, X, CheckCircle2, XCircle, AlertCircle, Clock } from 'lucide-react';
import { diagramUrl, formatIST } from '../utils/formatters';

export function DiagramViewer({ diagramRef, questionUid }) {
  const [zoomed, setZoomed] = useState(false);
  const url = diagramUrl(diagramRef);
  if (!url) return null;

  return (
    <>
      <div className="my-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3 inline-block max-w-full">
        <div className="flex items-center justify-between gap-4 mb-2">
          <span className="text-[11px] font-medium text-slate-500">Original Question Figure / Snapshot</span>
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-500"
          >
            <Maximize2 className="h-3 w-3" /> Enlarge
          </button>
        </div>
        <img
          src={url}
          alt={`Diagram for ${questionUid}`}
          className="max-h-96 w-auto rounded object-contain cursor-pointer"
          onClick={() => setZoomed(true)}
          loading="lazy"
        />
      </div>

      {zoomed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setZoomed(false)}>
          <div className="relative max-w-5xl max-h-[90vh] bg-white rounded-xl p-4 overflow-auto" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomed(false)}
              className="absolute top-3 right-3 rounded-full bg-slate-900 text-white p-1.5 hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={url} alt={`Diagram for ${questionUid}`} className="max-w-full h-auto" />
          </div>
        </div>
      )}
    </>
  );
}

export function StatusBadge({ status }) {
  const map = {
    unattempted: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    attempted: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    correct: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    incorrect: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    needs_revision: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    mastered: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${map[status] || map.unattempted}`}>
      {String(status || 'unattempted').replace('_', ' ')}
    </span>
  );
}

export function AnswerInput({ question, value, onChange, disabled }) {
  const type = question.question_type;
  const opts = question.options;

  if (type === 'NAT') {
    return (
      <div className="mt-4">
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
          Numerical Answer (NAT — no negative marking)
        </label>
        <input
          type="text"
          value={value || ''}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter numeric value (e.g. 42 or 0.75)"
          className="w-full max-w-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:outline-none disabled:opacity-60"
        />
      </div>
    );
  }

  const selectedSet = new Set(
    String(value || '')
      .split(';')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
  );

  function handleToggle(label) {
    if (disabled) return;
    if (type === 'MCQ') {
      onChange(label);
    } else {
      const next = new Set(selectedSet);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      onChange(Array.from(next).sort().join(';'));
    }
  }

  const labels = ['A', 'B', 'C', 'D'];
  return (
    <div className="mt-4 space-y-2.5">
      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
        {type === 'MSQ' ? 'Multiple Select Question (select all that apply — no negative marking)' : 'Multiple Choice Question (select one option)'}
      </div>
      <div className="grid grid-cols-1 gap-2">
        {labels.map((lbl) => {
          const optText = opts ? opts[lbl] : `Option ${lbl} (see figure above)`;
          if (opts && optText === undefined) return null;
          const active = selectedSet.has(lbl);
          return (
            <button
              key={lbl}
              type="button"
              disabled={disabled}
              onClick={() => handleToggle(lbl)}
              className={`flex items-start gap-3 rounded-xl border p-3 text-left text-sm transition-colors ${
                active
                  ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 dark:border-indigo-500'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
              } disabled:opacity-70`}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold border ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                }`}
              >
                {lbl}
              </span>
              <span className="whitespace-pre-wrap leading-relaxed">{optText}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function QuestionFeedback({ evaluation, attemptHistory }) {
  if (!evaluation) return null;

  return (
    <div className="mt-5 space-y-4">
      <div
        className={`rounded-xl border p-4 ${
          !evaluation.evaluable
            ? 'border-amber-500/40 bg-amber-50/60 dark:bg-amber-950/20'
            : evaluation.isCorrect
            ? 'border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/20'
            : 'border-rose-500/40 bg-rose-50/60 dark:bg-rose-950/20'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-sm">
            {!evaluation.evaluable ? (
              <>
                <AlertCircle className="h-5 w-5 text-amber-500" />
                <span>Response Recorded — Official Answer Key Not Available in Source Files</span>
              </>
            ) : evaluation.isCorrect ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                <span className="text-emerald-700 dark:text-emerald-300">Correct Answer (+{evaluation.marksAwarded} marks)</span>
              </>
            ) : (
              <>
                <XCircle className="h-5 w-5 text-rose-500" />
                <span className="text-rose-700 dark:text-rose-300">
                  Incorrect ({evaluation.negativeDeducted > 0 ? `-${evaluation.negativeDeducted} negative marks` : '0 marks'})
                </span>
              </>
            )}
          </div>
          {evaluation.evaluable && (
            <div className="text-xs font-mono bg-white/80 dark:bg-slate-900 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700">
              Official Key: <strong>{evaluation.correctAnswer}</strong>
            </div>
          )}
        </div>

        <div className="mt-3 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
          <div>
            <strong>Source Reference:</strong> {evaluation.sourcePdf} (Page {evaluation.sourcePages}) • Key Ref:{' '}
            {evaluation.answerKeyRef || 'NOT_AVAILABLE'}
          </div>
          <div>
            <strong>Detailed Solution:</strong>{' '}
            {evaluation.solutionStatus === 'AVAILABLE' && evaluation.detailedSolution ? (
              <p className="mt-1 whitespace-pre-wrap text-slate-800 dark:text-slate-200">{evaluation.detailedSolution}</p>
            ) : (
              <span className="italic text-slate-500 dark:text-slate-400">
                Not available in official source PDFs (CS_sol contains official answer keys only). You can attach your own notes in Revision/Syllabus.
              </span>
            )}
          </div>
        </div>
      </div>

      {attemptHistory && attemptHistory.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Attempt History ({attemptHistory.length})
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {attemptHistory.map((h) => (
              <div key={h.id} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      h.is_correct === 1 ? 'bg-emerald-500' : h.is_correct === 0 ? 'bg-rose-500' : 'bg-amber-500'
                    }`}
                  />
                  <span className="font-mono">{h.selected_answer || '—'}</span>
                  <span className="text-slate-400">({h.time_taken_seconds}s)</span>
                </div>
                <span className="text-slate-500">{formatIST(h.attempted_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
