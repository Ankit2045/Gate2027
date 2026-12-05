import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { formatTodayISTDate } from '../utils/formatters';

export default function StudyLogPage() {
  const [data, setData] = useState({ logs: [], heatmap: [], summary: {} });
  const [meta, setMeta] = useState({ subjects: [], topics: [] });
  const [form, setForm] = useState({
    log_date: formatTodayISTDate(),
    subject_id: '',
    topic_id: '',
    duration_minutes: 60,
    lectures_completed: 0,
    pyqs_attempted: 0,
    pyqs_correct: 0,
    tests_attempted: 0,
    revisions_completed: 0,
    notes: '',
  });
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [logRes, metaRes] = await Promise.all([apiFetch('/study-logs'), apiFetch('/questions/meta')]);
      setData(logRes);
      setMeta(metaRes);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    await apiFetch('/study-logs', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setForm((f) => ({ ...f, notes: '' }));
    await load();
  }

  async function handleDelete(id) {
    await apiFetch(`/study-logs/${id}`, { method: 'DELETE' });
    await load();
  }

  const filteredTopics = form.subject_id
    ? meta.topics.filter((t) => String(t.subject_id) === String(form.subject_id))
    : [];

  // Build 112-day (16 weeks) calendar heatmap
  const heatMapLookup = new Map((data.heatmap || []).map((d) => [d.day, Number(d.minutes || 0)]));
  const daysGrid = [];
  const today = new Date();
  for (let i = 111; i >= 0; i--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - i);
    const key = dt.toISOString().slice(0, 10);
    daysGrid.push({ day: key, minutes: heatMapLookup.get(key) || 0 });
  }

  function heatColor(mins) {
    if (mins === 0) return 'bg-slate-200 dark:bg-slate-800';
    if (mins < 60) return 'bg-emerald-300 dark:bg-emerald-900';
    if (mins < 180) return 'bg-emerald-400 dark:bg-emerald-700';
    if (mins < 360) return 'bg-emerald-500 dark:bg-emerald-600';
    return 'bg-emerald-600 dark:bg-emerald-400';
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Daily Study Log & Consistency</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Log multiple study sessions per day — synced automatically with dashboard & analytics
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Today', val: `${data.summary.todayHours || 0} hrs` },
          { label: 'Last 7 Days', val: `${data.summary.weeklyHours || 0} hrs` },
          { label: 'Last 30 Days', val: `${data.summary.monthlyHours || 0} hrs` },
          { label: 'Total Hours', val: `${data.summary.totalHours || 0} hrs` },
          { label: 'Daily Average', val: `${data.summary.avgDailyHours || 0} hrs (${data.summary.activeDays || 0}d)` },
        ].map((c) => (
          <div key={c.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-[11px] text-slate-500">{c.label}</div>
            <div className="text-lg font-bold mt-0.5">{c.val}</div>
          </div>
        ))}
      </div>

      {/* Calendar Heatmap */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">16-Week Study Consistency Heatmap</div>
        <div className="flex flex-wrap gap-1">
          {daysGrid.map((d) => (
            <div
              key={d.day}
              title={`${d.day}: ${(d.minutes / 60).toFixed(1)} hrs`}
              className={`h-3.5 w-3.5 rounded-sm ${heatColor(d.minutes)}`}
            />
          ))}
        </div>
      </div>

      {/* Add Study Entry Form */}
      <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
        <div className="text-sm font-bold">Add Study Entry</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label className="block mb-1 text-slate-500">Date</label>
            <input
              type="date"
              required
              value={form.log_date}
              onChange={(e) => setForm({ ...form, log_date: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500">Subject</label>
            <select
              value={form.subject_id}
              onChange={(e) => setForm({ ...form, subject_id: e.target.value, topic_id: '' })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
            >
              <option value="">General / Mixed</option>
              {meta.subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block mb-1 text-slate-500">Topic</label>
            <select
              value={form.topic_id}
              onChange={(e) => setForm({ ...form, topic_id: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
            >
              <option value="">Any Topic</option>
              {filteredTopics.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block mb-1 text-slate-500">Duration (mins)</label>
            <input
              type="number"
              min="1"
              value={form.duration_minutes}
              onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500">Lectures Done</label>
            <input
              type="number"
              min="0"
              value={form.lectures_completed}
              onChange={(e) => setForm({ ...form, lectures_completed: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500">PYQs Attempted</label>
            <input
              type="number"
              min="0"
              value={form.pyqs_attempted}
              onChange={(e) => setForm({ ...form, pyqs_attempted: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500">PYQs Correct</label>
            <input
              type="number"
              min="0"
              value={form.pyqs_correct}
              onChange={(e) => setForm({ ...form, pyqs_correct: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500">Tests Attempted</label>
            <input
              type="number"
              min="0"
              value={form.tests_attempted}
              onChange={(e) => setForm({ ...form, tests_attempted: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500">Revisions Done</label>
            <input
              type="number"
              min="0"
              value={form.revisions_completed}
              onChange={(e) => setForm({ ...form, revisions_completed: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500">Personal Notes</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Summary of session..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
            />
          </div>
        </div>
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 font-semibold">
          <Plus className="h-3.5 w-3.5" /> Log Study Session
        </button>
      </form>

      {/* Recent Logs */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto">
        <div className="text-sm font-bold mb-3">Study Entries ({data.logs.length})</div>
        {loading ? (
          <div className="text-xs text-slate-500">Loading...</div>
        ) : data.logs.length === 0 ? (
          <div className="text-xs text-slate-500">No study sessions logged yet.</div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                <th className="py-2">Date</th>
                <th className="py-2">Subject / Topic</th>
                <th className="py-2">Duration</th>
                <th className="py-2">Lectures</th>
                <th className="py-2">PYQs (C/A)</th>
                <th className="py-2">Notes</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {data.logs.map((l) => (
                <tr key={l.id} className="border-b border-slate-100 dark:border-slate-800/70">
                  <td className="py-2 font-mono">{String(l.log_date).slice(0, 10)}</td>
                  <td className="py-2">{l.subject_name || 'General'}{l.topic_name ? ` • ${l.topic_name}` : ''}</td>
                  <td className="py-2 font-semibold">{l.duration_minutes} mins</td>
                  <td className="py-2">{l.lectures_completed}</td>
                  <td className="py-2">{l.pyqs_correct}/{l.pyqs_attempted}</td>
                  <td className="py-2 text-slate-500 max-w-xs truncate">{l.notes || '—'}</td>
                  <td className="py-2 text-right">
                    <button type="button" onClick={() => handleDelete(l.id)} className="text-slate-400 hover:text-rose-500">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
