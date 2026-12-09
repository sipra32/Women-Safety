import express from 'express';
import { getDb } from '../db.js';
import { eventBus } from '../events.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { newId } from '../utils/crypto.js';
import { haversineKm, isValidCoords } from '../utils/geo.js';

const router = express.Router();

function formatResource(r, refLat, refLng) {
  const distanceKm = isValidCoords(refLat, refLng) ? haversineKm(refLat, refLng, r.lat, r.lng) : null;
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    address: r.address,
    city: r.city,
    lat: r.lat,
    lng: r.lng,
    radiusM: r.radius_m,
    phone: r.phone,
    hours: r.hours,
    isActive: Boolean(r.is_active),
    createdAt: r.created_at,
    distanceKm,
  };
}

router.get('/', requireAuth, (req, res) => {
  const lat = req.query.lat !== undefined ? Number(req.query.lat) : req.user.home_lat;
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : req.user.home_lng;
  const includeInactive = req.user.role === 'admin' && req.query.all === 'true';

  const db = getDb();
  const rows = includeInactive
    ? db.prepare('SELECT * FROM safety_resources ORDER BY created_at DESC').all()
    : db.prepare('SELECT * FROM safety_resources WHERE is_active = 1 ORDER BY created_at DESC').all();

  const resources = rows
    .map((r) => formatResource(r, lat, lng))
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

  res.json({ resources });
});

router.post('/', requireAuth, requireRole('admin'), (req, res) => {
  const {
    name,
    type = 'safe_zone',
    address,
    city = 'Bengaluru',
    lat,
    lng,
    radiusM = 350,
    phone,
    hours = '24x7',
  } = req.body || {};

  if (!name || !address || !phone || !isValidCoords(Number(lat), Number(lng))) {
    return res.status(400).json({ error: 'Name, address, phone, and valid lat/lng are required.' });
  }
  const validTypes = ['safe_zone', 'police_desk', 'hospital', 'support_center', 'helpline_hub'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({ error: 'Invalid safety resource type.' });
  }

  const db = getDb();
  const id = newId('res');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO safety_resources (id, name, type, address, city, lat, lng, radius_m, phone, hours, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(id, String(name).trim(), type, String(address).trim(), String(city).trim(), Number(lat), Number(lng), Number(radiusM) || 350, String(phone).trim(), String(hours).trim(), now);

  const created = formatResource(db.prepare('SELECT * FROM safety_resources WHERE id = ?').get(id));
  eventBus.emit('resource:updated', created);
  res.status(201).json({ resource: created });
});

router.patch('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM safety_resources WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Safety resource not found.' });
  }

  const { name, type, address, city, lat, lng, radiusM, phone, hours, isActive } = req.body || {};
  db.prepare(
    `UPDATE safety_resources
     SET name = ?, type = ?, address = ?, city = ?, lat = ?, lng = ?, radius_m = ?, phone = ?, hours = ?, is_active = ?
     WHERE id = ?`
  ).run(
    name !== undefined ? String(name).trim() : existing.name,
    type !== undefined ? String(type) : existing.type,
    address !== undefined ? String(address).trim() : existing.address,
    city !== undefined ? String(city).trim() : existing.city,
    lat !== undefined ? Number(lat) : existing.lat,
    lng !== undefined ? Number(lng) : existing.lng,
    radiusM !== undefined ? Number(radiusM) : existing.radius_m,
    phone !== undefined ? String(phone).trim() : existing.phone,
    hours !== undefined ? String(hours).trim() : existing.hours,
    isActive !== undefined ? (isActive ? 1 : 0) : existing.is_active,
    existing.id
  );

  const updated = formatResource(db.prepare('SELECT * FROM safety_resources WHERE id = ?').get(existing.id));
  eventBus.emit('resource:updated', updated);
  res.json({ resource: updated });
});

router.delete('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const result = db.prepare('DELETE FROM safety_resources WHERE id = ?').run(req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Safety resource not found.' });
  }
  eventBus.emit('resource:updated', { id: req.params.id, deleted: true });
  res.json({ deleted: true });
});

export default router;
