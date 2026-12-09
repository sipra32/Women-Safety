import { useState } from 'react';
import { AlertCircle, Lock, Shield, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { api } from '../lib/api.js';

const DEMO_ACCOUNTS = [
  {
    label: 'Woman User (Ananya)',
    role: 'SOS & Safety Profile',
    email: 'ananya@safeher.app',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    label: 'Verified Responder (Kavya)',
    role: 'Sakhi Rapid Response',
    email: 'kavya.responder@safeher.app',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    label: 'Pending Volunteer (Neha)',
    role: 'Awaiting Verification',
    email: 'neha.pending@safeher.app',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    label: 'Admin Coordinator (Priya)',
    role: 'Operations & KPIs',
    email: 'admin@safeher.app',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
];

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [loginEmail, setLoginEmail] = useState('ananya@safeher.app');
  const [loginPassword, setLoginPassword] = useState('SafeHer@123');

  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'woman',
    city: 'Bengaluru',
    responderType: 'volunteer',
    organization: 'Community Safety Network',
    idDocumentRef: '',
    skills: 'Crisis Support, First Aid',
  });

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.login({ email: loginEmail, password: loginPassword });
      onAuthenticated(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoSignIn(email) {
    setError('');
    setLoading(true);
    try {
      const data = await api.login({ email, password: 'SafeHer@123' });
      onAuthenticated(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.register(regForm);
      onAuthenticated(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-white to-indigo-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left Hero */}
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-100/70 px-3.5 py-1.5 text-xs font-semibold text-rose-700">
            <Shield className="h-4 w-4" /> Women Safety & Emergency Assistance Platform
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
            Instant SOS. Real-Time Location. Coordinated Response.
          </h1>
          <p className="text-base leading-relaxed text-slate-600">
            SafeHer connects women in distress with verified nearby responders, support teams, safe zones, and trusted emergency contacts in seconds.
          </p>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">1-Click SOS</h3>
              <p className="mt-1 text-xs text-slate-600">Panic-friendly dispatch with live GPS streaming & silent alert support.</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                <UserCheck className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">Verified Network</h3>
              <p className="mt-1 text-xs text-slate-600">Admin-vetted volunteers & rapid support teams with live ETA tracking.</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">Encrypted Profile</h3>
              <p className="mt-1 text-xs text-slate-600">AES-256-GCM encrypted medical notes, home address & role-based access.</p>
            </div>
          </div>

          {/* 1-Click Demo Access */}
          <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Users className="h-4 w-4 text-rose-600" /> Quick Role Demo Access
              </h2>
              <span className="text-[11px] font-medium text-slate-500">Password: SafeHer@123</span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoSignIn(acc.email)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition hover:shadow-sm disabled:opacity-60 ${acc.badge}`}
                >
                  <span className="text-xs font-bold">{acc.label}</span>
                  <span className="text-[11px] opacity-80">{acc.role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8 lg:col-span-6">
          <div className="mb-6 flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-200"
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-200"
                  placeholder="••••••••"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign In to SafeHer'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Register As
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRegForm({ ...regForm, role: 'woman' })}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      regForm.role === 'woman'
                        ? 'border-rose-500 bg-rose-50 text-rose-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Woman / User
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegForm({ ...regForm, role: 'volunteer' })}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      regForm.role === 'volunteer'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Volunteer / Support Team
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Full Name</label>
                  <input
                    type="text"
                    required
                    value={regForm.name}
                    onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    placeholder="Full Name"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    placeholder="+91 98..."
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
                  <input
                    type="email"
                    required
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    placeholder="email@example.com"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    placeholder="Min 6 characters"
                  />
                </div>
              </div>

              {regForm.role === 'volunteer' && (
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Responder Type</label>
                      <select
                        value={regForm.responderType}
                        onChange={(e) => setRegForm({ ...regForm, responderType: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value="volunteer">Verified Volunteer</option>
                        <option value="support_team">Support Team Unit</option>
                        <option value="authority_liaison">Authority Liaison</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Gov / Org ID Ref</label>
                      <input
                        type="text"
                        required
                        value={regForm.idDocumentRef}
                        onChange={(e) => setRegForm({ ...regForm, idDocumentRef: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                        placeholder="GOV-ID-XXXX"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Organization & Skills</label>
                    <input
                      type="text"
                      value={regForm.organization}
                      onChange={(e) => setRegForm({ ...regForm, organization: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      placeholder="Organization Name"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {loading ? 'Creating Account...' : 'Create SafeHer Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
