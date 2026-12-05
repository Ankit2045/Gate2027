import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Users,
  UserPlus,
  UserMinus,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Target,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import { formatIST } from '../utils/formatters';

export default function FriendProgressPage() {
  const [directory, setDirectory] = useState({ me: null, myFull: null, friends: [], discoverable: [] });
  const [selectedFriendId, setSelectedFriendId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  async function loadDirectory(preferId = null) {
    setLoading(true);
    try {
      const res = await apiFetch('/friends');
      setDirectory(res);
      const nextId = preferId || selectedFriendId || res.friends?.[0]?.id || null;
      if (nextId && res.friends.some((f) => f.id === nextId)) {
        setSelectedFriendId(nextId);
      } else {
        setSelectedFriendId(res.friends?.[0]?.id || null);
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDirectory();
  }, []);

  useEffect(() => {
    if (!selectedFriendId) {
      setDetail(null);
      return;
    }
    setDetailLoading(true);
    apiFetch(`/friends/${selectedFriendId}/progress`)
      .then(setDetail)
      .catch((e) => setErr(e.message))
      .finally(() => setDetailLoading(false));
  }, [selectedFriendId]);

  async function handleConnect(usernameToAdd) {
    const uname = (usernameToAdd || usernameInput).trim();
    if (!uname) return;
    setErr('');
    setMsg('');
    try {
      const res = await apiFetch('/friends/connect', {
        method: 'POST',
        body: JSON.stringify({ username: uname }),
      });
      setUsernameInput('');
      setMsg(`Connected with @${res.friend.username} (${res.friend.paper_code})!`);
      await loadDirectory(res.friend.id);
    } catch (e) {
      setErr(e.message);
    }
  }

  async function handleDisconnect(friendId) {
    setErr('');
    setMsg('');
    await apiFetch(`/friends/${friendId}`, { method: 'DELETE' });
    setMsg('Friend connection removed.');
    await loadDirectory();
  }

  // Merge My vs Friend daily solved (last 14 active days) & daily study hours for side-by-side comparison charts
  const dailySolvedCompare = useMemo(() => {
    if (!detail) return [];
    const map = new Map();
    for (const d of detail.myComparison?.dailySolved || []) {
      map.set(d.day, { day: d.day.slice(5), fullDay: d.day, me: d.attempted || 0, friend: 0 });
    }
    for (const d of detail.charts?.dailySolved || []) {
      const prev = map.get(d.day) || { day: d.day.slice(5), fullDay: d.day, me: 0, friend: 0 };
      prev.friend = d.attempted || 0;
      map.set(d.day, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => a.fullDay.localeCompare(b.fullDay))
      .slice(-14);
  }, [detail]);

  const studyCompare = useMemo(() => {
    if (!detail) return [];
    const map = new Map();
    for (const d of detail.myComparison?.studyDaily || []) {
      map.set(d.day, { day: d.day.slice(5), fullDay: d.day, me: d.hours || 0, friend: 0 });
    }
    for (const d of detail.charts?.studyDaily || []) {
      const prev = map.get(d.day) || { day: d.day.slice(5), fullDay: d.day, me: 0, friend: 0 };
      prev.friend = d.hours || 0;
      map.set(d.day, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => a.fullDay.localeCompare(b.fullDay))
      .slice(-14);
  }, [detail]);

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading Friend Progress...</div>;
  }

  const { me, friends, discoverable } = directory;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-500" /> Study Partners & Friend Progress
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track consistency, syllabus completion, PYQ accuracy, and study hours together across CS & XH-C2
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleConnect();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
            placeholder="Connect @username (e.g. Nitika)"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs w-56"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-1.5 text-xs font-semibold"
          >
            <UserPlus className="h-3.5 w-3.5" /> Connect
          </button>
        </form>
      </div>

      {msg && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-500">{msg}</div>}
      {err && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">{err}</div>}

      {/* Discoverable Partners on Platform */}
      {discoverable.length > 0 && (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <Sparkles className="h-4 w-4 text-indigo-500 shrink-0" />
            <span>
              Available study partner(s) on this platform:
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {discoverable.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => handleConnect(u.username)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold hover:bg-indigo-600 hover:text-white transition-colors"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Connect @{u.username} ({u.paper_code})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Connected Friends Selector */}
      {friends.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <Users className="h-8 w-8 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold">No study friends connected yet</div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Once your friend creates an account (for example <strong>Nitika</strong> with paper stream <strong>XH-C2</strong>), connect by username above to view her live progress and compare daily study consistency!
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {friends.map((f) => {
              const active = f.id === selectedFriendId;
              return (
                <div
                  key={f.id}
                  onClick={() => setSelectedFriendId(f.id)}
                  className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                    active
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-500/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">{f.full_name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-500">
                          {f.paper_code}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        @{f.username} • Target: {f.target_institute || 'IIT'} ({f.target_marks || '70+'})
                      </div>
                    </div>
                    <button
                      type="button"
                      title="Remove friend"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDisconnect(f.id);
                      }}
                      className="text-slate-400 hover:text-rose-500 p-1"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] border-t border-slate-200/70 dark:border-slate-800 pt-2.5">
                    <div>
                      <div className="text-slate-500">PYQs Solved</div>
                      <div className="font-bold">
                        {f.overview.solvedCorrect !== null ? `${f.overview.solvedCorrect}/${f.overview.totalPyqs}` : 'Private'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Accuracy</div>
                      <div className="font-bold text-emerald-500">
                        {f.overview.overallAccuracy !== null ? `${f.overview.overallAccuracy}%` : 'Private'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Study Hrs</div>
                      <div className="font-bold text-indigo-500">
                        {f.overview.totalStudyHours !== null ? `${f.overview.totalStudyHours}h` : 'Private'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {detailLoading || !detail ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
              Loading {friends.find((x) => x.id === selectedFriendId)?.full_name}'s progress...
            </div>
          ) : (
            <div className="space-y-5">
              {/* Side-by-side Head-to-Head Comparison Cards */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-sm font-bold">
                      Head-to-Head Comparison: {me?.full_name} ({me?.paper_code}) vs {detail.friend.full_name} ({detail.friend.paper_code})
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Daily study goal: You ({me?.daily_study_target_hours}h/day) • {detail.friend.full_name} ({detail.friend.daily_study_target_hours}h/day)
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  {[
                    {
                      label: 'Syllabus Mastery',
                      icon: BookOpen,
                      mine: `${detail.myComparison.overview.overallSyllabusPct}%`,
                      theirs: detail.privacy.share_progress ? `${detail.overview.overallSyllabusPct}%` : 'Hidden',
                    },
                    {
                      label: 'PYQs Attempted',
                      icon: Target,
                      mine: `${detail.myComparison.overview.attemptedPyqs} / ${detail.myComparison.overview.totalPyqs}`,
                      theirs: detail.privacy.share_progress ? `${detail.overview.attemptedPyqs} / ${detail.overview.totalPyqs}` : 'Hidden',
                    },
                    {
                      label: 'PYQ Accuracy',
                      icon: CheckCircle2,
                      mine: `${detail.myComparison.overview.overallAccuracy}%`,
                      theirs: detail.privacy.share_progress ? `${detail.overview.overallAccuracy}%` : 'Hidden',
                    },
                    {
                      label: 'Tests / Best Score',
                      icon: Award,
                      mine: `${detail.myComparison.overview.totalTestsAttempted} (${detail.myComparison.overview.bestTestScore ?? '—'})`,
                      theirs: detail.privacy.share_tests
                        ? `${detail.overview.totalTestsAttempted} (${detail.overview.bestTestScore ?? '—'})`
                        : 'Hidden',
                    },
                    {
                      label: 'Study Hours Logged',
                      icon: Clock,
                      mine: `${detail.myComparison.overview.totalStudyHours} hrs`,
                      theirs: detail.privacy.share_study_logs ? `${detail.overview.totalStudyHours} hrs` : 'Hidden',
                    },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2">
                      <div className="flex items-center gap-1.5 text-slate-500 font-medium">
                        <item.icon className="h-3.5 w-3.5 text-indigo-500" />
                        <span>{item.label}</span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-[11px] text-slate-500">You</span>
                        <span className="font-bold text-indigo-500">{item.mine}</span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-[11px] text-slate-500">{detail.friend.username}</span>
                        <span className="font-bold text-emerald-500">{item.theirs}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Comparison Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <h3 className="text-sm font-bold mb-3">Daily PYQs Attempted (You vs {detail.friend.username})</h3>
                  {!detail.privacy.share_progress ? (
                    <div className="h-52 flex items-center justify-center gap-2 text-xs text-slate-500">
                      <ShieldAlert className="h-4 w-4" /> Progress sharing disabled in {detail.friend.username}'s settings.
                    </div>
                  ) : dailySolvedCompare.length === 0 ? (
                    <div className="h-52 flex items-center justify-center text-xs text-slate-500">No recent practice attempts logged yet.</div>
                  ) : (
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dailySolvedCompare}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                          <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="me" name={`You (${me?.username})`} fill="#6366f1" radius={[3, 3, 0, 0]} />
                          <Bar dataKey="friend" name={detail.friend.username} fill="#10b981" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <h3 className="text-sm font-bold mb-3">Daily Study Hours (You vs {detail.friend.username})</h3>
                  {!detail.privacy.share_study_logs ? (
                    <div className="h-52 flex items-center justify-center gap-2 text-xs text-slate-500">
                      <ShieldAlert className="h-4 w-4" /> Study log sharing disabled in {detail.friend.username}'s settings.
                    </div>
                  ) : studyCompare.length === 0 ? (
                    <div className="h-52 flex items-center justify-center text-xs text-slate-500">No study logs recorded yet.</div>
                  ) : (
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={studyCompare}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                          <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="me" name={`You (${me?.username})`} fill="#6366f1" radius={[3, 3, 0, 0]} />
                          <Bar dataKey="friend" name={detail.friend.username} fill="#10b981" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* Friend's Subject-wise Breakdown */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">
                    {detail.friend.full_name}'s {detail.friend.paper_code} Subject-Wise Progress
                  </h3>
                  <span className="text-xs text-slate-500">{detail.subjectProgress.length} subjects</span>
                </div>

                {!detail.privacy.share_progress ? (
                  <div className="text-xs text-slate-500 flex items-center gap-2 py-4">
                    <ShieldAlert className="h-4 w-4" /> Subject progress is hidden by privacy settings.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {detail.subjectProgress.map((s) => (
                      <div key={s.id} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold leading-snug">{s.name}</span>
                          <span className="font-mono text-indigo-500 shrink-0">{s.syllabus_pct}% syl</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-500">
                          <span>Attempted: {s.attempted_pyqs}/{s.total_pyqs}</span>
                          <span>Correct: {s.correct_pyqs} ({s.accuracy}%)</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${s.completion_pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Friend's Recent Solved & Tests */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <h3 className="text-sm font-bold">Recent PYQs Solved by {detail.friend.username}</h3>
                  {!detail.privacy.share_progress ? (
                    <div className="text-slate-500">Hidden by privacy settings.</div>
                  ) : detail.recentActivity.recentSolved.length === 0 ? (
                    <div className="text-slate-500">No PYQs solved yet.</div>
                  ) : (
                    detail.recentActivity.recentSolved.map((item) => (
                      <div key={item.id} className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                        <div className="min-w-0 pr-2">
                          <div className="font-medium truncate">{item.subject_name} • {item.topic_name}</div>
                          <div className="text-[11px] text-slate-500">{item.question_uid} • {formatIST(item.attempted_at)}</div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded font-semibold shrink-0 ${
                            item.is_correct === 1
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : item.is_correct === 0
                              ? 'bg-rose-500/15 text-rose-500'
                              : 'bg-slate-500/15 text-slate-400'
                          }`}
                        >
                          {item.is_correct === 1 ? 'Correct' : item.is_correct === 0 ? 'Incorrect' : 'Recorded'}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <h3 className="text-sm font-bold">Recent Tests by {detail.friend.username}</h3>
                  {!detail.privacy.share_tests ? (
                    <div className="text-slate-500">Hidden by privacy settings.</div>
                  ) : detail.recentActivity.recentTests.length === 0 ? (
                    <div className="text-slate-500">No tests submitted yet.</div>
                  ) : (
                    detail.recentActivity.recentTests.map((t) => (
                      <div key={t.attempt_id} className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                        <div className="min-w-0 pr-2">
                          <div className="font-medium truncate">{t.title} (#{t.attempt_number})</div>
                          <div className="text-[11px] text-slate-500">{formatIST(t.generated_at)}</div>
                        </div>
                        <span className="font-mono font-bold text-indigo-500 shrink-0">
                          {t.marks_obtained} / {t.total_marks} ({t.accuracy_pct}%)
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
