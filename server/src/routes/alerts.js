import express from 'express';
import { getDb } from '../db.js';
import { eventBus } from '../events.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { enrichAlert } from '../services/alertService.js';
import { reverseGeocode } from '../services/locationService.js';
import { decryptText, newId } from '../utils/crypto.js';
import { haversineKm, isValidCoords } from '../utils/geo.js';

const router = express.Router();

const VOLUNTEER_STATUS_TRANSITIONS = ['dispatched', 'en_route', 'arrived', 'assisting', 'resolved'];

router.get('/track/:shareToken', (req, res) => {
  const db = getDb();
  const alert = db.prepare('SELECT * FROM alerts WHERE share_token = ?').get(req.params.shareToken);
  if (!alert) {
    return res.status(404).json({ error: 'Live tracking link not found or expired.' });
  }
  const enriched = enrichAlert(alert);
  res.json({
    tracking: {
      id: enriched.id,
      shareToken: enriched.shareToken,
      status: enriched.status,
      severity: enriched.severity,
      category: enriched.category,
      userName: enriched.user?.name || 'SafeHer Member',
      latestLat: enriched.latestLat,
      latestLng: enriched.latestLng,
      addressLabel: enriched.addressLabel,
      assignedVolunteer: enriched.assignedVolunteer
        ? {
            name: enriched.assignedVolunteer.name,
            badgeNumber: enriched.assignedVolunteer.badgeNumber,
            organization: enriched.assignedVolunteer.organization,
            currentLat: enriched.assignedVolunteer.currentLat,
            currentLng: enriched.assignedVolunteer.currentLng,
            etaMinutes: enriched.assignedVolunteer.etaMinutes,
          }
        : null,
      locationTrail: enriched.locationTrail,
      events: enriched.events,
      createdAt: enriched.createdAt,
      updatedAt: enriched.updatedAt,
      resolvedAt: enriched.resolvedAt,
    },
  });
});

router.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const { status } = req.query;

  if (req.user.role === 'woman') {
    const rows = db
      .prepare('SELECT * FROM alerts WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user.id);
    const filtered = status ? rows.filter((r) => r.status === status) : rows;
    return res.json({ alerts: filtered.map((r) => enrichAlert(r)) });
  }

  if (req.user.role === 'volunteer') {
    const vol = db.prepare('SELECT * FROM volunteers WHERE user_id = ?').get(req.user.id);
    if (!vol) {
      return res.status(404).json({ error: 'Volunteer profile not found.' });
    }
    if (vol.verification_status !== 'verified') {
      return res.json({
        verificationRequired: true,
        verificationStatus: vol.verification_status,
        alerts: [],
      });
    }

    const viewerCoords = { lat: vol.current_lat, lng: vol.current_lng };
    const rows = db
      .prepare(
        `SELECT a.* FROM alerts a
         WHERE (
           (a.status = 'active' AND a.assigned_volunteer_id IS NULL AND NOT EXISTS (
             SELECT 1 FROM volunteer_declines d WHERE d.alert_id = a.id AND d.volunteer_id = ?
           ))
           OR a.assigned_volunteer_id = ?
         )
         ORDER BY CASE WHEN a.status IN ('active','dispatched','en_route','arrived','assisting') THEN 0 ELSE 1 END, a.created_at DESC`
      )
      .all(vol.id, vol.id);

    const alerts = rows
      .map((r) => enrichAlert(r, viewerCoords))
      .sort((a, b) => {
        const aActive = !['resolved', 'cancelled'].includes(a.status);
        const bActive = !['resolved', 'cancelled'].includes(b.status);
        if (aActive !== bActive) return aActive ? -1 : 1;
        return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
      });

    return res.json({
      verificationRequired: false,
      verificationStatus: vol.verification_status,
      volunteer: {
        id: vol.id,
        badgeNumber: vol.badge_number,
        availability: vol.availability,
        currentLat: vol.current_lat,
        currentLng: vol.current_lng,
      },
      alerts,
    });
  }

  // Admin: view all alerts for coordination
  const rows = db.prepare('SELECT * FROM alerts ORDER BY created_at DESC').all();
  const filtered = status ? rows.filter((r) => r.status === status) : rows;
  return res.json({ alerts: filtered.map((r) => enrichAlert(r)) });
});

