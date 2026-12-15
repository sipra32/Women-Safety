import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api.js';
import LocationSearchBar from './LocationSearchBar.jsx';
import SafetyMap from './SafetyMap.jsx';

export default function VolunteerDashboard({ user, sseEvent }) {
  const [volunteer, setVolunteer] = useState(user.volunteerProfile || null);
  const [verificationRequired, setVerificationRequired] = useState(
    user.volunteerProfile?.verificationStatus !== 'verified'
  );
  const [alerts, setAlerts] = useState([]);
  const [resources, setResources] = useState([]);
  const [currentAddress, setCurrentAddress] = useState(user.city || 'Active Patrol Zone');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const assignedActive = useMemo(
    () =>
      alerts.find(
        (a) =>
          a.assignedVolunteer?.userId === user.id &&
          !['resolved', 'cancelled'].includes(a.status)
      ) || null,
    [alerts, user.id]
  );

  const incomingQueue = useMemo(
    () => alerts.filter((a) => a.status === 'active' && !a.assignedVolunteerId),
    [alerts]
  );

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  async function loadDashboard() {
    try {
      const [volRes, alertsRes] = await Promise.all([api.getVolunteerMe(), api.getAlerts()]);
      setVolunteer(volRes.volunteer);
      setVerificationRequired(Boolean(alertsRes.verificationRequired));
      setAlerts(alertsRes.alerts || []);

      const lat = volRes.volunteer?.currentLat || 12.9742;
      const lng = volRes.volunteer?.currentLng || 77.6032;
      const resData = await api.getResources(lat, lng, false, user.city || '');
      setResources(resData.resources || []);
      api.reverseGeocode(lat, lng).then((r) => {
        if (r.address?.shortLabel) setCurrentAddress(r.address.shortLabel);
      }).catch(() => {});
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSelectPatrolLocation(loc) {
    setError('');
    try {
      const addr = loc.shortLabel || loc.label;
      await api.updateCurrentLocation({ lat: loc.lat, lng: loc.lng, city: loc.city });
      const res = await api.updateVolunteerMe({ lat: loc.lat, lng: loc.lng });
      setVolunteer(res.volunteer);
      setCurrentAddress(addr);
      const resData = await api.getResources(loc.lat, loc.lng, false, loc.city, loc.state || '');
      setResources(resData.resources || []);
      showToast(`Patrol location & nearby safe zones updated to ${addr}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (!sseEvent) return;
    if (['alert:created', 'alert:updated', 'alert:location', 'volunteer:verified'].includes(sseEvent.name)) {
      loadDashboard();
    }
  }, [sseEvent]);

  async function handleAvailabilityChange(availability) {
    setError('');
    try {
      const res = await api.updateVolunteerMe({ availability });
      setVolunteer(res.volunteer);
      showToast(`Responder status set to ${availability}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAccept(alertId) {
    setError('');
    setBusyId(alertId);
    try {
      await api.acceptAlert(alertId);
      await loadDashboard();
      showToast('Emergency accepted! Live location & safety brief unlocked.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleDecline(alertId) {
    setError('');
    setBusyId(alertId);
    try {
      await api.declineAlert(alertId, 'Responder unavailable / too far');
      setAlerts((prev) => prev.filter((a) => a.id !== alertId));
      showToast('Alert declined and rerouted to other nearby responders.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleStatusStep(alertId, status) {
    setError('');
    setBusyId(alertId);
    try {
      await api.updateAlertStatus(alertId, { status });
      await loadDashboard();
      showToast(`Response status updated to ${status.replace('_', ' ')}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleMoveTowardIncident() {
    if (!assignedActive || !volunteer) return;
    const nextLat = Number(((volunteer.currentLat + assignedActive.latestLat) / 2).toFixed(6));
    const nextLng = Number(((volunteer.currentLng + assignedActive.latestLng) / 2).toFixed(6));
    try {
      await api.pushAlertLocation(assignedActive.id, { lat: nextLat, lng: nextLng, speedKmh: 32 });
      await loadDashboard();
      showToast('Updated live responder GPS closer to incident.');
    } catch (err) {
      setError(err.message);
    }
  }

  if (verificationRequired) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600">
          <Clock className="h-7 w-7" />
        </div>
        <h2 className="font-display text-xl font-bold text-slate-900">
          Volunteer Verification {volunteer?.verificationStatus === 'rejected' ? 'Rejected' : 'Pending Approval'}
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Badge <span className="font-mono font-semibold">{volunteer?.badgeNumber}</span> · Organization:{' '}
          <strong>{volunteer?.organization}</strong>. For safety, only Admin-verified responders can view SOS locations and accept emergency dispatches.
        </p>
        <p className="mt-3 text-xs text-slate-500">
          Tip: Sign in as Admin Coordinator (<span className="font-mono">admin@safeher.app</span>) to verify this responder, then switch back to see live SOS alerts immediately!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Responder Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <BadgeCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900">{user.name}</h2>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                Verified {volunteer?.responderType?.replace('_', ' ')}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {volunteer?.organization} · Badge {volunteer?.badgeNumber} · {volunteer?.skills}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {['available', 'busy', 'offline'].map((av) => (
            <button
              key={av}
              type="button"
              onClick={() => handleAvailabilityChange(av)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize transition ${
                volunteer?.availability === av
                  ? av === 'available'
                    ? 'bg-emerald-600 text-white'
                    : av === 'busy'
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-700 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {av}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <AlertTriangle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      <LocationSearchBar
        currentAddress={currentAddress}
        coords={
          volunteer
            ? { lat: volunteer.currentLat, lng: volunteer.currentLng }
            : null
        }
        onSelectLocation={handleSelectPatrolLocation}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Active Assignment or Incoming Alerts */}
        <div className="space-y-4 lg:col-span-5">
          {assignedActive && (
            <div className="rounded-2xl border-2 border-emerald-500 bg-white p-5 shadow-md">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold uppercase text-emerald-700">
                  Active Assignment · {assignedActive.status.replace('_', ' ')}
                </span>
                <span className="text-xs font-bold text-slate-700">
                  {assignedActive.distanceKm ?? '?'} km · ~{assignedActive.etaMinutes ?? '?'} min
                </span>
              </div>

              <h3 className="font-display text-lg font-bold text-slate-900">
                {assignedActive.user?.name} — {assignedActive.category}
              </h3>
              <p className="mt-1 text-xs text-slate-600">{assignedActive.message}</p>
              <p className="mt-1 text-xs font-medium text-slate-700">
                <MapPin className="mr-1 inline h-3.5 w-3.5 text-rose-600" />
                {assignedActive.addressLabel} ({assignedActive.latestLat.toFixed(4)}, {assignedActive.latestLng.toFixed(4)})
              </p>

              {/* Safety Brief */}
              {assignedActive.safetyBrief && (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-bold text-slate-800">
                    Blood Group: {assignedActive.safetyBrief.bloodGroup}
                  </p>
                  <p className="mt-0.5 text-slate-600">
                    Medical Notes: {assignedActive.safetyBrief.medicalNotes}
                  </p>
                  {assignedActive.safetyBrief.emergencyInstructions && (
                    <p className="mt-0.5 text-slate-600">
                      Instructions: {assignedActive.safetyBrief.emergencyInstructions}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-3 flex items-center justify-between gap-2">
                <a
                  href={`tel:${assignedActive.user?.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
                >
                  <Phone className="h-3.5 w-3.5" /> Call {assignedActive.user?.phone}
                </a>
                <button
                  type="button"
                  onClick={handleMoveTowardIncident}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <Navigation className="h-3.5 w-3.5" /> Simulate GPS Approach
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                {[
                  { status: 'en_route', label: 'Mark En Route' },
                  { status: 'arrived', label: 'Mark Arrived' },
                  { status: 'assisting', label: 'Assisting User' },
                  { status: 'resolved', label: 'Resolve Incident' },
                ].map((btn) => (
                  <button
                    key={btn.status}
                    type="button"
                    disabled={busyId === assignedActive.id}
                    onClick={() => handleStatusStep(assignedActive.id, btn.status)}
                    className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                      btn.status === 'resolved'
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : assignedActive.status === btn.status
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Incoming Unassigned SOS Queue */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldAlert className="h-4 w-4 text-rose-600" /> Nearby Emergency Alerts ({incomingQueue.length})
              </h3>
              <span className="text-[11px] font-medium text-slate-500">Live SSE Feed</span>
            </div>

            {incomingQueue.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-5 text-center text-xs text-slate-500">
                No unassigned active SOS alerts nearby right now.
              </div>
            ) : (
              <div className="space-y-3">
                {incomingQueue.map((alert) => (
                  <div key={alert.id} className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {alert.severity} · {alert.category}
                      </span>
                      <span className="text-xs font-bold text-rose-700">
                        {alert.distanceKm ?? '?'} km · ~{alert.etaMinutes ?? '?'} min
                      </span>
                    </div>
                    <h4 className="mt-2 text-sm font-bold text-slate-900">{alert.user?.name}</h4>
                    <p className="text-xs text-slate-600">{alert.message}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{alert.addressLabel}</p>

                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === alert.id}
                        onClick={() => handleAccept(alert.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <UserCheck className="h-3.5 w-3.5" /> Accept & Dispatch
                      </button>
                      <button
                        type="button"
                        disabled={busyId === alert.id}
                        onClick={() => handleDecline(alert.id)}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Map + Responder History */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 font-display text-base font-bold text-slate-900">
              Live Incident & Safe Zone Map
            </h3>
            <SafetyMap
              center={
                assignedActive
                  ? { lat: assignedActive.latestLat, lng: assignedActive.latestLng }
                  : incomingQueue[0]
                  ? { lat: incomingQueue[0].latestLat, lng: incomingQueue[0].latestLng }
                  : { lat: volunteer?.currentLat || 12.9742, lng: volunteer?.currentLng || 77.6032 }
              }
              locationLabel={currentAddress}
              activeAlert={assignedActive || incomingQueue[0] || null}
              responders={
                volunteer
                  ? [
                      {
                        id: volunteer.id,
                        name: `${user.name} (You)`,
                        organization: volunteer.organization,
                        availability: volunteer.availability,
                        lat: volunteer.currentLat,
                        lng: volunteer.currentLng,
                        distanceKm: 0,
                      },
                    ]
                  : []
              }
              resources={resources}
              trail={(assignedActive || incomingQueue[0])?.locationTrail || []}
              heightClass="h-[420px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
