import React, { useEffect, useState } from 'react';
import { GraduationCap, Lock, User, ShieldCheck, UserPlus, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const STREAM_OPTIONS = [
  {
    code: 'CS',
    label: 'GATE CS — Computer Science & IT',
    branch: 'Computer Science and Information Technology',
  },
  {
    code: 'XH-C2',
    label: 'GATE XH-C2 — Humanities & Social Sciences (English)',
    branch: 'Humanities & Social Sciences — English (XH-C2)',
  },
];

export default function AuthPage() {
  const { initialized, login, setupAccount, registerAccount } = useAuth();
  const [authTab, setAuthTab] = useState('login'); // 'login' | 'register'

  const [username, setUsername] = useState(initialized ? '' : 'Ankit');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState(initialized ? '' : 'Ankit Singh');
  const [paperCode, setPaperCode] = useState('CS');
  const [targetInstitute, setTargetInstitute] = useState(initialized ? '' : 'IIT Roorkee');
  const [targetMarks, setTargetMarks] = useState('70+ marks');
  const [dailyHours, setDailyHours] = useState('6');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isRegistering = !initialized || authTab === 'register';

  useEffect(() => {
    if (!initialized) {
      setUsername('Ankit');
      setFullName('Ankit Singh');
      setPaperCode('CS');
      setTargetInstitute('IIT Roorkee');
    }
  }, [initialized]);

  function applyPreset(preset) {
    if (preset === 'nitika') {
      setUsername('Nitika');
      setFullName('Nitika');
      setPaperCode('XH-C2');
      setTargetInstitute('IIT Delhi');
      setTargetMarks('70+ marks');
      setDailyHours('6');
    } else {
      setUsername('Ankit');
      setFullName('Ankit Singh');
      setPaperCode('CS');
      setTargetInstitute('IIT Roorkee');
      setTargetMarks('70+ marks');
      setDailyHours('6');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegistering) {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        const stream = STREAM_OPTIONS.find((s) => s.code === paperCode) || STREAM_OPTIONS[0];
        const payload = {
          username,
          password,
          fullName: fullName || username,
          gateYear: 2027,
          paperCode: stream.code,
          branch: stream.branch,
          targetMarks,
          targetInstitute: targetInstitute || 'IIT',
          dailyStudyTargetHours: Number(dailyHours) || 6,
        };
        if (!initialized) {
          await setupAccount(payload);
        } else {
          await registerAccount(payload);
        }
      } else {
        await login(username, password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 shadow-2xl">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">GATE 2027 Prep Platform</h1>
            <p className="text-xs text-slate-400">
              {!initialized
                ? 'First-Time Account Initialization'
                : authTab === 'register'
                ? 'Create Account (CS or XH-C2 English)'
                : 'Sign in to your preparation workspace'}
            </p>
          </div>
        </div>

        {initialized && (
          <div className="grid grid-cols-2 gap-2 mb-5 rounded-xl bg-slate-950 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setError('');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                authTab === 'login' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" /> Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setError('');
                if (!username) applyPreset('nitika');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                authTab === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" /> Create Account
            </button>
          </div>
        )}

        {!initialized && (
          <div className="mb-4 rounded-lg border border-indigo-500/30 bg-indigo-950/30 p-3 text-xs text-indigo-200 flex gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-400 mt-0.5" />
            <span>
              Configure your password to initialize the MongoDB account for <strong>Ankit (CS)</strong>. Passwords are
              hashed with bcrypt and never stored in plaintext.
            </span>
          </div>
        )}

        {initialized && authTab === 'register' && (
          <div className="mb-4 flex items-center gap-2 text-xs">
            <span className="text-slate-400">Quick fill:</span>
            <button
              type="button"
              onClick={() => applyPreset('nitika')}
              className="rounded-md border border-purple-500/40 bg-purple-500/10 px-2.5 py-1 text-purple-300 hover:bg-purple-500/20 font-medium"
            >
              Nitika (XH-C2 English)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('ankit')}
              className="rounded-md border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-indigo-300 hover:bg-indigo-500/20 font-medium"
            >
              Ankit (CS)
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Username</label>
            <div className="relative">
              <User className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                placeholder="e.g. Ankit or Nitika"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {isRegistering && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">GATE Paper Stream</label>
                <select
                  value={paperCode}
                  onChange={(e) => setPaperCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                >
                  {STREAM_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Target Institute</label>
                  <input
                    type="text"
                    value={targetInstitute}
                    onChange={(e) => setTargetInstitute(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Target Score</label>
                  <input
                    type="text"
                    value={targetMarks}
                    onChange={(e) => setTargetMarks(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Daily Study Target (hours)</label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="18"
                  value={dailyHours}
                  onChange={(e) => setDailyHours(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Min 6 characters"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {isRegistering && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Confirm Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            {submitting
              ? 'Please wait...'
              : !initialized
              ? 'Initialize Account & Enter'
              : authTab === 'register'
              ? 'Create Account & Enter'
              : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
