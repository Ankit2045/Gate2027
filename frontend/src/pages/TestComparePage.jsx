import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, TrendingUp, TrendingDown, CheckCircle2, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { apiFetch } from '../utils/api';
import { formatDurationSeconds, formatIST } from '../utils/formatters';

export default function TestComparePage() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch(`/tests/${testId}/compare`)
      .then(setData)
      .catch((err) => alert(err.message))
      .finally(() => setLoading(false));
  }, [testId]);

  if (loading || !data) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading attempt comparison...</div>;
  }

  const { attempts, comparison } = data;
  const chartData = attempts.map((a) => ({
    name: `Attempt ${a.attempt_number}`,
    marks: Number(a.marks_obtained),
    accuracy: Number(a.accuracy_pct),
  }));

  return (
    <div className="space-y-6">
      <div>
        <button
          type="button"
          onClick={() => navigate('/tests')}
          className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Tests
        </button>
        <h1 className="text-xl font-bold">Attempt History & Progression Comparison</h1>
        <p className="text-xs text-slate-500">Comparing {attempts.length} attempts for this test</p>
      </div>

      {comparison && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500">Score Improvement (First → Latest)</div>
            <div className={`text-2xl font-bold ${comparison.scoreImprovement >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
              {comparison.scoreImprovement >= 0 ? '+' : ''}
              {comparison.scoreImprovement} marks
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500">Accuracy Improvement</div>
            <div className={`text-2xl font-bold ${comparison.accuracyImprovement >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
              {comparison.accuracyImprovement >= 0 ? '+' : ''}
              {comparison.accuracyImprovement}%
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500">Time Change</div>
            <div className="text-2xl font-bold">
              {comparison.timeImprovementSeconds >= 0 ? `${formatDurationSeconds(comparison.timeImprovementSeconds)} faster` : `${formatDurationSeconds(-comparison.timeImprovementSeconds)} slower`}
            </div>
          </div>
        </div>
      )}

      {/* Score Progression Chart */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="text-sm font-bold mb-3">Score & Accuracy Progression Across Attempts</div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="marks" stroke="#6366f1" strokeWidth={2.5} name="Marks Obtained" />
              <Line type="monotone" dataKey="accuracy" stroke="#10b981" strokeWidth={2} name="Accuracy (%)" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Subjects Improved vs Weakened */}
      {comparison && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="font-bold text-sm flex items-center gap-1.5 text-emerald-500">
              <TrendingUp className="h-4 w-4" /> Subjects Improved
            </div>
            {comparison.subjectsImproved.length === 0 ? (
              <div className="text-slate-500">No subjects improved yet.</div>
            ) : (
              comparison.subjectsImproved.map((s) => (
                <div key={s.subject} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span>{s.subject}</span>
                  <span className="font-mono text-emerald-500">+{s.delta} ({s.from} → {s.to})</span>
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="font-bold text-sm flex items-center gap-1.5 text-rose-500">
              <TrendingDown className="h-4 w-4" /> Subjects Weakened
            </div>
            {comparison.subjectsWeakened.length === 0 ? (
              <div className="text-slate-500">No subjects weakened.</div>
            ) : (
              comparison.subjectsWeakened.map((s) => (
                <div key={s.subject} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span>{s.subject}</span>
                  <span className="font-mono text-rose-500">{s.delta} ({s.from} → {s.to})</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Question-level progression */}
      {comparison && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="font-bold text-sm flex items-center gap-1.5 text-emerald-500">
              <CheckCircle2 className="h-4 w-4" /> Fixed Questions (Wrong → Right) ({comparison.improvedQuestions.length})
            </div>
            {comparison.improvedQuestions.map((q) => (
              <div key={q.question_id} className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="font-semibold">{q.subject_name} • Q.{q.original_q_no}</div>
                <div className="text-slate-500 truncate">{q.snippet}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="font-bold text-sm flex items-center gap-1.5 text-amber-500">
              <AlertTriangle className="h-4 w-4" /> Repeatedly Incorrect ({comparison.repeatedlyIncorrect.length})
            </div>
            {comparison.repeatedlyIncorrect.map((q) => (
              <div key={q.question_id} className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="font-semibold">{q.subject_name} • Q.{q.original_q_no} (Wrong {q.wrong_count}x)</div>
                <div className="text-slate-500 truncate">{q.snippet}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Attempts table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto">
        <div className="text-sm font-bold mb-2">Attempt Breakdown</div>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
              <th className="py-2">Attempt</th>
              <th className="py-2">Date</th>
              <th className="py-2">Score</th>
              <th className="py-2">Accuracy</th>
              <th className="py-2">Time</th>
              <th className="py-2">Report</th>
            </tr>
          </thead>
          <tbody>
            {attempts.map((a) => (
              <tr key={a.attempt_id} className="border-b border-slate-100 dark:border-slate-800">
                <td className="py-2 font-bold">Attempt {a.attempt_number}</td>
                <td className="py-2">{formatIST(a.submitted_at)}</td>
                <td className="py-2 font-mono">{a.marks_obtained} / {a.total_marks}</td>
                <td className="py-2">{a.accuracy_pct}%</td>
                <td className="py-2 font-mono">{formatDurationSeconds(a.time_taken_seconds)}</td>
                <td className="py-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/tests/report/${a.attempt_id}`)}
                    className="text-indigo-500 hover:underline font-semibold"
                  >
                    Open Report
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
