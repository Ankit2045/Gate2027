import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Save, BookOpen } from 'lucide-react';
import { apiFetch } from '../utils/api';

const TOPIC_STATUSES = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'learning', label: 'Learning' },
  { value: 'completed', label: 'Completed' },
  { value: 'pyqs_completed', label: 'PYQs Completed' },
  { value: 'revision_completed', label: 'Revision Completed' },
  { value: 'test_completed', label: 'Test Completed' },
];

export default function SyllabusPage() {
  const [data, setData] = useState({ overallCompletionPct: 0, subjects: [] });
  const [openSubj, setOpenSubj] = useState({});
  const [editingTopic, setEditingTopic] = useState(null);
  const [topicDraft, setTopicDraft] = useState({});
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await apiFetch('/syllabus');
      setData(res);
      if (Object.keys(openSubj).length === 0 && res.subjects?.length) {
        setOpenSubj({ [res.subjects[0].id]: true });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function quickStatusChange(topic, newStatus) {
    await apiFetch(`/syllabus/topic/${topic.topic_id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: newStatus }),
    });
    await load();
  }

  async function saveTopicDetails(e) {
    e.preventDefault();
    if (!editingTopic) return;
    await apiFetch(`/syllabus/topic/${editingTopic.topic_id}`, {
      method: 'PUT',
      body: JSON.stringify({
        status: topicDraft.status,
        total_lectures: Number(topicDraft.total_lectures) || 0,
        completed_lectures: Number(topicDraft.completed_lectures) || 0,
        lecture_source: topicDraft.lecture_source || '',
        important_concepts: topicDraft.important_concepts || '',
        formula_sheet: topicDraft.formula_sheet || '',
        notes: topicDraft.notes || '',
      }),
    });
    setEditingTopic(null);
    await load();
  }

  if (loading) return <div className="p-10 text-center text-sm text-slate-500">Loading syllabus tracker...</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">GATE CSE Syllabus & Lecture Tracker</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Lecture completion tracked separately from PYQ & topic mastery
          </p>
        </div>
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2 text-xs">
          Overall Syllabus Mastery: <strong className="text-base text-indigo-500 ml-1">{data.overallCompletionPct}%</strong>
        </div>
      </div>

      <div className="space-y-3">
        {data.subjects.map((s) => {
          const isOpen = Boolean(openSubj[s.id]);
          return (
            <div key={s.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenSubj((o) => ({ ...o, [s.id]: !o[s.id] }))}
                className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <div className="flex items-center gap-2.5">
                  {isOpen ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                  <BookOpen className="h-4 w-4 text-indigo-500" />
                  <span className="font-bold text-sm">{s.name}</span>
                  <span className="text-xs text-slate-500">({s.topics.length} topics)</span>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span>Lectures: <strong>{s.lecture_completion_pct}%</strong></span>
                  <span>Mastery: <strong className="text-indigo-500">{s.completion_pct}%</strong></span>
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {s.topics.map((t) => (
                    <div key={t.topic_id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-semibold text-sm">{t.topic_name}</div>
                        <div className="text-slate-500 flex flex-wrap gap-3">
                          <span>PYQs: {t.solved_pyqs}/{t.total_pyqs} solved</span>
                          <span>Lectures: {t.completed_lectures}/{t.total_lectures}</span>
                          {t.formula_sheet && <span className="text-indigo-500">Has Formula Sheet</span>}
                          {t.notes && <span className="text-emerald-500">Has Notes</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={t.status}
                          onChange={(e) => quickStatusChange(t, e.target.value)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                        >
                          {TOPIC_STATUSES.map((st) => (
                            <option key={st.value} value={st.value}>{st.label}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTopic(t);
                            setTopicDraft({ ...t });
                          }}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Lectures & Notes
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Topic Edit Modal */}
      {editingTopic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form onSubmit={saveTopicDetails} className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold">{editingTopic.topic_name}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block mb-1 text-slate-400">Status</label>
                <select
                  value={topicDraft.status}
                  onChange={(e) => setTopicDraft({ ...topicDraft, status: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2"
                >
                  {TOPIC_STATUSES.map((st) => (
                    <option key={st.value} value={st.value}>{st.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-1 text-slate-400">Completed Lectures</label>
                <input
                  type="number"
                  min="0"
                  value={topicDraft.completed_lectures}
                  onChange={(e) => setTopicDraft({ ...topicDraft, completed_lectures: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block mb-1 text-slate-400">Total Lectures</label>
                <input
                  type="number"
                  min="0"
                  value={topicDraft.total_lectures}
                  onChange={(e) => setTopicDraft({ ...topicDraft, total_lectures: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block mb-1 text-slate-400">Important Concepts</label>
              <textarea
                rows="2"
                value={topicDraft.important_concepts || ''}
                onChange={(e) => setTopicDraft({ ...topicDraft, important_concepts: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              />
            </div>

            <div className="text-xs">
              <label className="block mb-1 text-slate-400">Formula Sheet</label>
              <textarea
                rows="3"
                value={topicDraft.formula_sheet || ''}
                onChange={(e) => setTopicDraft({ ...topicDraft, formula_sheet: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
              />
            </div>

            <div className="text-xs">
              <label className="block mb-1 text-slate-400">Personal Notes</label>
              <textarea
                rows="3"
                value={topicDraft.notes || ''}
                onChange={(e) => setTopicDraft({ ...topicDraft, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingTopic(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-xs">
                Cancel
              </button>
              <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white">
                <Save className="h-3.5 w-3.5" /> Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
