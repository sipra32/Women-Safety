import { useEffect, useState } from 'react';
import { LogOut, Radio, Shield } from 'lucide-react';
import AdminDashboard from './components/AdminDashboard.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import LiveTrackerView from './components/LiveTrackerView.jsx';
import VolunteerDashboard from './components/VolunteerDashboard.jsx';
import WomanDashboard from './components/WomanDashboard.jsx';
import { api, getToken, setToken, subscribeEvents } from './lib/api.js';

function getShareTokenFromHash() {
  const hash = window.location.hash || '';
  if (hash.startsWith('#track/')) {
    return hash.slice('#track/'.length).trim();
  }
  return '';
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);
  const [sseEvent, setSseEvent] = useState(null);
  const [trackerToken, setTrackerToken] = useState(getShareTokenFromHash);

  useEffect(() => {
    const onHashChange = () => setTrackerToken(getShareTokenFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setToken(''))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!user || !token) {
      setSseConnected(false);
      return;
    }
    const unsub = subscribeEvents({
      token,
      onEvent: (name, payload) => {
        if (name === 'connected') {
          setSseConnected(true);
          return;
        }
        setSseEvent({ name, payload, ts: Date.now() });
      },
    });
    return () => {
      setSseConnected(false);
      unsub();
    };
  }, [user?.id]);

  function handleAuthenticated({ token, user: authUser }) {
    setToken(token);
    setUser(authUser);
  }

  function handleLogout() {
    setToken('');
    setUser(null);
    setSseEvent(null);
  }

  function openTracker(shareToken) {
    window.location.hash = `#track/${shareToken}`;
    setTrackerToken(shareToken);
  }

  function closeTracker() {
    window.location.hash = '';
    setTrackerToken('');
  }

  if (trackerToken) {
    return <LiveTrackerView shareToken={trackerToken} onBack={closeTracker} />;
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-semibold text-slate-600">
        Loading SafeHer Platform...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-base font-extrabold text-slate-900 sm:text-lg">
                SafeHer
              </h1>
              <p className="text-[11px] font-medium text-slate-500">
                Women Safety & Emergency Assistance Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                sseConnected ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Radio className={`h-3 w-3 ${sseConnected ? 'animate-pulse text-emerald-600' : ''}`} />
              {sseConnected ? 'Live Stream Active' : 'Connecting...'}
            </span>

            <div className="hidden text-right sm:block">
              <p className="text-xs font-bold text-slate-900">{user.name}</p>
              <p className="text-[11px] font-semibold uppercase text-rose-600">{user.role}</p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {user.role === 'woman' && (
          <WomanDashboard user={user} sseEvent={sseEvent} onOpenTracker={openTracker} />
        )}
        {user.role === 'volunteer' && <VolunteerDashboard user={user} sseEvent={sseEvent} />}
        {user.role === 'admin' && <AdminDashboard sseEvent={sseEvent} />}
      </main>
    </div>
  );
}