router.post('/', requireAuth, requireRole('woman'), async (req, res) => {
  const {
    lat,
    lng,
    category = 'SOS Distress',
    severity = 'critical',
    message = 'Immediate emergency assistance requested.',
    addressLabel,
    silentAlert,
  } = req.body || {};

  const db = getDb();
  const parsedLat = lat !== undefined ? Number(lat) : req.user.home_lat;
  const parsedLng = lng !== undefined ? Number(lng) : req.user.home_lng;

  if (!isValidCoords(parsedLat, parsedLng)) {
    return res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
  }

  let resolvedAddress = addressLabel ? String(addressLabel).trim() : '';
  if (!resolvedAddress || resolvedAddress === 'Live GPS Location') {
    const geo = await reverseGeocode(parsedLat, parsedLng);
    resolvedAddress = geo?.shortLabel || geo?.label || `GPS ${parsedLat.toFixed(4)}, ${parsedLng.toFixed(4)}`;
  }

  const profile = db.prepare('SELECT silent_mode FROM safety_profiles WHERE user_id = ?').get(req.user.id);
  const isSilent = silentAlert !== undefined ? Boolean(silentAlert) : Boolean(profile?.silent_mode);
  const validSeverity = ['critical', 'high', 'medium'].includes(severity) ? severity : 'critical';

  const now = new Date().toISOString();
  const alertId = newId('alt');
  const shareToken = newId('trk');

  const contacts = db
    .prepare('SELECT id, name, phone, relationship FROM emergency_contacts WHERE user_id = ? AND notify_on_sos = 1')
    .all(req.user.id);

  const nearbyVerifiedVols = db
    .prepare(
      `SELECT v.id, v.current_lat, v.current_lng, u.name
       FROM volunteers v
       JOIN users u ON u.id = v.user_id
       WHERE v.verification_status = 'verified' AND v.availability != 'offline' AND u.status = 'active'`
    )
    .all()
    .map((v) => ({
      id: v.id,
      name: v.name,
      distanceKm: haversineKm(parsedLat, parsedLng, v.current_lat, v.current_lng),
    }))
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO alerts (id, user_id, share_token, status, severity, category, message, silent_alert, initial_lat, initial_lng, latest_lat, latest_lng, address_label, created_at, updated_at)
       VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      alertId,
      req.user.id,
      shareToken,
      validSeverity,
      String(category),
      String(message),
      isSilent ? 1 : 0,
      parsedLat,
      parsedLng,
      parsedLat,
      parsedLng,
      String(resolvedAddress),
      now,
      now
    );

    db.prepare(
      `INSERT INTO locations (id, alert_id, user_id, role, lat, lng, accuracy_m, speed_kmh, heading, recorded_at)
       VALUES (?, ?, ?, 'woman', ?, ?, 8, 0, 0, ?)`
    ).run(newId('loc'), alertId, req.user.id, parsedLat, parsedLng, now);

    db.prepare(
      `INSERT INTO alert_events (id, alert_id, actor_id, actor_role, event_type, note, created_at)
       VALUES (?, ?, ?, 'woman', 'SOS_TRIGGERED', ?, ?)`
    ).run(newId('evt'), alertId, req.user.id, `${isSilent ? 'Silent ' : ''}SOS alert dispatched (${category}).`, now);

    db.prepare(
      `INSERT INTO alert_events (id, alert_id, actor_id, actor_role, event_type, note, created_at)
       VALUES (?, ?, 'system', 'system', 'CONTACTS_NOTIFIED', ?, ?)`
    ).run(
      newId('evt'),
      alertId,
      contacts.length > 0
        ? `Live alert & tracking link dispatched to ${contacts.length} emergency contact(s): ${contacts.map((c) => c.name).join(', ')}.`
        : 'No trusted emergency contacts configured yet; broadcasted to nearby verified responders.',
      now
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: 'Failed to dispatch SOS alert.' });
  }

  const createdRow = db.prepare('SELECT * FROM alerts WHERE id = ?').get(alertId);
  const enriched = enrichAlert(createdRow);
  eventBus.emitAlertEvent('alert:created', enriched);

  const localNearby = nearbyVerifiedVols.filter((v) => v.distanceKm !== null && v.distanceKm <= 60);

  res.status(201).json({
    alert: enriched,
    nearbyRespondersCount: localNearby.length,
    totalVerifiedRespondersCount: nearbyVerifiedVols.length,
    regionalFallbackActive: localNearby.length === 0,
    notifiedContacts: contacts,
  });
});

