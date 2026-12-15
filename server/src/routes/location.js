import express from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { reverseGeocode, searchLocations } from '../services/locationService.js';
import { isValidCoords } from '../utils/geo.js';

const router = express.Router();

router.get('/search', requireAuth, async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return res.json({ results: [] });
  }
  const results = await searchLocations(q);
  res.json({ results });
});

router.get('/reverse', requireAuth, async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!isValidCoords(lat, lng)) {
    return res.status(400).json({ error: 'Valid lat and lng are required.' });
  }
  const address = await reverseGeocode(lat, lng);
  res.json({ address });
});

router.patch('/current', requireAuth, (req, res) => {
  const { lat, lng, city } = req.body || {};
  const parsedLat = Number(lat);
  const parsedLng = Number(lng);
  if (!isValidCoords(parsedLat, parsedLng)) {
    return res.status(400).json({ error: 'Valid lat and lng are required.' });
  }

  const db = getDb();
  const nextCity = city ? String(city).trim() : req.user.city;
  db.prepare('UPDATE users SET home_lat = ?, home_lng = ?, city = ? WHERE id = ?').run(
    parsedLat,
    parsedLng,
    nextCity,
    req.user.id
  );

  if (req.user.role === 'volunteer') {
    db.prepare('UPDATE volunteers SET current_lat = ?, current_lng = ? WHERE user_id = ?').run(
      parsedLat,
      parsedLng,
      req.user.id
    );
  }

  res.json({
    location: {
      lat: parsedLat,
      lng: parsedLng,
      city: nextCity,
    },
  });
});

export default router;
