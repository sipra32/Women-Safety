import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  Download,
  MapPin,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { api, getToken } from '../lib/api.js';
import LocationSearchBar from './LocationSearchBar.jsx';
import SafetyMap from './SafetyMap.jsx';

export default function AdminDashboard({ sseEvent }) {
  const [tab, setTab] = useState('overview');
  const [kpis, setKpis] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [users, setUsers] = useState([]);
  const [resources, setResources] = useState([]);
  const [focusCoords, setFocusCoords] = useState({ lat: 20.2961, lng: 85.8245 });
  const [focusAddress, setFocusAddress] = useState('Bhubaneswar / All Regions');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const [newZone, setNewZone] = useState({
    name: '',
    type: 'safe_zone',
    address: '',
    city: 'Bengaluru',
    lat: 12.9735,
    lng: 77.6012,
    radiusM: 350,
    phone: '+91 80 2294 3100',
    hours: '24x7',
  });

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  async function loadAll(refCoords = focusCoords) {
    try {
      const [kpiRes, alertsRes, volsRes, usersRes, resData] = await Promise.all([
        api.getAdminKpis(),
        api.getAlerts(),
        api.getAdminVolunteers(),
        api.getAdminUsers(),
        api.getResources(refCoords.lat, refCoords.lng, true),
      ]);
      setKpis(kpiRes.kpis);
      setAlerts(alertsRes.alerts || []);
      setVolunteers(volsRes.volunteers || []);
      setUsers(usersRes.users || []);
      setResources(resData.resources || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSelectFocusLocation(loc) {
    const next = { lat: loc.lat, lng: loc.lng };
    const addr = loc.shortLabel || loc.label;
    setFocusCoords(next);
    setFocusAddress(addr);
    setNewZone((prev) => ({
      ...prev,
      city: loc.city || prev.city,
      address: loc.shortLabel || prev.address,
      lat: loc.lat,
      lng: loc.lng,
    }));
    await loadAll(next);
    showToast(`Operations view & Safe Zones sorted for ${addr}.`);
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!sseEvent) return;
    if (['alert:created', 'alert:updated', 'alert:location', 'volunteer:verified', 'resource:updated'].includes(sseEvent.name)) {
      loadAll();
    }
  }, [sseEvent]);

  async function handleVerify(volId, verificationStatus) {
    setError('');
    try {
      await api.verifyVolunteer(volId, verificationStatus);
      await loadAll();
      showToast(`Volunteer status updated to ${verificationStatus}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUserStatus(userId, status) {
    setError('');
    try {
      await api.updateUserStatus(userId, status);
      await loadAll();
      showToast(`User account ${status}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddZone(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createResource(newZone);
      setNewZone({
        name: '',
        type: 'safe_zone',
        address: '',
        city: 'Bengaluru',
        lat: 12.9735,
        lng: 77.6012,
        radiusM: 350,
        phone: '+91 80 2294 3100',
        hours: '24x7',
      });
      await loadAll();
      showToast('New safety zone / resource added.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleZone(zone) {
    try {
      await api.updateResource(zone.id, { isActive: !zone.isActive });
      await loadAll();
      showToast(`Safety resource ${zone.isActive ? 'deactivated' : 'activated'}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteZone(id) {
    try {
      await api.deleteResource(id);
      await loadAll();
      showToast('Safety resource removed.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleExportCsv() {
    try {
      const res = await fetch('/api/admin/reports/export?format=csv', {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'safeher-incident-report.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('CSV incident report downloaded.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleExportJson() {
    try {
      const data = await api.exportReportJson();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'safeher-kpi-report.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('JSON KPI report downloaded.');
    } catch (err) {
      setError(err.message);
    }
  }

  const activeAlerts = alerts.filter((a) => !['resolved', 'cancelled'].includes(a.status));

  return (
    <div className="space-y-6">
      {/* Sub-navigation + Exports */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'KPIs & Live Monitor', icon: BarChart3 },
            { id: 'volunteers', label: `Verify Responders (${kpis?.pendingVolunteers || 0} Pending)`, icon: UserCheck },
            { id: 'users', label: `Users (${users.length})`, icon: Users },
            { id: 'zones', label: `Safe Zones (${resources.length})`, icon: Shield },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  tab === item.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON Report
          </button>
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

      {tab === 'overview' && kpis && (
        <div className="space-y-6">
          <LocationSearchBar
            currentAddress={focusAddress}
            coords={focusCoords}
            onSelectLocation={handleSelectFocusLocation}
          />
          {/* KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Registered Users</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">{kpis.registeredUsers}</p>
              <p className="mt-1 text-[11px] text-slate-500">{kpis.womenRegistered} women protected</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Alerts Triggered</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-rose-600">{kpis.emergencyAlertsTriggered}</p>
              <p className="mt-1 text-[11px] text-slate-500">{kpis.activeAlertsCount} active now</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Avg Response Time</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-indigo-600">{kpis.avgResponseSeconds}s</p>
              <p className="mt-1 text-[11px] text-slate-500">Target: under 60s</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Assistance Rate</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-emerald-600">{kpis.successfulAssistanceRate}%</p>
              <p className="mt-1 text-[11px] text-slate-500">{kpis.resolvedAlertsCount} resolved cases</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Volunteer Response</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">{kpis.volunteerResponseRate}%</p>
              <p className="mt-1 text-[11px] text-slate-500">{kpis.verifiedVolunteers} verified responders</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Monthly Active Users</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">{kpis.monthlyActiveUsers}</p>
              <p className="mt-1 text-[11px] text-slate-500">{kpis.activeSafeZonesCount} active safe zones</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Live Coordination Map */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-slate-900">
                <Activity className="h-4 w-4 text-rose-600" /> Live Operations Coordination Map
              </h3>
              <SafetyMap
                center={
                  activeAlerts[0]
                    ? { lat: activeAlerts[0].latestLat, lng: activeAlerts[0].latestLng }
                    : focusCoords
                }
                locationLabel={focusAddress}
                activeAlert={activeAlerts[0] || null}
                responders={volunteers
                  .filter((v) => v.verificationStatus === 'verified')
                  .map((v) => ({
                    id: v.id,
                    name: v.name,
                    organization: v.organization,
                    availability: v.availability,
                    lat: v.currentLat,
                    lng: v.currentLng,
                  }))}
                resources={resources.filter((r) => r.isActive)}
                trail={activeAlerts[0]?.locationTrail || []}
                heightClass="h-[360px]"
              />
            </div>

            {/* Category Breakdown + Alerts Feed */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="mb-3 text-sm font-bold text-slate-900">Alerts by Category</h3>
                <div className="space-y-2.5">
                  {kpis.categoryBreakdown.map((item) => {
                    const pct = kpis.emergencyAlertsTriggered
                      ? Math.round((item.count / kpis.emergencyAlertsTriggered) * 100)
                      : 0;
                    return (
                      <div key={item.category}>
                        <div className="flex justify-between text-xs font-medium text-slate-700">
                          <span>{item.category}</span>
                          <span>{item.count} ({pct}%)</span>
                        </div>
                        <div className="mt-1 h-2 rounded-full bg-slate-100">
                          <div className="h-2 rounded-full bg-rose-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="mb-3 text-sm font-bold text-slate-900">Recent Emergency Incidents</h3>
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {alerts.map((a) => (
                    <div key={a.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          {a.user?.name} · {a.category}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            a.status === 'resolved'
                              ? 'bg-emerald-100 text-emerald-700'
                              : a.status === 'cancelled'
                              ? 'bg-slate-200 text-slate-600'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {a.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-500">
                        {a.addressLabel} · Responder: {a.assignedVolunteer?.name || 'Pending'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'volunteers' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 font-display text-lg font-bold text-slate-900">
            Volunteer & Support Team Verification
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3 pr-4">Responder</th>
                  <th className="py-3 pr-4">Badge & Unit</th>
                  <th className="py-3 pr-4">ID Doc Ref</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Responses</th>
                  <th className="py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {volunteers.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">{v.name}</p>
                      <p className="text-xs text-slate-500">{v.email} · {v.phone}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      <span className="font-mono font-semibold text-slate-800">{v.badgeNumber}</span>
                      <p className="text-slate-500">{v.organization}</p>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-600">{v.idDocumentRef}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                          v.verificationStatus === 'verified'
                            ? 'bg-emerald-100 text-emerald-700'
                            : v.verificationStatus === 'rejected'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {v.verificationStatus}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {v.resolvedResponses}/{v.totalResponses} resolved
                    </td>
                    <td className="py-3">
                      <div className="flex gap-2">
                        {v.verificationStatus !== 'verified' && (
                          <button
                            type="button"
                            onClick={() => handleVerify(v.id, 'verified')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <BadgeCheck className="h-3.5 w-3.5" /> Verify
                          </button>
                        )}
                        {v.verificationStatus !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleVerify(v.id, 'rejected')}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 font-display text-lg font-bold text-slate-900">Registered Platform Users</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3 pr-4">Name & Contact</th>
                  <th className="py-3 pr-4">Role</th>
                  <th className="py-3 pr-4">City</th>
                  <th className="py-3 pr-4">Alerts / Contacts</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email} · {u.phone}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs font-bold uppercase text-slate-700">{u.role}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{u.city}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {u.alertsCount} alerts · {u.contactsCount} contacts
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                          u.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {u.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'zones' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
            <h2 className="mb-4 font-display text-lg font-bold text-slate-900">Add Safe Zone / Safety Resource</h2>
            <form onSubmit={handleAddZone} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Resource Name</label>
                <input
                  type="text"
                  required
                  value={newZone.name}
                  onChange={(e) => setNewZone({ ...newZone, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder="e.g., Koramangala Women Help Booth"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Type</label>
                  <select
                    value={newZone.type}
                    onChange={(e) => setNewZone({ ...newZone, type: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="safe_zone">Safe Zone</option>
                    <option value="police_desk">Women Help Desk</option>
                    <option value="hospital">Hospital / Trauma</option>
                    <option value="support_center">Support Center</option>
                    <option value="helpline_hub">Helpline Hub</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Hours</label>
                  <input
                    type="text"
                    value={newZone.hours}
                    onChange={(e) => setNewZone({ ...newZone, hours: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Address</label>
                <input
                  type="text"
                  required
                  value={newZone.address}
                  onChange={(e) => setNewZone({ ...newZone, address: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Lat</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={newZone.lat}
                    onChange={(e) => setNewZone({ ...newZone, lat: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Lng</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={newZone.lng}
                    onChange={(e) => setNewZone({ ...newZone, lng: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Phone</label>
                  <input
                    type="text"
                    required
                    value={newZone.phone}
                    onChange={(e) => setNewZone({ ...newZone, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" /> Add Safety Resource
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <h2 className="mb-4 font-display text-lg font-bold text-slate-900">Managed Safety Zones & Resources</h2>
            <div className="space-y-3">
              {resources.map((r) => (
                <div key={r.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-indigo-600" />
                      <h3 className="text-sm font-bold text-slate-900">{r.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          r.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {r.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{r.address} · {r.phone} · {r.hours}</p>
                    <p className="text-[11px] text-slate-400">
                      Coords: {r.lat.toFixed(4)}, {r.lng.toFixed(4)} · Radius {r.radiusM}m
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleZone(r)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {r.isActive ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteZone(r.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
