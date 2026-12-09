import { useEffect, useState } from 'react';
import { Activity, ArrowLeft, Clock, MapPin, ShieldCheck } from 'lucide-react';
import { api, subscribeEvents } from '../lib/api.js';
import SafetyMap from './SafetyMap.jsx';

export default function LiveTrackerView({ shareToken, onBack }) {
  const [tracking, setTracking] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .trackByToken(shareToken)
      .then((res) => {
        if (active) setTracking(res.tracking);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    const unsub = subscribeEvents({
      shareToken,
      onEvent: (name) => {
        if (['alert:updated', 'alert:location'].includes(name)) {
          api.trackByToken(shareToken).then((res) => setTracking(res.tracking)).catch(() => {});
        }
      },
    });

    return () => {
      active = false;
      unsub();
    };
  }, [shareToken]);

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <ArrowLeft className="h-4 w-4" /> Back to SafeHer
        </button>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            {error}
          </div>
        )}

        {tracking && (
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold uppercase text-rose-700">
                  <Activity className="h-3.5 w-3.5 animate-pulse" /> Live Emergency Share · {tracking.status.replace('_', ' ')}
                </span>
                <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
                  {tracking.userName} — {tracking.category}
                </h1>
                <p className="text-xs text-slate-500">
                  <MapPin className="mr-1 inline h-3.5 w-3.5 text-rose-600" />
                  Latest GPS: {tracking.latestLat.toFixed(5)}, {tracking.latestLng.toFixed(5)} · Updated{' '}
                  {new Date(tracking.updatedAt).toLocaleTimeString()}
                </p>
              </div>
              {tracking.assignedVolunteer && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-right">
                  <p className="text-[11px] font-bold uppercase text-emerald-700">Assigned Responder</p>
                  <p className="text-sm font-bold text-slate-900">{tracking.assignedVolunteer.name}</p>
                  <p className="text-xs text-slate-600">
                    {tracking.assignedVolunteer.organization} · ETA ~{tracking.assignedVolunteer.etaMinutes ?? '?'} min
                  </p>
                </div>
              )}
            </div>

            <SafetyMap
              center={{ lat: tracking.latestLat, lng: tracking.latestLng }}
              activeAlert={{
                latestLat: tracking.latestLat,
                latestLng: tracking.latestLng,
                category: tracking.category,
                status: tracking.status,
                addressLabel: tracking.addressLabel,
                assignedVolunteer: tracking.assignedVolunteer,
              }}
              trail={tracking.locationTrail || []}
              heightClass="h-96"
            />

            <div>
              <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Clock className="h-4 w-4 text-slate-500" /> Live Incident Timeline
              </h2>
              <div className="space-y-1.5 rounded-xl border border-slate-100 bg-slate-50 p-4">
                {tracking.events?.map((ev) => (
                  <div key={ev.id} className="text-xs text-slate-700">
                    <span className="font-mono text-slate-400">
                      {new Date(ev.createdAt).toLocaleTimeString()}
                    </span>{' '}
                    — {ev.note}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Powered by SafeHer Real-Time Emergency Tracking
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
