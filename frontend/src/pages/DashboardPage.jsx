import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Target, Award, CheckCircle2, Clock, BookOpen, FileCheck2, AlertCircle, RotateCcw } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { formatIST } from '../utils/formatters';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/dashboard')
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading Preparation Dashboard...</div>;
  }

  const { overview, subjectProgress, charts, recentActivity, paperCode } = data;

  const kpis = [
    { label: 'Syllabus Mastery', value: `${overview.overallSyllabusPct}%`, icon: BookOpen, color: 'text-indigo-500' },
    { label: 'PYQs Attempted', value: `${overview.attemptedPyqs} / ${overview.totalPyqs}`, icon: Target, color: 'text-blue-500' },
    { label: 'Solved Correct / Wrong', value: `${overview.solvedCorrect} / ${overview.solvedIncorrect}`, icon: CheckCircle2, color: 'text-emerald-500' },
    { label: 'Overall PYQ Accuracy', value: `${overview.overallAccuracy}%`, icon: Award, color: 'text-violet-500' },
    { label: 'Practice Sessions', value: overview.totalPracticeSessions, icon: RotateCcw, color: 'text-cyan-500' },
    { label: 'Tests Attempted', value: overview.totalTestsAttempted, icon: FileCheck2, color: 'text-amber-500' },
    { label: 'Best / Avg Test Score', value: overview.bestTestScore !== null ? `${overview.bestTestScore} / ${overview.avgTestScore}` : '—', icon: Award, color: 'text-emerald-400' },
    { label: 'Total Study Time', value: `${overview.totalStudyHours} hrs`, icon: Clock, color: 'text-rose-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            {paperCode === 'XH-C2' ? 'GATE XH-C2 (English) Dashboard' : 'GATE CS Preparation Dashboard'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live metrics computed from your MongoDB PYQ attempts, mock tests, syllabus, and study logs
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => navigate('/practice')}
            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-2 text-xs font-semibold"
          >
            Start Practice
          </button>
          <button
            type="button"
            onClick={() => navigate('/tests')}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Take a Test
          </button>
        </div>
      </div>

      {/* Overall Preparation KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500">{k.label}</span>
                <Icon className={`h-4 w-4 ${k.color}`} />
              </div>
              <div className="text-lg md:text-xl font-bold mt-1.5">{k.value}</div>
            </div>
          );
        })}
      </div>

      {/* Key Dynamic Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-bold mb-3">Subject-wise PYQ Accuracy (%)</div>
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

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-bold mb-3">Daily Questions Solved (Last 30 Days)</div>
          <div className="h-64">
            {charts.dailySolved.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Solve PYQs in Practice mode to populate daily activity.
              </div>
            ) : (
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
            )}
          </div>
        </div>
      </div>

      {/* Test Score Progression */}
      {charts.testProgression.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-bold mb-3">Test Score Progression</div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.testProgression}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="date_label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="marks_obtained" stroke="#10b981" strokeWidth={2.5} name="Marks" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Subject-wise Progress Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Subject-Wise Progress (Click any card for detailed analytics)
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {subjectProgress.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => navigate(`/analytics?subjectId=${s.id}`)}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-indigo-500 transition-colors space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-bold leading-snug">{s.name}</div>
                <span className="text-xs font-mono font-bold text-indigo-500">{s.accuracy}% acc</span>
              </div>

              <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div className="bg-indigo-600 h-full" style={{ width: `${Math.min(100, s.completion_pct)}%` }} />
              </div>

              <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Total PYQs: <strong className="text-slate-700 dark:text-slate-200">{s.total_pyqs}</strong></span>
                <span>Attempted: <strong className="text-slate-700 dark:text-slate-200">{s.attempted_pyqs}</strong></span>
                <span>Correct: <strong className="text-emerald-500">{s.correct_pyqs}</strong></span>
                <span>Incorrect: <strong className="text-rose-500">{s.incorrect_pyqs}</strong></span>
                <span>Unattempted: <strong>{s.unattempted_pyqs}</strong></span>
                <span>Syllabus: <strong className="text-indigo-500">{s.syllabus_pct}%</strong></span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Recent Activity Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="text-sm font-bold">Recently Solved Questions</div>
          {recentActivity.recentSolved.length === 0 ? (
            <div className="text-slate-500">No questions solved yet.</div>
          ) : (
            recentActivity.recentSolved.map((r) => (
              <div key={r.id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                <span className="truncate pr-2">
                  <strong className={r.is_correct === 1 ? 'text-emerald-500' : r.is_correct === 0 ? 'text-rose-500' : 'text-amber-500'}>
                    {r.is_correct === 1 ? '✓' : r.is_correct === 0 ? '✗' : '•'}
                  </strong>{' '}
                  {r.subject_name} ({r.year} Q.{r.original_q_no})
                </span>
                <span className="text-slate-400 shrink-0">{formatIST(r.attempted_at, false)}</span>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="text-sm font-bold">Recent Tests</div>
          {recentActivity.recentTests.length === 0 ? (
            <div className="text-slate-500">No tests submitted yet.</div>
          ) : (
            recentActivity.recentTests.map((t) => (
              <button
                key={t.attempt_id}
                type="button"
                onClick={() => navigate(`/tests/report/${t.attempt_id}`)}
                className="w-full flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0 hover:text-indigo-500"
              >
                <span className="truncate pr-2 font-medium">{t.title} (Att #{t.attempt_number})</span>
                <span className="font-mono shrink-0">{t.marks_obtained}/{t.total_marks} ({t.accuracy_pct}%)</span>
              </button>
            ))
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="text-sm font-bold flex items-center gap-1.5 text-rose-500">
            <AlertCircle className="h-4 w-4" /> Recent Mistakes
          </div>
          {recentActivity.recentMistakes.length === 0 ? (
            <div className="text-slate-500">No mistakes logged yet.</div>
          ) : (
            recentActivity.recentMistakes.map((m) => (
              <div key={m.id} className="py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                <div className="font-semibold">{m.subject_name} • {m.topic_name}</div>
                <div className="text-slate-500 truncate">{m.snippet}</div>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="text-sm font-bold">Recently Revised Questions</div>
          {recentActivity.recentRevised.length === 0 ? (
            <div className="text-slate-500">No revisions completed yet.</div>
          ) : (
            recentActivity.recentRevised.map((rv) => (
              <div key={rv.id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                <span>{rv.subject_name} • {rv.topic_name}</span>
                <span className="text-slate-400">{formatIST(rv.revised_at, false)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
