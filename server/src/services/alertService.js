import { getDb } from '../db.js';
import { decryptText } from '../utils/crypto.js';
import { estimateEtaMinutes, haversineKm } from '../utils/geo.js';

export function enrichAlert(alertRow, viewerCoords = null) {
  if (!alertRow) return null;
  const db = getDb();

  const user = db
    .prepare('SELECT id, name, phone, email, city FROM users WHERE id = ?')
    .get(alertRow.user_id);

  const profile = db
    .prepare('SELECT blood_group, medical_notes_enc, home_address_enc, emergency_instructions FROM safety_profiles WHERE user_id = ?')
    .get(alertRow.user_id);

  const contacts = db
    .prepare('SELECT id, name, relationship, phone, priority, notify_on_sos FROM emergency_contacts WHERE user_id = ? ORDER BY priority ASC')
    .all(alertRow.user_id);

  let assignedVolunteer = null;
  if (alertRow.assigned_volunteer_id) {
    const v = db
      .prepare(
        `SELECT v.id, v.user_id, v.badge_number, v.responder_type, v.organization, v.verification_status,
                v.availability, v.current_lat, v.current_lng, u.name, u.phone
         FROM volunteers v
         JOIN users u ON u.id = v.user_id
         WHERE v.id = ?`
      )
      .get(alertRow.assigned_volunteer_id);
    if (v) {
      const distToIncidentKm = haversineKm(v.current_lat, v.current_lng, alertRow.latest_lat, alertRow.latest_lng);
      assignedVolunteer = {
        id: v.id,
        userId: v.user_id,
        name: v.name,
        phone: v.phone,
        badgeNumber: v.badge_number,
        responderType: v.responder_type,
        organization: v.organization,
        verificationStatus: v.verification_status,
        currentLat: v.current_lat,
        currentLng: v.current_lng,
        distanceKm: distToIncidentKm,
        etaMinutes: estimateEtaMinutes(distToIncidentKm),
      };
    }
  }

  const locations = db
    .prepare('SELECT id, role, lat, lng, accuracy_m, speed_kmh, recorded_at FROM locations WHERE alert_id = ? ORDER BY recorded_at ASC')
    .all(alertRow.id);

  const events = db
    .prepare('SELECT id, actor_id, actor_role, event_type, note, created_at FROM alert_events WHERE alert_id = ? ORDER BY created_at ASC')
    .all(alertRow.id);

  const distanceKm =
    viewerCoords && viewerCoords.lat !== undefined && viewerCoords.lng !== undefined
      ? haversineKm(viewerCoords.lat, viewerCoords.lng, alertRow.latest_lat, alertRow.latest_lng)
      : null;

  const responseSeconds =
    alertRow.accepted_at && alertRow.created_at
      ? Math.max(1, Math.round((new Date(alertRow.accepted_at).getTime() - new Date(alertRow.created_at).getTime()) / 1000))
      : null;

  return {
    id: alertRow.id,
    userId: alertRow.user_id,
    shareToken: alertRow.share_token,
    status: alertRow.status,
    severity: alertRow.severity,
    category: alertRow.category,
    message: alertRow.message,
    silentAlert: Boolean(alertRow.silent_alert),
    initialLat: alertRow.initial_lat,
    initialLng: alertRow.initial_lng,
    latestLat: alertRow.latest_lat,
    latestLng: alertRow.latest_lng,
    addressLabel: alertRow.address_label,
    assignedVolunteerId: alertRow.assigned_volunteer_id,
    assignedVolunteer,
    acceptedAt: alertRow.accepted_at,
    resolvedAt: alertRow.resolved_at,
    createdAt: alertRow.created_at,
    updatedAt: alertRow.updated_at,
    responseSeconds,
    distanceKm,
    etaMinutes: estimateEtaMinutes(distanceKm),
    user: user
      ? {
          id: user.id,
          name: user.name,
          phone: user.phone,
          city: user.city,
        }
      : null,
    safetyBrief: profile
      ? {
          bloodGroup: profile.blood_group || 'Not specified',
          medicalNotes: decryptText(profile.medical_notes_enc) || 'None listed',
          emergencyInstructions: profile.emergency_instructions || '',
        }
      : null,
    notifiedContactsCount: contacts.filter((c) => c.notify_on_sos).length,
    emergencyContacts: contacts,
    locationTrail: locations,
    events,
  };
}
