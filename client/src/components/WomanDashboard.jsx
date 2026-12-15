import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  History,
  HeartPulse,
  Lock,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Shield,
  ShieldAlert,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { api } from '../lib/api.js';
import LocationSearchBar from './LocationSearchBar.jsx';
import SafetyMap from './SafetyMap.jsx';

const INCIDENT_CATEGORIES = [
  'SOS Distress',
  'Unsafe Commute',
  'Following / Harassment',
  'Medical Emergency',
  'Late Night Escort',
];

const STATUS_STEPS = ['active', 'dispatched', 'en_route', 'arrived', 'assisting', 'resolved'];

export default function WomanDashboard({ user, sseEvent, onOpenTracker }) {
  const [tab, setTab] = useState('sos');
  const [coords, setCoords] = useState({
    lat: user.homeLat || 12.9716,
    lng: user.homeLng || 77.5946,
  });
  const [currentCity, setCurrentCity] = useState(user.city || 'Bengaluru');
  const [currentState, setCurrentState] = useState('');
  const [currentAddress, setCurrentAddress] = useState(
    user.city ? `${user.city}` : 'MG Road, Bengaluru'
  );
  const [fullAddress, setFullAddress] = useState('');
  const [gpsStatus, setGpsStatus] = useState('Search any city, town, or PIN across India or sync GPS');

  const [alerts, setAlerts] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [responders, setResponders] = useState([]);
  const [nearestRegional, setNearestRegional] = useState([]);
  const [resources, setResources] = useState([]);
  const [emergencyMeta, setEmergencyMeta] = useState(null);
  const [profile, setProfile] = useState({
    name: user.name,
    phone: user.phone,
    city: user.city || 'Bengaluru',
    bloodGroup: '',
    medicalNotes: '',
    homeAddress: '',
    emergencyInstructions: '',
    silentMode: false,
    cancelPin: '',
    hasCancelPin: false,
  });

  const [category, setCategory] = useState('SOS Distress');
  const [message, setMessage] = useState('');
  const [silentOverride, setSilentOverride] = useState(false);
  const [autoStream, setAutoStream] = useState(true);
  const [cancelPinInput, setCancelPinInput] = useState('');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [newContact, setNewContact] = useState({
    name: '',
    relationship: 'Family',
    phone: '',
    email: '',
    priority: 1,
    notifyOnSos: true,
  });

  const activeAlert = useMemo(
    () => alerts.find((a) => !['resolved', 'cancelled'].includes(a.status)) || null,
    [alerts]
  );

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  async function loadAll(
    refLat = coords.lat,
    refLng = coords.lng,
    refCity = currentCity,
    refState = currentState
  ) {
    try {
      const [alertsRes, contactsRes, profileRes, respRes, resRes] = await Promise.all([
        api.getAlerts(),
        api.getContacts(),
        api.getProfile(),
        api.getNearbyResponders(refLat, refLng),
        api.getResources(refLat, refLng, false, refCity, refState),
      ]);
      setAlerts(alertsRes.alerts || []);
      setContacts(contactsRes.contacts || []);
      setResponders(respRes.responders || []);
      setNearestRegional(respRes.nearestRegional || []);
      setResources(resRes.resources || []);
      if (resRes.emergencyMeta) setEmergencyMeta(resRes.emergencyMeta);
      if (profileRes.safetyProfile) {
        setProfile((prev) => ({
          ...prev,
          name: profileRes.user?.name || prev.name,
          phone: profileRes.user?.phone || prev.phone,
          city: profileRes.user?.city || prev.city,
          ...profileRes.safetyProfile,
          cancelPin: '',
        }));
        setSilentOverride(Boolean(profileRes.safetyProfile.silentMode));
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
    api
      .reverseGeocode(coords.lat, coords.lng)
      .then((res) => {
        if (res.address?.shortLabel) {
          setCurrentAddress(res.address.shortLabel);
          if (res.address.label) setFullAddress(res.address.label);
          if (res.address.city) setCurrentCity(res.address.city);
          if (res.address.state) setCurrentState(res.address.state);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!sseEvent) return;
    if (['alert:created', 'alert:updated', 'alert:location'].includes(sseEvent.name)) {
      const incoming = sseEvent.payload;
      setAlerts((prev) => {
        const exists = prev.some((a) => a.id === incoming.id);
        if (exists) {
          return prev.map((a) => (a.id === incoming.id ? incoming : a));
        }
        return [incoming, ...prev];
      });
    } else if (sseEvent.name === 'resource:updated') {
      api
        .getResources(coords.lat, coords.lng, false, currentCity, currentState)
        .then((r) => setResources(r.resources || []));
    }
  }, [sseEvent]);

  // Auto-stream simulated or live GPS updates every 8s while alert is active
  useEffect(() => {
    if (!activeAlert || !autoStream) return;
    const timer = setInterval(() => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            setCoords(next);
            api.pushAlertLocation(activeAlert.id, { ...next, accuracyM: pos.coords.accuracy || 10 }).catch(() => {});
          },
          () => {}
        );
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [activeAlert?.id, autoStream]);

  async function handleSelectLocation(loc) {
    const next = { lat: loc.lat, lng: loc.lng };
    const nextCity = loc.city || currentCity;
    const nextState = loc.state || '';
    const nextAddr = loc.shortLabel || loc.label || `${next.lat.toFixed(4)}, ${next.lng.toFixed(4)}`;
    setCoords(next);
    setCurrentCity(nextCity);
    setCurrentState(nextState);
    setCurrentAddress(nextAddr);
    setFullAddress(loc.label || nextAddr);
    setGpsStatus(`Exact location locked: ${nextAddr}`);
    try {
      await api.updateCurrentLocation({ lat: next.lat, lng: next.lng, city: nextCity });
      await loadAll(next.lat, next.lng, nextCity, nextState);
      showToast(`Protection, safe zones & dispatch updated for ${nextAddr}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleMapClick(lat, lng) {
    const next = { lat, lng };
    setCoords(next);
    setGpsStatus('Resolving exact address at clicked coordinates...');
    try {
      const rev = await api.reverseGeocode(lat, lng);
      const addr = rev.address?.shortLabel || rev.address?.label || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      const city = rev.address?.city || currentCity;
      const state = rev.address?.state || '';
      setCurrentAddress(addr);
      setFullAddress(rev.address?.label || addr);
      setCurrentCity(city);
      setCurrentState(state);
      setGpsStatus(`Exact location locked: ${addr}`);
      await api.updateCurrentLocation({ lat, lng, city });
      await loadAll(lat, lng, city, state);
    } catch (err) {
      setError(err.message);
    }
  }

  function syncDeviceGps() {
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation unavailable — use search above or click the map.');
      return;
    }
    setGpsStatus('Acquiring GPS fix...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCoords(next);
        try {
          const rev = await api.reverseGeocode(next.lat, next.lng);
          const addr = rev.address?.shortLabel || `${next.lat.toFixed(4)}, ${next.lng.toFixed(4)}`;
          const city = rev.address?.city || currentCity;
          const state = rev.address?.state || '';
          setCurrentAddress(addr);
          setFullAddress(rev.address?.label || addr);
          setCurrentCity(city);
          setCurrentState(state);
          setGpsStatus(`Live GPS locked: ${addr} (±${Math.round(pos.coords.accuracy)}m)`);
          await api.updateCurrentLocation({ lat: next.lat, lng: next.lng, city });
          await loadAll(next.lat, next.lng, city, state);
        } catch {
          setGpsStatus(`Live GPS locked (±${Math.round(pos.coords.accuracy)}m)`);
          await loadAll(next.lat, next.lng, currentCity, currentState);
        }
      },
      () => {
        setGpsStatus('Location permission denied — search any city above or click map.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }

  async function handleTriggerSos() {
    setError('');
    setBusy(true);
    try {
      const res = await api.triggerSos({
        lat: coords.lat,
        lng: coords.lng,
        category,
        severity: category === 'Late Night Escort' ? 'medium' : 'critical',
        message: message.trim() || `Immediate ${category} assistance requested.`,
        addressLabel: fullAddress || currentAddress || `GPS ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
        silentAlert: silentOverride,
      });
      setAlerts((prev) => [res.alert, ...prev]);
      setMessage('');
      showToast(
        res.nearbyRespondersCount > 0
          ? `SOS dispatched! ${res.notifiedContacts?.length || 0} emergency contact(s) & ${res.nearbyRespondersCount} local responder(s) alerted.`
          : `SOS dispatched for ${currentAddress}! ${res.notifiedContacts?.length || 0} contact(s) notified + 112/181 State Control & national coordinators alerted.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSimulateMove() {
    if (!activeAlert) return;
    const next = {
      lat: Number((coords.lat + (Math.random() - 0.4) * 0.0025).toFixed(6)),
      lng: Number((coords.lng + (Math.random() - 0.4) * 0.0025).toFixed(6)),
    };
    setCoords(next);
    try {
      let resolvedLabel = `${currentAddress} (${next.lat.toFixed(4)}, ${next.lng.toFixed(4)})`;
      try {
        const rev = await api.reverseGeocode(next.lat, next.lng);
        if (rev.address?.shortLabel) {
          resolvedLabel = rev.address.shortLabel;
          setCurrentAddress(resolvedLabel);
        }
      } catch {
        // keep fallback label
      }
      const res = await api.pushAlertLocation(activeAlert.id, {
        ...next,
        speedKmh: 14,
        addressLabel: resolvedLabel,
      });
      setAlerts((prev) => prev.map((a) => (a.id === res.alert.id ? res.alert : a)));
      showToast(`Live location ping updated: ${resolvedLabel}`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateStatus(status) {
    if (!activeAlert) return;
    setError('');
    setBusy(true);
    try {
      const res = await api.updateAlertStatus(activeAlert.id, {
        status,
        cancelPin: status === 'cancelled' ? cancelPinInput : undefined,
        note: status === 'resolved' ? 'User confirmed safe arrival.' : 'Cancelled by user.',
      });
      setAlerts((prev) => prev.map((a) => (a.id === res.alert.id ? res.alert : a)));
      setCancelPinInput('');
      showToast(status === 'resolved' ? 'Alert marked safe & resolved.' : 'Alert cancelled.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddContact(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await api.addContact(newContact);
      setContacts((prev) => [...prev, res.contact]);
      setNewContact({ name: '', relationship: 'Family', phone: '', email: '', priority: prevPriority(contacts), notifyOnSos: true });
      showToast('Trusted emergency contact added.');
    } catch (err) {
      setError(err.message);
    }
  }

  function prevPriority(list) {
    return (list?.length || 0) + 1;
  }

  async function handleDeleteContact(id) {
    try {
      await api.deleteContact(id);
      setContacts((prev) => prev.filter((c) => c.id !== id));
      showToast('Emergency contact removed.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await api.updateProfile(profile);
      setProfile((prev) => ({ ...prev, ...res.safetyProfile, cancelPin: '' }));
      showToast('Safety profile encrypted & saved.');
    } catch (err) {
      setError(err.message);
    }
  }

  const shareUrl = activeAlert ? `${window.location.origin}/#track/${activeAlert.shareToken}` : '';

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'sos', label: 'SOS & Safe Map', icon: ShieldAlert },
            { id: 'contacts', label: `Emergency Contacts (${contacts.length})`, icon: UserPlus },
            { id: 'profile', label: 'Safety Profile', icon: HeartPulse },
            { id: 'history', label: `Alert History (${alerts.length})`, icon: History },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  tab === item.id
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={syncDeviceGps}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Navigation className="h-3.5 w-3.5 text-blue-600" />
          Sync Device GPS
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'sos' && (
        <div className="space-y-4">
          <LocationSearchBar
            currentAddress={currentAddress}
            fullAddress={fullAddress}
            coords={coords}
            onSelectLocation={handleSelectLocation}
            onSyncGps={syncDeviceGps}
          />
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Panic-friendly SOS Trigger or Active Alert Console */}
          <div className="space-y-4 lg:col-span-5">
            {!activeAlert ? (
              <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900">Emergency SOS Dispatch</h2>
                    <p className="text-xs text-slate-500">{gpsStatus}</p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    {responders.filter((r) => r.availability === 'available').length > 0
                      ? `${responders.filter((r) => r.availability === 'available').length} Local Online`
                      : '112 / 181 Active'}
                  </span>
                </div>

                {/* Big 1-Click SOS Button */}
                <div className="my-6 flex flex-col items-center">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleTriggerSos}
                    className="sos-pulse flex h-40 w-40 flex-col items-center justify-center rounded-full bg-gradient-to-br from-rose-600 to-red-700 text-white shadow-xl transition hover:from-rose-500 hover:to-red-600 active:scale-95 disabled:opacity-60"
                  >
                    <BellRing className="mb-1.5 h-10 w-10" />
                    <span className="font-display text-2xl font-extrabold tracking-wider">SOS</span>
                    <span className="text-[11px] font-medium opacity-90">Tap for Instant Help</span>
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Situation Tag (Optional)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {INCIDENT_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategory(cat)}
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                            category === cat
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Quick Note for Responders (Optional)
                    </label>
                    <input
                      type="text"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="e.g., Near metro gate, wearing blue jacket..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    />
                  </div>

                  <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700">
                    <span>Silent Alert Mode (no audible siren on device)</span>
                    <input
                      type="checkbox"
                      checked={silentOverride}
                      onChange={(e) => setSilentOverride(e.target.checked)}
                      className="h-4 w-4 accent-rose-600"
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-rose-500 bg-white p-6 shadow-lg">
                <div className="mb-4 flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold uppercase text-rose-700">
                      <Activity className="h-3.5 w-3.5 animate-pulse" /> {activeAlert.status.replace('_', ' ')}
                    </span>
                    <h2 className="mt-2 font-display text-xl font-bold text-slate-900">
                      {activeAlert.category}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Started {new Date(activeAlert.createdAt).toLocaleTimeString()} · {activeAlert.notifiedContactsCount} contact(s) notified
                    </p>
                  </div>
                </div>

                {/* Progress Stepper */}
                <div className="mb-5 grid grid-cols-6 gap-1">
                  {STATUS_STEPS.map((st, idx) => {
                    const currentIdx = STATUS_STEPS.indexOf(activeAlert.status);
                    const done = idx <= currentIdx;
                    return (
                      <div key={st} className="text-center">
                        <div className={`h-1.5 rounded-full ${done ? 'bg-rose-600' : 'bg-slate-200'}`} />
                        <span className="mt-1 block truncate text-[10px] font-medium capitalize text-slate-600">
                          {st.replace('_', ' ')}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {activeAlert.assignedVolunteer ? (
                  <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold uppercase text-emerald-700">Responder Assigned</p>
                        <p className="text-sm font-bold text-slate-900">{activeAlert.assignedVolunteer.name}</p>
                        <p className="text-xs text-slate-600">
                          {activeAlert.assignedVolunteer.organization} · {activeAlert.assignedVolunteer.badgeNumber}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="block text-lg font-extrabold text-emerald-700">
                          ~{activeAlert.assignedVolunteer.etaMinutes ?? 4} min
                        </span>
                        <a
                          href={`tel:${activeAlert.assignedVolunteer.phone}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 underline"
                        >
                          <Phone className="h-3 w-3" /> Call Responder
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800">
                    Broadcasted to nearby verified volunteers & support teams. Waiting for acceptance...
                  </div>
                )}

                {/* Shareable Live Location Controls */}
                <div className="mb-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">Live Tracking Link</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(shareUrl);
                          showToast('Live tracking link copied!');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 shadow-xs hover:bg-slate-100"
                      >
                        <Copy className="h-3 w-3" /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenTracker(activeAlert.shareToken)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                      >
                        <ExternalLink className="h-3 w-3" /> Live View
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSimulateMove}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      <MapPin className="h-3.5 w-3.5" /> Push Live GPS Ping
                    </button>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={autoStream}
                        onChange={(e) => setAutoStream(e.target.checked)}
                        className="accent-rose-600"
                      />
                      Auto-stream GPS
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleUpdateStatus('resolved')}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    I'm Safe — Mark Resolved
                  </button>
                  <div className="flex gap-2">
                    {profile.hasCancelPin && (
                      <input
                        type="password"
                        value={cancelPinInput}
                        onChange={(e) => setCancelPinInput(e.target.value)}
                        placeholder="Cancel PIN"
                        className="w-28 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleUpdateStatus('cancelled')}
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel False Alarm
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Nearby Safe Zones List */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Shield className="h-4 w-4 text-indigo-600" /> Safe Zones & Police/Medical near {currentCity}
                </h3>
                {emergencyMeta && (
                  <a
                    href={`tel:${emergencyMeta.nationalPolice.split('/')[0].trim()}`}
                    className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                  >
                    ERSS {emergencyMeta.statePhone}
                  </a>
                )}
              </div>
              {emergencyMeta && (
                <div className="mb-3 rounded-xl border border-rose-100 bg-rose-50/70 px-3 py-2 text-[11px] text-rose-900">
                  <span className="font-bold">{emergencyMeta.unitName}:</span> Dial{' '}
                  <a href="tel:112" className="font-bold underline">112</a> (Police/ERSS) ·{' '}
                  <a href="tel:181" className="font-bold underline">181</a> /{' '}
                  <a href="tel:1091" className="font-bold underline">1091</a> (Women Helpline) ·{' '}
                  <a href="tel:7827170170" className="font-bold underline">7827170170</a> (NCW 24x7)
                </div>
              )}
              <div className="space-y-2.5">
                {resources.slice(0, 6).map((r) => (
                  <div key={r.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{r.name}</p>
                      <p className="text-[11px] text-slate-500">{r.address}</p>
                      <span className="mt-1 inline-block rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-700">
                        {r.type.replace('_', ' ')} · {r.hours}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block text-xs font-bold text-slate-800">{r.distanceKm ?? '?'} km</span>
                      <a href={`tel:${r.phone}`} className="text-[11px] font-semibold text-rose-600 hover:underline">
                        {r.phone}
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Map & Nearby Responders */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Live Safety Map — {currentAddress}
                  </h2>
                  <p className="text-[11px] text-slate-500">Click anywhere on the map or search any place in India to update exact address, police desks & safe zones</p>
                </div>
                <span className="text-xs text-slate-500">
                  {resources.length} safe hubs · {responders.length} local responders
                </span>
              </div>
              <SafetyMap
                center={activeAlert ? { lat: activeAlert.latestLat, lng: activeAlert.latestLng } : coords}
                locationLabel={currentAddress}
                userCoords={coords}
                activeAlert={activeAlert}
                responders={responders}
                resources={resources}
                trail={activeAlert?.locationTrail || []}
                heightClass="h-[420px]"
                onPickLocation={handleMapClick}
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                Nearby Verified Volunteers & Support Teams ({currentCity})
              </h3>
              {responders.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {responders.map((v) => (
                    <div key={v.id} className="rounded-xl border border-slate-200 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900">{v.name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            v.availability === 'available'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {v.availability}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{v.organization} · {v.badgeNumber}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{v.skills}</p>
                      <p className="mt-1.5 text-xs font-semibold text-indigo-700">
                        {v.distanceKm ?? '?'} km away · ~{v.etaMinutes ?? '?'} min ETA
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-slate-700">
                  <p className="font-semibold text-amber-900">
                    0 community volunteers stationed within 60 km of {currentCity} yet — Pan-India 24x7 State ERSS & SOS Broadcast active.
                  </p>
                  <p>
                    Triggering SOS immediately shares your exact GPS + live tracking link with your emergency contacts and alerts{' '}
                    <span className="font-semibold">{emergencyMeta?.unitName || 'State 112 / 181 Women Helpline'}</span> ({emergencyMeta?.statePhone || '112 / 181'}).
                  </p>
                  {nearestRegional.length > 0 && (
                    <div className="border-t border-amber-200 pt-2">
                      <p className="mb-1.5 text-[11px] font-semibold uppercase text-amber-800">
                        Nearest Regional Escalation Teams
                      </p>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {nearestRegional.map((v) => (
                          <div key={v.id} className="rounded-lg bg-white p-2 border border-amber-100">
                            <p className="font-bold text-slate-900">{v.name}</p>
                            <p className="text-[11px] text-slate-600">{v.city} · {v.distanceKm} km</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        </div>
      )}

      {tab === 'contacts' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
            <h2 className="mb-4 font-display text-lg font-bold text-slate-900">Add Trusted Emergency Contact</h2>
            <form onSubmit={handleAddContact} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Full Name</label>
                <input
                  type="text"
                  required
                  value={newContact.name}
                  onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder="e.g., Mother / Friend"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Relationship</label>
                  <input
                    type="text"
                    required
                    value={newContact.relationship}
                    onChange={(e) => setNewContact({ ...newContact, relationship: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Priority</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={newContact.priority}
                    onChange={(e) => setNewContact({ ...newContact, priority: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={newContact.phone}
                  onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder="+91 98..."
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Email (Optional)</label>
                <input
                  type="email"
                  value={newContact.email}
                  onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder="contact@example.com"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={newContact.notifyOnSos}
                  onChange={(e) => setNewContact({ ...newContact, notifyOnSos: e.target.checked })}
                  className="accent-rose-600"
                />
                Automatically send live tracking alert on SOS
              </label>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
              >
                <Plus className="h-4 w-4" /> Add Trusted Contact
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <h2 className="mb-4 font-display text-lg font-bold text-slate-900">Your Emergency Circle</h2>
            {contacts.length === 0 ? (
              <p className="text-sm text-slate-500">No emergency contacts added yet. Add at least one trusted contact.</p>
            ) : (
              <div className="space-y-3">
                {contacts.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                          #{c.priority}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{c.name}</h3>
                        <span className="text-xs text-slate-500">({c.relationship})</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {c.phone} {c.email ? `· ${c.email}` : ''}
                      </p>
                      <p className="mt-0.5 text-[11px] text-emerald-700">
                        {c.notifyOnSos ? 'Notified automatically on SOS' : 'Manual contact only'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteContact(c.id)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Remove contact"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">Personal Safety Profile</h2>
              <p className="text-xs text-slate-500">Sensitive medical & home address fields are encrypted at rest with AES-256-GCM.</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Lock className="h-3.5 w-3.5" /> Encrypted Storage
            </span>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Full Name</label>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Phone</label>
                <input
                  type="text"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Blood Group</label>
                <input
                  type="text"
                  value={profile.bloodGroup}
                  onChange={(e) => setProfile({ ...profile, bloodGroup: e.target.value })}
                  placeholder="e.g., O+"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Medical Notes / Allergies (Encrypted)
              </label>
              <textarea
                rows={2}
                value={profile.medicalNotes}
                onChange={(e) => setProfile({ ...profile, medicalNotes: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Home Safe Address (Encrypted)
              </label>
              <input
                type="text"
                value={profile.homeAddress}
                onChange={(e) => setProfile({ ...profile, homeAddress: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Emergency Responder Instructions
              </label>
              <textarea
                rows={2}
                value={profile.emergencyInstructions}
                onChange={(e) => setProfile({ ...profile, emergencyInstructions: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Update Safety Cancel PIN (optional)
                </label>
                <input
                  type="password"
                  value={profile.cancelPin}
                  onChange={(e) => setProfile({ ...profile, cancelPin: e.target.value })}
                  placeholder={profile.hasCancelPin ? 'PIN configured (leave blank to keep)' : '4-digit PIN'}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="mt-5 flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={profile.silentMode}
                  onChange={(e) => setProfile({ ...profile, silentMode: e.target.checked })}
                  className="accent-rose-600"
                />
                Default to Silent SOS Mode
              </label>
            </div>

            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Save Encrypted Safety Profile
            </button>
          </form>
        </div>
      )}

      {tab === 'history' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 font-display text-lg font-bold text-slate-900">Emergency Alert History</h2>
          {alerts.length === 0 ? (
            <p className="text-sm text-slate-500">No emergency alerts recorded yet.</p>
          ) : (
            <div className="space-y-4">
              {alerts.map((a) => (
                <div key={a.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                          a.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : a.status === 'cancelled'
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {a.status.replace('_', ' ')}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{a.category}</h3>
                    </div>
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" /> {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {a.message} · Location: {a.addressLabel}
                  </p>
                  {a.assignedVolunteer && (
                    <p className="mt-1 text-xs font-medium text-emerald-700">
                      Responder: {a.assignedVolunteer.name} ({a.assignedVolunteer.organization}) · Response time:{' '}
                      {a.responseSeconds ? `${a.responseSeconds}s` : 'N/A'}
                    </p>
                  )}
                  <div className="mt-3 border-t border-slate-100 pt-2.5">
                    <p className="mb-1 text-[11px] font-semibold uppercase text-slate-400">Incident Timeline</p>
                    <div className="space-y-1">
                      {a.events?.map((ev) => (
                        <div key={ev.id} className="text-xs text-slate-600">
                          <span className="font-mono text-[11px] text-slate-400">
                            {new Date(ev.createdAt).toLocaleTimeString()}
                          </span>{' '}
                          — {ev.note}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
