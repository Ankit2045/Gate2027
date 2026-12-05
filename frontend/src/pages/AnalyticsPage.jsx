import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { apiFetch } from '../utils/api';

export default function AnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const selectedSubjId = searchParams.get('subjectId') || '';

  const [data, setData] = useState(null);
  const [syllabus, setSyllabus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([apiFetch('/dashboard'), apiFetch('/syllabus')])
      .then(([dash, syl]) => {
        setData(dash);
        setSyllabus(syl);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <div className="p-10 text-center text-sm text-slate-500">Loading analytics...</div>;

  const { subjectProgress, charts } = data;
  const activeSubject = selectedSubjId
    ? subjectProgress.find((s) => String(s.id) === String(selectedSubjId))
    : null;
  const activeSylTopics = selectedSubjId
    ? syllabus?.subjects?.find((s) => String(s.id) === String(selectedSubjId))?.topics || []
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Preparation Analytics</h1>
          <p className="text-xs text-slate-500">All 8 real-time performance & consistency charts from MongoDB</p>
        </div>
        <select
          value={selectedSubjId}
          onChange={(e) => setSearchParams(e.target.value ? { subjectId: e.target.value } : {})}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
        >
          <option value="">All Subjects Overview</option>
          {subjectProgress.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {/* Subject Drilldown Panel */}
      {activeSubject && (
        <div className="rounded-xl border border-indigo-500/40 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold">{activeSubject.name} — Detailed Analytics</h2>
              <p className="text-xs text-slate-500">
                Attempted {activeSubject.attempted_pyqs}/{activeSubject.total_pyqs} • Accuracy {activeSubject.accuracy}% • Syllabus {activeSubject.syllabus_pct}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/practice?subjectId=${activeSubject.id}`)}
              className="rounded-lg bg-indigo-600 text-white px-3.5 py-1.5 text-xs font-semibold"
            >
              Practice {activeSubject.name}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {activeSylTopics.map((t) => (
              <div key={t.topic_id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex justify-between items-center">
                <div>
                  <div className="font-semibold">{t.topic_name}</div>
                  <div className="text-[11px] text-slate-500 capitalize">{t.status.replace('_', ' ')}</div>
                </div>
                <div className="text-right font-mono">
                  <div>{t.solved_pyqs}/{t.total_pyqs} PYQs</div>
                  <div className="text-[11px] text-slate-500">{t.completed_lectures}/{t.total_lectures} lec</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8-Chart Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. Subject-wise Accuracy */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-bold mb-3">1. Subject-wise Accuracy (%)</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectProgress}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-22} textAnchor="end" height={65} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="accuracy" fill="#6366f1" radius={[4, 4, 0, 0]} name="Accuracy %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Subject-wise Question Completion */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-bold mb-3">2. Subject-wise Question Completion (%)</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectProgress}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-22} textAnchor="end" height={65} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="completion_pct" fill="#10b981" radius={[4, 4, 0, 0]} name="Completion %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Daily Questions Solved */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-bold mb-3">3. Daily Questions Solved</div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.dailySolved}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="correct" stackId="a" fill="#10b981" name="Correct" />
                <Bar dataKey="incorrect" stackId="a" fill="#f43f5e" name="Incorrect" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Weekly PYQ Performance */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-bold mb-3">4. Weekly PYQ Performance</div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.weeklyPerf}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="attempted" stroke="#6366f1" strokeWidth={2} name="Attempted" />
                <Line type="monotone" dataKey="accuracy" stroke="#10b981" strokeWidth={2} name="Accuracy %" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Monthly Preparation Progress */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-bold mb-3">5. Monthly Preparation Progress</div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlyProgress}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="pyqs_attempted" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} name="Attempted" />
                <Area type="monotone" dataKey="pyqs_correct" stroke="#10b981" fill="#10b981" fillOpacity={0.25} name="Correct" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 6. Test Score Progression */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-bold mb-3">6. Test Score Progression</div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.testProgression}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="date_label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="marks_obtained" stroke="#f59e0b" strokeWidth={2.5} name="Marks" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 7. Daily Study Hours */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 lg:col-span-2">
          <div className="text-sm font-bold mb-3">7. Daily Study Hours Logged</div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.studyDaily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="hours" fill="#06b6d4" radius={[4, 4, 0, 0]} name="Hours" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
