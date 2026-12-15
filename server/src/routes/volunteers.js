import express from 'express';
import { getDb } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { estimateEtaMinutes, haversineKm, isValidCoords } from '../utils/geo.js';

const router = express.Router();

router.get('/me', requireAuth, requireRole('volunteer'), (req, res) => {
  const db = getDb();
  const vol = db.prepare('SELECT * FROM volunteers WHERE user_id = ?').get(req.user.id);
  if (!vol) {
    return res.status(404).json({ error: 'Volunteer profile not found.' });
  }
  res.json({
    volunteer: {
      id: vol.id,
      badgeNumber: vol.badge_number,
      responderType: vol.responder_type,
      organization: vol.organization,
      verificationStatus: vol.verification_status,
      idDocumentRef: vol.id_document_ref,
      skills: vol.skills,
      availability: vol.availability,
      currentLat: vol.current_lat,
      currentLng: vol.current_lng,
      verifiedAt: vol.verified_at,
    },
  });
});

router.patch('/me', requireAuth, requireRole('volunteer'), (req, res) => {
  const { availability, lat, lng, skills, organization } = req.body || {};
  const db = getDb();
  const vol = db.prepare('SELECT * FROM volunteers WHERE user_id = ?').get(req.user.id);
  if (!vol) {
    return res.status(404).json({ error: 'Volunteer profile not found.' });
  }

  const nextAvailability =
    availability && ['available', 'busy', 'offline'].includes(availability)
      ? availability
      : vol.availability;
  const nextLat = lat !== undefined && isValidCoords(Number(lat), Number(lng)) ? Number(lat) : vol.current_lat;
  const nextLng = lng !== undefined && isValidCoords(Number(lat), Number(lng)) ? Number(lng) : vol.current_lng;

  db.prepare(
    `UPDATE volunteers
     SET availability = ?, current_lat = ?, current_lng = ?, skills = ?, organization = ?
     WHERE id = ?`
  ).run(
    nextAvailability,
    nextLat,
    nextLng,
    skills !== undefined ? String(skills) : vol.skills,
    organization !== undefined ? String(organization) : vol.organization,
    vol.id
  );

  const updated = db.prepare('SELECT * FROM volunteers WHERE id = ?').get(vol.id);
  res.json({
    volunteer: {
      id: updated.id,
      badgeNumber: updated.badge_number,
      responderType: updated.responder_type,
      organization: updated.organization,
      verificationStatus: updated.verification_status,
      skills: updated.skills,
      availability: updated.availability,
      currentLat: updated.current_lat,
      currentLng: updated.current_lng,
    },
  });
});

router.get('/nearby', requireAuth, (req, res) => {
  const lat = req.query.lat !== undefined ? Number(req.query.lat) : req.user.home_lat;
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : req.user.home_lng;

  const db = getDb();
  const allRows = db
    .prepare(
      `SELECT v.id, v.badge_number, v.responder_type, v.organization, v.skills, v.availability, v.current_lat, v.current_lng, u.name, u.city
       FROM volunteers v
       JOIN users u ON u.id = v.user_id
       WHERE v.verification_status = 'verified' AND u.status = 'active'`
    )
    .all()
    .map((v) => {
      const distanceKm = isValidCoords(lat, lng) ? haversineKm(lat, lng, v.current_lat, v.current_lng) : null;
      return {
        id: v.id,
        name: v.name,
        city: v.city,
        badgeNumber: v.badge_number,
        responderType: v.responder_type,
        organization: v.organization,
        skills: v.skills,
        availability: v.availability,
        lat: v.current_lat,
        lng: v.current_lng,
        distanceKm,
        etaMinutes: estimateEtaMinutes(distanceKm),
        isLocal: distanceKm !== null && distanceKm <= 60,
      };
    })
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

  const localRows = allRows.filter((r) => r.isLocal);
  res.json({
    responders: localRows,
    nearestRegional: localRows.length === 0 ? allRows.slice(0, 3) : [],
    localCount: localRows.length,
    totalVerifiedCount: allRows.length,
  });
});

export default router;