router.get('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const alert = db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id);
  if (!alert) {
    return res.status(404).json({ error: 'Alert not found.' });
  }
  if (req.user.role === 'woman' && alert.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Not authorized to view this alert.' });
  }
  if (req.user.role === 'volunteer') {
    const vol = db.prepare('SELECT * FROM volunteers WHERE user_id = ?').get(req.user.id);
    if (!vol || vol.verification_status !== 'verified') {
      return res.status(403).json({ error: 'Verified responder status required.' });
    }
    return res.json({ alert: enrichAlert(alert, { lat: vol.current_lat, lng: vol.current_lng }) });
  }
  res.json({ alert: enrichAlert(alert) });
});

router.post('/:id/location', requireAuth, (req, res) => {
  const { lat, lng, accuracyM = 10, speedKmh = 0, heading = 0, addressLabel } = req.body || {};
  const parsedLat = Number(lat);
  const parsedLng = Number(lng);
  if (!isValidCoords(parsedLat, parsedLng)) {
    return res.status(400).json({ error: 'Valid lat and lng are required.' });
  }

  const db = getDb();
  const alert = db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id);
  if (!alert) {
    return res.status(404).json({ error: 'Alert not found.' });
  }
  if (['resolved', 'cancelled'].includes(alert.status)) {
    return res.status(400).json({ error: 'Cannot push live location to a closed alert.' });
  }

  const now = new Date().toISOString();

  if (req.user.role === 'woman') {
    if (alert.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to update this alert.' });
    }
    db.prepare(
      'UPDATE alerts SET latest_lat = ?, latest_lng = ?, address_label = COALESCE(?, address_label), updated_at = ? WHERE id = ?'
    ).run(parsedLat, parsedLng, addressLabel || null, now, alert.id);
  } else if (req.user.role === 'volunteer') {
    const vol = db.prepare('SELECT * FROM volunteers WHERE user_id = ?').get(req.user.id);
    if (!vol || alert.assigned_volunteer_id !== vol.id) {
      return res.status(403).json({ error: 'Only the assigned responder can stream responder location.' });
    }
    db.prepare('UPDATE volunteers SET current_lat = ?, current_lng = ? WHERE id = ?').run(parsedLat, parsedLng, vol.id);
    db.prepare('UPDATE alerts SET updated_at = ? WHERE id = ?').run(now, alert.id);
  } else {
    return res.status(403).json({ error: 'Only alert owner or assigned responder can update live coordinates.' });
  }

  db.prepare(
    `INSERT INTO locations (id, alert_id, user_id, role, lat, lng, accuracy_m, speed_kmh, heading, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(newId('loc'), alert.id, req.user.id, req.user.role, parsedLat, parsedLng, Number(accuracyM) || 10, Number(speedKmh) || 0, Number(heading) || 0, now);

  const updated = enrichAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(alert.id));
  eventBus.emitAlertEvent('alert:location', updated);
  res.json({ alert: updated });
});

router.post('/:id/accept', requireAuth, requireRole('volunteer'), (req, res) => {
  const db = getDb();
  const vol = db.prepare('SELECT * FROM volunteers WHERE user_id = ?').get(req.user.id);
  if (!vol) {
    return res.status(404).json({ error: 'Volunteer profile not found.' });
  }
  if (vol.verification_status !== 'verified') {
    return res.status(403).json({ error: 'Your volunteer verification must be approved by an Admin before accepting alerts.' });
  }

  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    const result = db
      .prepare(
        `UPDATE alerts
         SET assigned_volunteer_id = ?, status = 'dispatched', accepted_at = ?, updated_at = ?
         WHERE id = ? AND status = 'active' AND assigned_volunteer_id IS NULL`
      )
      .run(vol.id, now, now, req.params.id);

    if (result.changes === 0) {
      db.exec('ROLLBACK');
      const existing = db.prepare('SELECT id, status, assigned_volunteer_id FROM alerts WHERE id = ?').get(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: 'Alert not found.' });
      }
      return res.status(409).json({ error: 'Alert was already accepted by another responder or closed.' });
    }

    db.prepare(`UPDATE volunteers SET availability = 'busy' WHERE id = ?`).run(vol.id);
    db.prepare(
      `INSERT INTO alert_events (id, alert_id, actor_id, actor_role, event_type, note, created_at)
       VALUES (?, ?, ?, 'volunteer', 'RESPONDER_ACCEPTED', ?, ?)`
    ).run(newId('evt'), req.params.id, req.user.id, `${req.user.name} (${vol.organization}, Badge ${vol.badge_number}) accepted and dispatched.`, now);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: 'Failed to accept emergency request.' });
  }

  const updated = enrichAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id), {
    lat: vol.current_lat,
    lng: vol.current_lng,
  });
  eventBus.emitAlertEvent('alert:updated', updated);
  res.json({ alert: updated });
});

router.post('/:id/decline', requireAuth, requireRole('volunteer'), (req, res) => {
  const { reason = 'Too far / unavailable' } = req.body || {};
  const db = getDb();
  const vol = db.prepare('SELECT * FROM volunteers WHERE user_id = ?').get(req.user.id);
  if (!vol || vol.verification_status !== 'verified') {
    return res.status(403).json({ error: 'Verified volunteer profile required.' });
  }

  const alert = db.prepare('SELECT id FROM alerts WHERE id = ?').get(req.params.id);
  if (!alert) {
    return res.status(404).json({ error: 'Alert not found.' });
  }

  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR REPLACE INTO volunteer_declines (alert_id, volunteer_id, reason, declined_at)
     VALUES (?, ?, ?, ?)`
  ).run(alert.id, vol.id, String(reason), now);

  db.prepare(
    `INSERT INTO alert_events (id, alert_id, actor_id, actor_role, event_type, note, created_at)
     VALUES (?, ?, ?, 'volunteer', 'RESPONDER_DECLINED', ?, ?)`
  ).run(newId('evt'), alert.id, req.user.id, `${req.user.name} declined (${reason}). Rerouting to nearby responders.`, now);

  res.json({ declined: true });
});

