import express from 'express';
import { getDb } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { decryptText, encryptText, newId } from '../utils/crypto.js';

const router = express.Router();

router.get('/profile', requireAuth, requireRole('woman'), (req, res) => {
  const db = getDb();
  const user = db.prepare('SELECT id, name, email, phone, city, home_lat, home_lng FROM users WHERE id = ?').get(req.user.id);
  const profile = db.prepare('SELECT * FROM safety_profiles WHERE user_id = ?').get(req.user.id);

  res.json({
    user,
    safetyProfile: profile
      ? {
          bloodGroup: profile.blood_group,
          medicalNotes: decryptText(profile.medical_notes_enc),
          homeAddress: decryptText(profile.home_address_enc),
          emergencyInstructions: profile.emergency_instructions,
          silentMode: Boolean(profile.silent_mode),
          hasCancelPin: Boolean(profile.cancel_pin_enc),
          updatedAt: profile.updated_at,
        }
      : {
          bloodGroup: '',
          medicalNotes: '',
          homeAddress: '',
          emergencyInstructions: '',
          silentMode: false,
          hasCancelPin: false,
        },
  });
});

router.put('/profile', requireAuth, requireRole('woman'), (req, res) => {
  const {
    name,
    phone,
    city,
    bloodGroup = '',
    medicalNotes = '',
    homeAddress = '',
    emergencyInstructions = '',
    silentMode = false,
    cancelPin,
  } = req.body || {};

  const db = getDb();
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    if (name || phone || city) {
      const current = db.prepare('SELECT name, phone, city FROM users WHERE id = ?').get(req.user.id);
      db.prepare('UPDATE users SET name = ?, phone = ?, city = ? WHERE id = ?').run(
        name ? String(name).trim() : current.name,
        phone ? String(phone).trim() : current.phone,
        city ? String(city).trim() : current.city,
        req.user.id
      );
    }

    const existing = db.prepare('SELECT * FROM safety_profiles WHERE user_id = ?').get(req.user.id);
    const pinEnc =
      cancelPin !== undefined
        ? cancelPin
          ? encryptText(String(cancelPin).trim())
          : ''
        : existing?.cancel_pin_enc || '';

    if (existing) {
      db.prepare(
        `UPDATE safety_profiles
         SET blood_group = ?, medical_notes_enc = ?, home_address_enc = ?, emergency_instructions = ?, silent_mode = ?, cancel_pin_enc = ?, updated_at = ?
         WHERE user_id = ?`
      ).run(
        String(bloodGroup),
        encryptText(medicalNotes),
        encryptText(homeAddress),
        String(emergencyInstructions),
        silentMode ? 1 : 0,
        pinEnc,
        now,
        req.user.id
      );
    } else {
      db.prepare(
        `INSERT INTO safety_profiles (user_id, blood_group, medical_notes_enc, home_address_enc, emergency_instructions, silent_mode, cancel_pin_enc, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        req.user.id,
        String(bloodGroup),
        encryptText(medicalNotes),
        encryptText(homeAddress),
        String(emergencyInstructions),
        silentMode ? 1 : 0,
        pinEnc,
        now
      );
    }
    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: 'Could not update safety profile.' });
  }

  const profile = db.prepare('SELECT * FROM safety_profiles WHERE user_id = ?').get(req.user.id);
  const user = db.prepare('SELECT id, name, email, phone, city FROM users WHERE id = ?').get(req.user.id);
  res.json({
    user,
    safetyProfile: {
      bloodGroup: profile.blood_group,
      medicalNotes: decryptText(profile.medical_notes_enc),
      homeAddress: decryptText(profile.home_address_enc),
      emergencyInstructions: profile.emergency_instructions,
      silentMode: Boolean(profile.silent_mode),
      hasCancelPin: Boolean(profile.cancel_pin_enc),
      updatedAt: profile.updated_at,
    },
  });
});

router.get('/contacts', requireAuth, requireRole('woman'), (req, res) => {
  const db = getDb();
  const contacts = db
    .prepare('SELECT * FROM emergency_contacts WHERE user_id = ? ORDER BY priority ASC, created_at ASC')
    .all(req.user.id)
    .map((c) => ({
      id: c.id,
      name: c.name,
      relationship: c.relationship,
      phone: c.phone,
      email: c.email,
      priority: c.priority,
      notifyOnSos: Boolean(c.notify_on_sos),
      createdAt: c.created_at,
    }));
  res.json({ contacts });
});

router.post('/contacts', requireAuth, requireRole('woman'), (req, res) => {
  const { name, relationship, phone, email = '', priority = 1, notifyOnSos = true } = req.body || {};
  if (!name || !relationship || !phone) {
    return res.status(400).json({ error: 'Contact name, relationship, and phone are required.' });
  }
  const db = getDb();
  const id = newId('cnt');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO emergency_contacts (id, user_id, name, relationship, phone, email, priority, notify_on_sos, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, req.user.id, String(name).trim(), String(relationship).trim(), String(phone).trim(), String(email).trim(), Number(priority) || 1, notifyOnSos ? 1 : 0, now);

  res.status(201).json({
    contact: {
      id,
      name: String(name).trim(),
      relationship: String(relationship).trim(),
      phone: String(phone).trim(),
      email: String(email).trim(),
      priority: Number(priority) || 1,
      notifyOnSos: Boolean(notifyOnSos),
      createdAt: now,
    },
  });
});

router.delete('/contacts/:id', requireAuth, requireRole('woman'), (req, res) => {
  const db = getDb();
  const result = db.prepare('DELETE FROM emergency_contacts WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Emergency contact not found.' });
  }
  res.json({ deleted: true });
});

export default router;
