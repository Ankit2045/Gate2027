import React, { useEffect, useState } from 'react';
import { Save, UserCheck } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { formatIST } from '../utils/formatters';

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [savedMsg, setSavedMsg] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/profile')
      .then((res) => setProfile(res.profile))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSavedMsg('');
    const res = await apiFetch('/profile', {
      method: 'PUT',
      body: JSON.stringify({
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        gate_year: Number(profile.gate_year),
        paper_code: profile.paper_code,
        branch: profile.branch,
        target_marks: profile.target_marks,
        target_institute: profile.target_institute,
        daily_study_target_hours: Number(profile.daily_study_target_hours),
        prep_start_date: String(profile.prep_start_date).slice(0, 10),
      }),
    });
    setProfile((p) => ({ ...p, ...res.profile }));
    setSavedMsg('Profile updated successfully.');
  }

  if (loading || !profile) return <div className="p-10 text-center text-sm text-slate-500">Loading profile...</div>;

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Candidate Profile</h1>
        <p className="text-xs text-slate-500">Manage your GATE CS 2027 goals and preparation metadata</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-slate-500">Username</div>
          <div className="text-base font-bold mt-0.5">@{profile.username}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-slate-500">Total Study Hours Logged</div>
          <div className="text-base font-bold mt-0.5 text-indigo-500">{profile.total_study_hours} hrs</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-slate-500">Account Created</div>
          <div className="text-sm font-semibold mt-1">{formatIST(profile.account_created_at, false)}</div>
        </div>
      </div>

      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
        {savedMsg && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-emerald-500 flex items-center gap-2">
            <UserCheck className="h-4 w-4" /> {savedMsg}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block mb-1 text-slate-500 font-medium">Full Name</label>
            <input
              type="text"
              value={profile.full_name || ''}
              onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500 font-medium">Profile Picture URL (optional)</label>
            <input
              type="text"
              value={profile.avatar_url || ''}
              onChange={(e) => setProfile({ ...profile, avatar_url: e.target.value })}
              placeholder="https://..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500 font-medium">GATE Exam Year</label>
            <input
              type="number"
              value={profile.gate_year || 2027}
              onChange={(e) => setProfile({ ...profile, gate_year: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500 font-medium">GATE Paper Stream</label>
            <select
              value={profile.paper_code || 'CS'}
              onChange={(e) => {
                const code = e.target.value;
                setProfile({
                  ...profile,
                  paper_code: code,
                  branch:
                    code === 'XH-C2'
                      ? 'Humanities & Social Sciences — English (XH-C2)'
                      : 'Computer Science and Information Technology',
                });
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="CS">CS — Computer Science & IT</option>
              <option value="XH-C2">XH-C2 — Humanities & Social Sciences (English)</option>
            </select>
          </div>
          <div>
            <label className="block mb-1 text-slate-500 font-medium">Branch</label>
            <input
              type="text"
              value={profile.branch || ''}
              onChange={(e) => setProfile({ ...profile, branch: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500 font-medium">Target Score / Marks</label>
            <input
              type="text"
              value={profile.target_marks || ''}
              onChange={(e) => setProfile({ ...profile, target_marks: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500 font-medium">Target Institute</label>
            <input
              type="text"
              value={profile.target_institute || ''}
              onChange={(e) => setProfile({ ...profile, target_institute: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500 font-medium">Daily Study Target (hours)</label>
            <input
              type="number"
              step="0.5"
              value={profile.daily_study_target_hours || 6}
              onChange={(e) => setProfile({ ...profile, daily_study_target_hours: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block mb-1 text-slate-500 font-medium">Preparation Start Date</label>
            <input
              type="date"
              value={String(profile.prep_start_date || '').slice(0, 10)}
              onChange={(e) => setProfile({ ...profile, prep_start_date: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-xs font-semibold">
          <Save className="h-4 w-4" /> Save Profile
        </button>
      </form>
    </div>
  );
}
