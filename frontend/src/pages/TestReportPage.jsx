import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, MinusCircle, Flag } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { apiFetch } from '../utils/api';
import { formatDurationSeconds, formatIST } from '../utils/formatters';
import { DiagramViewer } from '../components/QuestionParts';

export default function TestReportPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch(`/tests/reports/${attemptId}`)
      .then(setData)
      .catch((err) => alert(err.message))
      .finally(() => setLoading(false));
  }, [attemptId]);

  if (loading || !data) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading test report...</div>;
  }

  const { report, questions } = data;
  const subjectBreakdown =
    typeof report.subject_breakdown_json === 'string'
      ? JSON.parse(report.subject_breakdown_json)
      : report.subject_breakdown_json || [];
  const topicBreakdown =
    typeof report.topic_breakdown_json === 'string'
      ? JSON.parse(report.topic_breakdown_json)
      : report.topic_breakdown_json || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => navigate('/tests')}
            className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Tests
          </button>
          <h1 className="text-xl font-bold">
            {report.title} — Attempt {report.attempt_number} Report
          </h1>
          <p className="text-xs text-slate-500">
            Started: {formatIST(report.started_at)} • Submitted: {formatIST(report.submitted_at)} • Time Taken:{' '}
            {formatDurationSeconds(report.time_taken_seconds)}
          </p>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] text-slate-500">Marks Obtained</div>
          <div className="text-xl font-bold text-indigo-600 dark:text-indigo-400">
            {report.marks_obtained} / {report.total_marks}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] text-slate-500">Accuracy</div>
          <div className="text-xl font-bold">{report.accuracy_pct}%</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] text-slate-500">Correct</div>
          <div className="text-xl font-bold text-emerald-500">{report.correct_count}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] text-slate-500">Incorrect</div>
          <div className="text-xl font-bold text-rose-500">{report.incorrect_count}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] text-slate-500">Unattempted</div>
          <div className="text-xl font-bold text-slate-400">{report.unattempted_count}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] text-slate-500">Negative Marks</div>
          <div className="text-xl font-bold text-rose-400">-{report.negative_marks_deducted}</div>
        </div>
      </div>

      {/* Subject-wise Marks Chart & Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-bold mb-3">Subject-wise Marks Obtained</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
                <XAxis dataKey="subject" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={60} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="marks_obtained" fill="#6366f1" radius={[4, 4, 0, 0]} name="Marks Obtained" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto">
          <div className="text-sm font-bold mb-3">Subject-wise Performance</div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                <th className="py-2">Subject</th>
                <th className="py-2">Marks</th>
                <th className="py-2">C / I / U</th>
                <th className="py-2">Accuracy</th>
                <th className="py-2">Time</th>
              </tr>
            </thead>
            <tbody>
              {subjectBreakdown.map((s) => (
                <tr key={s.subject} className="border-b border-slate-100 dark:border-slate-800/70">
                  <td className="py-2 font-medium">{s.subject}</td>
                  <td className="py-2 font-mono">{s.marks_obtained} / {s.total_marks}</td>
                  <td className="py-2">{s.correct} / {s.incorrect} / {s.unattempted}</td>
                  <td className="py-2">{s.accuracy_pct}%</td>
                  <td className="py-2 font-mono">{formatDurationSeconds(s.time_seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Topic-wise Breakdown */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto">
        <div className="text-sm font-bold mb-3">Topic-wise Performance</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {topicBreakdown.map((t) => (
            <div key={`${t.subject}-${t.topic}`} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex justify-between items-center">
              <div>
                <div className="font-semibold">{t.topic}</div>
                <div className="text-[11px] text-slate-500">{t.subject}</div>
              </div>
              <div className="text-right font-mono">
                <div className="font-bold">{t.marks_obtained} / {t.total_marks}</div>
                <div className="text-[11px] text-slate-500">{t.accuracy_pct}% acc</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Question-by-question Solution Review */}
      <div className="space-y-3">
        <div className="text-sm font-bold">Question-by-Question Review ({questions.length})</div>
        {questions.map((q) => (
          <div key={q.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold">Q.{q.question_order}</span>
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{q.question_type}</span>
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{q.subject_name} • {q.topic_name}</span>
                {(q.palette_state === 'marked_review' || q.palette_state === 'answered_marked_review') && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-500/15 text-purple-400">
                    <Flag className="h-3 w-3" /> Marked for Review
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 font-mono">
                <span>Time: {q.time_spent_seconds || 0}s</span>
                {q.is_correct === 1 ? (
                  <span className="inline-flex items-center gap-1 text-emerald-500 font-bold">
                    <CheckCircle2 className="h-4 w-4" /> +{q.marks_obtained}
                  </span>
                ) : q.is_correct === 0 ? (
                  <span className="inline-flex items-center gap-1 text-rose-500 font-bold">
                    <XCircle className="h-4 w-4" /> {q.marks_obtained}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <MinusCircle className="h-4 w-4" /> 0
                  </span>
                )}
              </div>
            </div>

            <div className="text-sm whitespace-pre-wrap">{q.question_text}</div>
            <DiagramViewer diagramRef={q.diagram_ref} questionUid={q.question_uid} />

            <div className="flex flex-wrap gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 font-mono">
              <span>Your Answer: <strong>{q.selected_answer || 'Unattempted'}</strong></span>
              <span>
                Official Key:{' '}
                <strong className="text-emerald-500">
                  {q.answer_status === 'VERIFIED_OFFICIAL' ? q.correct_answer : 'NOT_AVAILABLE'}
                </strong>
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
