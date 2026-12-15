import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { initDb } from '../src/db.js';
import { seedDatabase } from '../src/seed.js';

let server;
let baseUrl;

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  return { status: res.status, data, headers: res.headers };
}

before(async () => {
  initDb(':memory:');
  seedDatabase({ force: true });
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('SafeHer Women Safety Platform End-to-End API', () => {
  let womanToken;
  let verifiedVolToken;
  let pendingVolToken;
  let adminToken;
  let createdAlertId;
  let createdShareToken;

  it('health endpoint responds ok', async () => {
    const res = await api('/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
  });

  it('authenticates seeded woman, volunteer, pending volunteer, and admin accounts', async () => {
    const w = await api('/auth/login', {
      method: 'POST',
      body: { email: 'ananya@safeher.app', password: 'SafeHer@123' },
    });
    assert.equal(w.status, 200);
    assert.equal(w.data.user.role, 'woman');
    womanToken = w.data.token;

    const v = await api('/auth/login', {
      method: 'POST',
      body: { email: 'kavya.responder@safeher.app', password: 'SafeHer@123' },
    });
    assert.equal(v.status, 200);
    verifiedVolToken = v.data.token;

    const pv = await api('/auth/login', {
      method: 'POST',
      body: { email: 'neha.pending@safeher.app', password: 'SafeHer@123' },
    });
    assert.equal(pv.status, 200);
    pendingVolToken = pv.data.token;

    const a = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@safeher.app', password: 'SafeHer@123' },
    });
    assert.equal(a.status, 200);
    adminToken = a.data.token;
  });

  it('registers a new woman user and rejects admin self-registration', async () => {
    const bad = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Bad', email: 'bad@test.com', phone: '999', password: 'password123', role: 'admin' },
    });
    assert.equal(bad.status, 400);

    const good = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Diya Sen', email: 'diya@test.com', phone: '+91 90000 11111', password: 'password123', role: 'woman' },
    });
    assert.equal(good.status, 201);
    assert.equal(good.data.user.role, 'woman');
  });

  it('manages encrypted safety profile and emergency contacts', async () => {
    const putProf = await api('/profile', {
      method: 'PUT',
      token: womanToken,
      body: {
        bloodGroup: 'B+',
        medicalNotes: 'Peanut allergy',
        homeAddress: '101 Residency Road',
        emergencyInstructions: 'Notify mother first',
        silentMode: false,
      },
    });
    assert.equal(putProf.status, 200);
    assert.equal(putProf.data.safetyProfile.bloodGroup, 'B+');
    assert.equal(putProf.data.safetyProfile.medicalNotes, 'Peanut allergy');

    const contact = await api('/contacts', {
      method: 'POST',
      token: womanToken,
      body: { name: 'Kiran Rao', relationship: 'Aunt', phone: '+91 98000 22222', priority: 4 },
    });
    assert.equal(contact.status, 201);

    const list = await api('/contacts', { token: womanToken });
    assert.ok(list.data.contacts.some((c) => c.name === 'Kiran Rao'));

    const del = await api(`/contacts/${contact.data.contact.id}`, {
      method: 'DELETE',
      token: womanToken,
    });
    assert.equal(del.status, 200);
  });

  it('triggers 1-click SOS, blocks pending volunteer, allows verified responder accept & live tracking', async () => {
    const sos = await api('/alerts', {
      method: 'POST',
      token: womanToken,
      body: {
        lat: 12.9725,
        lng: 77.5961,
        category: 'Unsafe Commute',
        message: 'Driver deviated from route',
      },
    });
    assert.equal(sos.status, 201);
    createdAlertId = sos.data.alert.id;
    createdShareToken = sos.data.alert.shareToken;
    assert.equal(sos.data.alert.status, 'active');
    assert.ok(sos.data.notifiedContacts.length >= 1);

    // Pending volunteer cannot see or accept alerts
    const pvQueue = await api('/alerts', { token: pendingVolToken });
    assert.equal(pvQueue.status, 200);
    assert.equal(pvQueue.data.verificationRequired, true);
    assert.equal(pvQueue.data.alerts.length, 0);

    const pvAccept = await api(`/alerts/${createdAlertId}/accept`, {
      method: 'POST',
      token: pendingVolToken,
    });
    assert.equal(pvAccept.status, 403);

    // Verified responder accepts alert
    const accept = await api(`/alerts/${createdAlertId}/accept`, {
      method: 'POST',
      token: verifiedVolToken,
    });
    assert.equal(accept.status, 200);
    assert.equal(accept.data.alert.status, 'dispatched');

    // Second accept attempt fails with 409 conflict
    const secondAccept = await api(`/alerts/${createdAlertId}/accept`, {
      method: 'POST',
      token: verifiedVolToken,
    });
    assert.equal(secondAccept.status, 409);

    // Woman pushes live GPS update
    const loc = await api(`/alerts/${createdAlertId}/location`, {
      method: 'POST',
      token: womanToken,
      body: { lat: 12.9739, lng: 77.5978, speedKmh: 18 },
    });
    assert.equal(loc.status, 200);
    assert.equal(loc.data.alert.latestLat, 12.9739);
    assert.ok(loc.data.alert.locationTrail.length >= 2);

    // Public live tracking link reflects live coords
    const track = await api(`/alerts/track/${createdShareToken}`);
    assert.equal(track.status, 200);
    assert.equal(track.data.tracking.latestLat, 12.9739);

    // Responder updates status to en_route and resolved
    const enRoute = await api(`/alerts/${createdAlertId}/status`, {
      method: 'PATCH',
      token: verifiedVolToken,
      body: { status: 'en_route' },
    });
    assert.equal(enRoute.status, 200);
    assert.equal(enRoute.data.alert.status, 'en_route');

    const resolved = await api(`/alerts/${createdAlertId}/status`, {
      method: 'PATCH',
      token: womanToken,
      body: { status: 'resolved' },
    });
    assert.equal(resolved.status, 200);
    assert.equal(resolved.data.alert.status, 'resolved');
  });

  it('admin verifies volunteer, manages safe zones, and exports KPIs', async () => {
    const vols = await api('/admin/volunteers', { token: adminToken });
    const pending = vols.data.volunteers.find((v) => v.verificationStatus === 'pending');
    assert.ok(pending);

    const verify = await api(`/admin/volunteers/${pending.id}/verify`, {
      method: 'PATCH',
      token: adminToken,
      body: { verificationStatus: 'verified' },
    });
    assert.equal(verify.status, 200);
    assert.equal(verify.data.volunteer.verificationStatus, 'verified');

    const zone = await api('/resources', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Test Metro Safe Booth',
        type: 'safe_zone',
        address: 'Metro Gate 1',
        lat: 12.975,
        lng: 77.605,
        phone: '1091',
      },
    });
    assert.equal(zone.status, 201);

    const kpis = await api('/admin/kpis', { token: adminToken });
    assert.equal(kpis.status, 200);
    assert.ok(kpis.data.kpis.registeredUsers >= 6);
    assert.ok(kpis.data.kpis.emergencyAlertsTriggered >= 4);

    const csv = await fetch(`${baseUrl}/admin/reports/export?format=csv`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(csv.status, 200);
    const csvText = await csv.text();
    assert.ok(csvText.includes('Alert ID,Created At'));
  });

  it('searches Bhubaneswar location and returns up-to-date Bhubaneswar addresses, safe zones, and responders', async () => {
    const search = await api('/location/search?q=bhubaneswar', { token: womanToken });
    assert.equal(search.status, 200);
    assert.ok(search.data.results.length >= 1);
    const bbsr = search.data.results.find((r) => r.city === 'Bhubaneswar');
    assert.ok(bbsr);

    const rev = await api(`/location/reverse?lat=${bbsr.lat}&lng=${bbsr.lng}`, { token: womanToken });
    assert.equal(rev.status, 200);
    assert.ok(rev.data.address.shortLabel.toLowerCase().includes('bhubaneswar'));

    const upd = await api('/location/current', {
      method: 'PATCH',
      token: womanToken,
      body: { lat: bbsr.lat, lng: bbsr.lng, city: 'Bhubaneswar' },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.data.location.city, 'Bhubaneswar');

    const resources = await api(
      `/resources?lat=${bbsr.lat}&lng=${bbsr.lng}&city=Bhubaneswar&discover=false`,
      { token: womanToken }
    );
    assert.equal(resources.status, 200);
    assert.ok(resources.data.localCount >= 5);
    assert.ok(resources.data.resources.every((r) => r.distanceKm <= 60));
    assert.ok(resources.data.resources.some((r) => r.address.includes('Bhubaneswar')));

    const responders = await api(`/volunteers/nearby?lat=${bbsr.lat}&lng=${bbsr.lng}`, {
      token: womanToken,
    });
    assert.equal(responders.status, 200);
    assert.ok(responders.data.localCount >= 2);
    assert.ok(responders.data.responders.some((r) => r.city === 'Bhubaneswar'));

    const bbsrSos = await api('/alerts', {
      method: 'POST',
      token: womanToken,
      body: { lat: bbsr.lat, lng: bbsr.lng, category: 'Unsafe Commute' },
    });
    assert.equal(bbsrSos.status, 201);
    assert.ok(bbsrSos.data.alert.addressLabel.toLowerCase().includes('bhubaneswar'));
  });

  it('protects any Indian city and provides honest 112/181 dispatch in remote towns', async () => {
    for (const [query, city, state] of [
      ['jaipur', 'Jaipur', 'Rajasthan'],
      ['guwahati', 'Guwahati', 'Assam'],
      ['kochi', 'Kochi', 'Kerala'],
      ['rourkela', 'Rourkela', 'Odisha'],
    ]) {
      const s = await api(`/location/search?q=${encodeURIComponent(query)}`, { token: womanToken });
      assert.equal(s.status, 200);
      const match = s.data.results.find((r) => r.city === city);
      assert.ok(match, `expected match for ${city}`);

      const resData = await api(
        `/resources?lat=${match.lat}&lng=${match.lng}&city=${encodeURIComponent(city)}&state=${encodeURIComponent(state)}&discover=false`,
        { token: womanToken }
      );
      assert.equal(resData.status, 200);
      assert.ok(resData.data.resources.length >= 2);
      assert.ok(resData.data.resources.every((r) => r.distanceKm <= 60));
      assert.equal(resData.data.emergencyMeta.city, city);

      const vols = await api(`/volunteers/nearby?lat=${match.lat}&lng=${match.lng}`, { token: womanToken });
      assert.equal(vols.status, 200);
      assert.ok(vols.data.localCount >= 1);
      assert.ok(vols.data.responders.every((r) => r.isLocal && r.distanceKm <= 60));
    }

    // Remote town with no seeded city volunteer still gets local 112/181 anchored protocols without fake faraway results
    const remoteRes = await api(
      '/resources?lat=27.5861&lng=91.8594&city=Tawang&state=Arunachal%20Pradesh&discover=false',
      { token: womanToken }
    );
    assert.equal(remoteRes.status, 200);
    assert.equal(remoteRes.data.localCount, 0);
    assert.ok(remoteRes.data.resources.every((r) => r.isNationalProtocol && r.distanceKm <= 2));
    assert.ok(remoteRes.data.emergencyMeta.unitName.includes('Arunachal'));

    const remoteVols = await api('/volunteers/nearby?lat=27.5861&lng=91.8594', { token: womanToken });
    assert.equal(remoteVols.status, 200);
    assert.equal(remoteVols.data.localCount, 0);
    assert.equal(remoteVols.data.responders.length, 0);
    assert.ok(remoteVols.data.nearestRegional.length >= 1);

    const koraputSearch = await api('/location/search?q=koraput', { token: womanToken });
    assert.equal(koraputSearch.status, 200);
    assert.ok(koraputSearch.data.results.some((r) => r.city === 'Koraput'));
  });
});