router.patch('/:id/status', requireAuth, (req, res) => {
  const { status, note = '', cancelPin } = req.body || {};
  if (!status) {
    return res.status(400).json({ error: 'New status is required.' });
  }

  const db = getDb();
  const alert = db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id);
  if (!alert) {
    return res.status(404).json({ error: 'Alert not found.' });
  }

  if (req.user.role === 'woman') {
    if (alert.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to update this alert.' });
    }
    if (!['resolved', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Users can mark an alert as resolved or cancelled.' });
    }
    if (status === 'cancelled') {
      const profile = db.prepare('SELECT cancel_pin_enc FROM safety_profiles WHERE user_id = ?').get(req.user.id);
      const savedPin = profile?.cancel_pin_enc ? decryptText(profile.cancel_pin_enc) : '';
      if (savedPin && cancelPin && String(cancelPin).trim() !== savedPin) {
        return res.status(403).json({ error: 'Safety cancel PIN does not match.' });
      }
    }
  } else if (req.user.role === 'volunteer') {
    const vol = db.prepare('SELECT * FROM volunteers WHERE user_id = ?').get(req.user.id);
    if (!vol || alert.assigned_volunteer_id !== vol.id) {
      return res.status(403).json({ error: 'Only the assigned responder can update response status.' });
    }
    if (!VOLUNTEER_STATUS_TRANSITIONS.includes(status)) {
      return res.status(400).json({ error: `Invalid responder status '${status}'.` });
    }
  } else if (req.user.role === 'admin') {
    if (!['active', 'dispatched', 'en_route', 'arrived', 'assisting', 'resolved', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: `Invalid status '${status}'.` });
    }
  }

  const now = new Date().toISOString();
  const isClosing = ['resolved', 'cancelled'].includes(status);

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE alerts
       SET status = ?, resolved_at = CASE WHEN ? THEN COALESCE(resolved_at, ?) ELSE resolved_at END, updated_at = ?
       WHERE id = ?`
    ).run(status, isClosing ? 1 : 0, now, now, alert.id);

    if (isClosing && alert.assigned_volunteer_id) {
      db.prepare(`UPDATE volunteers SET availability = 'available' WHERE id = ?`).run(alert.assigned_volunteer_id);
    }

    db.prepare(
      `INSERT INTO alert_events (id, alert_id, actor_id, actor_role, event_type, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      newId('evt'),
      alert.id,
      req.user.id,
      req.user.role,
      `STATUS_${String(status).toUpperCase()}`,
      note || `Status updated to ${status.replace('_', ' ')} by ${req.user.name}.`,
      now
    );

    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: 'Failed to update alert status.' });
  }

  const updated = enrichAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(alert.id));
  eventBus.emitAlertEvent('alert:updated', updated);
  res.json({ alert: updated });
});

export default router;
