import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, History, Eye, EyeOff, Trash2 } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { formatIST } from '../utils/formatters';
import { DiagramViewer } from '../components/QuestionParts';

const CATEGORIES = [
  { id: 'ALL', label: 'All Revision' },
  { id: 'due_for_revision', label: 'Due for Revision' },
  { id: 'weak_concepts', label: 'Weak Concepts' },
  { id: 'repeated_mistakes', label: 'Repeated Mistakes' },
  { id: 'previously_incorrect', label: 'Previously Incorrect' },
  { id: 'important_pyqs', label: 'Important PYQs' },
  { id: 'formula_revision', label: 'Formula Revision' },
];

export default function RevisionPage() {
  const [category, setCategory] = useState('ALL');
  const [items, setItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState({});
  const [intervals, setIntervals] = useState({});

  async function load() {
    setLoading(true);
    try {
      const data = await apiFetch(`/revision?category=${category}`);
      setItems(data.items || []);
      setHistory(data.history || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [category]);

  async function markRevised(item) {
    const nextInterval = Number(intervals[item.revision_id] || item.interval_days || 3);
    await apiFetch(`/revision/${item.revision_id}/mark-revised`, {
      method: 'POST',
      body: JSON.stringify({ nextIntervalDays: nextInterval, confidenceRating: 4 }),
    });
    await load();
  }

  async function updateCategory(revId, newCat) {
    await apiFetch(`/revision/${revId}`, {
      method: 'PATCH',
      body: JSON.stringify({ category: newCat }),
    });
    await load();
  }

  async function archiveItem(revId) {
    await apiFetch(`/revision/${revId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: false }),
    });
    await load();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Revision & Error Management</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Spaced-repetition queue auto-populated from mistakes, bookmarks, and review flags
        </p>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-3">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading revision queue...</div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
              No items in this revision category yet. Incorrect answers, bookmarks, and review-flagged PYQs appear here automatically.
            </div>
          ) : (
            items.map((item) => {
              const isDue = new Date(item.next_due_at) <= new Date();
              const showAns = Boolean(revealed[item.revision_id]);
              return (
                <div key={item.revision_id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-indigo-500">
                        GATE {item.year} • {item.subject_name} • {item.topic_name}
                      </span>
                      <span className={`px-2 py-0.5 rounded font-semibold ${isDue ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                        {isDue ? 'Due Now' : `Due ${formatIST(item.next_due_at, false)}`}
                      </span>
                      <span className="text-slate-500">Revised {item.revision_count}x</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={item.category}
                        onChange={(e) => updateCategory(item.revision_id, e.target.value)}
                        className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-[11px]"
                      >
                        {CATEGORIES.filter((c) => c.id !== 'ALL' && c.id !== 'due_for_revision').map((c) => (
                          <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => archiveItem(item.revision_id)}
                        title="Remove from active queue"
                        className="p-1 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="text-sm whitespace-pre-wrap">{item.question_text}</div>
                  <DiagramViewer diagramRef={item.diagram_ref} questionUid={item.question_uid} />

                  {showAns && (
                    <div className="rounded-lg bg-slate-100 dark:bg-slate-800/70 p-2.5 text-xs font-mono">
                      Official Answer: <strong className="text-emerald-500">{item.answer_status === 'VERIFIED_OFFICIAL' ? item.correct_answer : 'NOT_AVAILABLE'}</strong>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => setRevealed((r) => ({ ...r, [item.revision_id]: !r[item.revision_id] }))}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5"
                    >
                      {showAns ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {showAns ? 'Hide Answer' : 'Reveal Answer'}
                    </button>

                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Next interval:</span>
                      <select
                        value={intervals[item.revision_id] || item.interval_days || 3}
                        onChange={(e) => setIntervals((p) => ({ ...p, [item.revision_id]: e.target.value }))}
                        className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1"
                      >
                        <option value="1">1 day</option>
                        <option value="3">3 days</option>
                        <option value="7">7 days</option>
                        <option value="14">14 days</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => markRevised(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 font-semibold"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Revised
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Revision History Panel */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 h-fit space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <History className="h-4 w-4 text-indigo-500" /> Recent Revision History
          </div>
          {history.length === 0 ? (
            <div className="text-xs text-slate-500">No revisions logged yet.</div>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {history.map((h) => (
                <div key={h.id} className="text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="font-semibold">{h.subject_name} • {h.topic_name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{h.question_uid} • {formatIST(h.revised_at)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
