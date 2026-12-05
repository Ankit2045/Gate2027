import React, { useEffect, useState } from 'react';
import { Sun, Moon, Shield, KeyRound, Users } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { useTheme } from '../context/ThemeContext';

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const [profile, setProfile] = useState(null);
  const [intervals, setIntervals] = useState('1, 3, 7, 14');
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    apiFetch('/profile').then((res) => {
      setProfile(res.profile);
      const raw = res.profile.default_revision_intervals_json;
      const arr = typeof raw === 'string' ? JSON.parse(raw) : raw || [1, 3, 7, 14];
      setIntervals(arr.join(', '));
    });
  }, []);

  async function saveIntervals(e) {
    e.preventDefault();
    setMsg('');
    const parsed = intervals
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => n > 0);
    await apiFetch('/profile/settings', {
      method: 'PUT',
      body: JSON.stringify({ default_revision_intervals: parsed }),
    });
    setMsg('Spaced-revision intervals updated.');
  }

  async function savePrivacy(key, val) {
    await apiFetch('/profile', {
      method: 'PUT',
      body: JSON.stringify({ [key]: val }),
    });
    setProfile((p) => ({ ...p, [key]: val ? 1 : 0 }));
    setMsg('Privacy preferences saved.');
  }

  async function changePassword(e) {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(pwForm),
      });
      setPwForm({ currentPassword: '', newPassword: '' });
      setMsg('Password updated successfully.');
    } catch (error) {
      setErr(error.message);
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Platform Settings</h1>
        <p className="text-xs text-slate-500">Appearance, spaced-revision schedule, security, and future friend privacy</p>
      </div>

      {msg && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-500">{msg}</div>}
      {err && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">{err}</div>}

      {/* Appearance */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between">
        <div>
          <div className="text-sm font-bold">Theme Mode</div>
          <div className="text-xs text-slate-500">Switch between Dark and Light appearance (display timezone: Asia/Kolkata)</div>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
          {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
        </button>
      </div>

      {/* Spaced Repetition */}
      <form onSubmit={saveIntervals} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
        <div className="text-sm font-bold">Spaced-Revision Reminder Intervals (days)</div>
        <div className="flex gap-2">
          <input
            type="text"
            value={intervals}
            onChange={(e) => setIntervals(e.target.value)}
            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
          />
          <button type="submit" className="rounded-lg bg-indigo-600 text-white px-4 py-2 font-semibold">
            Save Intervals
          </button>
        </div>
      </form>

      {/* Future Friend Privacy */}
      {profile && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Users className="h-4 w-4 text-indigo-500" /> Future Friend Sharing Privacy Controls
          </div>
          <p className="text-slate-500">Friends will only see data you explicitly allow below when the social module is enabled.</p>
          {[
            { key: 'privacy_share_progress', label: 'Share subject completion & PYQ accuracy with friends' },
            { key: 'privacy_share_tests', label: 'Share test scores & weekly leaderboard metrics with friends' },
            { key: 'privacy_share_study_logs', label: 'Share study consistency & daily study hours with friends' },
          ].map((item) => (
            <label key={item.key} className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean(profile[item.key])}
                onChange={(e) => savePrivacy(item.key, e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>
          ))}
        </div>
      )}

      {/* Password Change */}
      <form onSubmit={changePassword} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
        <div className="flex items-center gap-2 text-sm font-bold">
          <KeyRound className="h-4 w-4 text-indigo-500" /> Change Password
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="password"
            placeholder="Current password"
            required
            value={pwForm.currentPassword}
            onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
          />
          <input
            type="password"
            placeholder="New password (min 6 chars)"
            required
            value={pwForm.newPassword}
            onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
          />
        </div>
        <button type="submit" className="rounded-lg bg-slate-800 dark:bg-slate-700 text-white px-4 py-2 font-semibold">
          Update Password
        </button>
      </form>

      {/* Backup Info */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-xs">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Shield className="h-4 w-4 text-emerald-500" /> Database Backup & Restore
        </div>
        <p className="text-slate-500">
          Run <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">./database/backup.sh</code> to create a timestamped compressed MongoDB archive dump (<code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">.archive.gz</code>) in <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">database/backups/</code>, and <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">./database/restore.sh &lt;file&gt;</code> to restore.
        </p>
      </div>
    </div>
  );
}
