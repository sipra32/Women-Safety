import express from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { decryptText, encryptText, hashPassword, newId, signToken, verifyPassword } from '../utils/crypto.js';

const router = express.Router();

function buildUserResponse(db, userRow) {
  const base = {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    phone: userRow.phone,
    role: userRow.role,
    status: userRow.status,
    city: userRow.city,
    homeLat: userRow.home_lat,
    homeLng: userRow.home_lng,
    createdAt: userRow.created_at,
  };

  if (userRow.role === 'woman') {
    const profile = db.prepare('SELECT * FROM safety_profiles WHERE user_id = ?').get(userRow.id);
    const contactsCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM emergency_contacts WHERE user_id = ?')
      .get(userRow.id).cnt;
    base.safetyProfile = profile
      ? {
          bloodGroup: profile.blood_group,
          medicalNotes: decryptText(profile.medical_notes_enc),
          homeAddress: decryptText(profile.home_address_enc),
          emergencyInstructions: profile.emergency_instructions,
          silentMode: Boolean(profile.silent_mode),
          hasCancelPin: Boolean(profile.cancel_pin_enc),
          updatedAt: profile.updated_at,
        }
      : null;
    base.contactsCount = contactsCount;
  }

  if (userRow.role === 'volunteer') {
    const vol = db.prepare('SELECT * FROM volunteers WHERE user_id = ?').get(userRow.id);
    base.volunteerProfile = vol
      ? {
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
        }
      : null;
  }

  return base;
}

router.post('/register', (req, res) => {
  const {
    name,
    email,
    phone,
    password,
    role = 'woman',
    city = 'Bengaluru',
    responderType = 'volunteer',
    organization = 'Community Safety Network',
    idDocumentRef = '',
    skills = 'Crisis Support, First Aid',
    lat = 12.9716,
    lng = 77.5946,
  } = req.body || {};

  if (!name || !email || !phone || !password) {
    return res.status(400).json({ error: 'Name, email, phone, and password are required.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (!['woman', 'volunteer'].includes(role)) {
    return res.status(400).json({ error: 'Public registration is allowed only for woman or volunteer roles.' });
  }

  const db = getDb();
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const now = new Date().toISOString();
  const userId = newId('usr');
  const passwordHash = hashPassword(password);
  const parsedLat = Number(lat) || 12.9716;
  const parsedLng = Number(lng) || 77.5946;

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO users (id, name, email, phone, password_hash, role, status, city, home_lat, home_lng, created_at, last_active_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`
    ).run(userId, String(name).trim(), normalizedEmail, String(phone).trim(), passwordHash, role, city, parsedLat, parsedLng, now, now);

    if (role === 'woman') {
      db.prepare(
        `INSERT INTO safety_profiles (user_id, blood_group, medical_notes_enc, home_address_enc, emergency_instructions, silent_mode, cancel_pin_enc, updated_at)
         VALUES (?, '', ?, ?, '', 0, '', ?)`
      ).run(userId, encryptText(''), encryptText(''), now);
    } else if (role === 'volunteer') {
      const validType = ['volunteer', 'support_team', 'authority_liaison'].includes(responderType)
        ? responderType
        : 'volunteer';
      const badge = `SH-${validType === 'support_team' ? 'TEAM' : 'VOL'}-${Math.floor(100 + Math.random() * 900)}`;
      db.prepare(
        `INSERT INTO volunteers (id, user_id, badge_number, responder_type, organization, verification_status, id_document_ref, skills, availability, current_lat, current_lng, created_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, 'available', ?, ?, ?)`
      ).run(newId('vol'), userId, badge, validType, organization, idDocumentRef || 'PENDING-ID-CHECK', skills, parsedLat, parsedLng, now);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: 'Failed to create account.' });
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const token = signToken({ sub: userRow.id, role: userRow.role });
  res.status(201).json({ token, user: buildUserResponse(db, userRow) });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const db = getDb();
  const normalizedEmail = String(email).trim().toLowerCase();
  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (userRow.status !== 'active') {
    return res.status(403).json({ error: 'Account is suspended. Contact administrator.' });
  }
  db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(new Date().toISOString(), userRow.id);
  const token = signToken({ sub: userRow.id, role: userRow.role });
  res.json({ token, user: buildUserResponse(db, userRow) });
});

router.get('/me', requireAuth, (req, res) => {
  const db = getDb();
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: buildUserResponse(db, userRow) });
});

export default router;
