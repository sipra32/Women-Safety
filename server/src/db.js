import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

let dbInstance = null;

export function initDb(dbPath = config.dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('woman', 'volunteer', 'admin')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
      city TEXT DEFAULT 'Bengaluru',
      home_lat REAL DEFAULT 12.9716,
      home_lng REAL DEFAULT 77.5946,
      created_at TEXT NOT NULL,
      last_active_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS safety_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      blood_group TEXT DEFAULT '',
      medical_notes_enc TEXT DEFAULT '',
      home_address_enc TEXT DEFAULT '',
      emergency_instructions TEXT DEFAULT '',
      silent_mode INTEGER NOT NULL DEFAULT 0,
      cancel_pin_enc TEXT DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS emergency_contacts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      relationship TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT DEFAULT '',
      priority INTEGER NOT NULL DEFAULT 1,
      notify_on_sos INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS volunteers (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      badge_number TEXT NOT NULL,
      responder_type TEXT NOT NULL DEFAULT 'volunteer' CHECK(responder_type IN ('volunteer', 'support_team', 'authority_liaison')),
      organization TEXT DEFAULT 'Community Safety Network',
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending', 'verified', 'rejected')),
      id_document_ref TEXT DEFAULT '',
      skills TEXT DEFAULT 'First Aid, Escort, Crisis Support',
      availability TEXT NOT NULL DEFAULT 'available' CHECK(availability IN ('available', 'busy', 'offline')),
      current_lat REAL DEFAULT 12.975,
      current_lng REAL DEFAULT 77.599,
      verified_by TEXT DEFAULT NULL,
      verified_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      share_token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'dispatched', 'en_route', 'arrived', 'assisting', 'resolved', 'cancelled')),
      severity TEXT NOT NULL DEFAULT 'critical' CHECK(severity IN ('critical', 'high', 'medium')),
      category TEXT NOT NULL DEFAULT 'SOS Distress',
      message TEXT DEFAULT '',
      silent_alert INTEGER NOT NULL DEFAULT 0,
      initial_lat REAL NOT NULL,
      initial_lng REAL NOT NULL,
      latest_lat REAL NOT NULL,
      latest_lng REAL NOT NULL,
      address_label TEXT DEFAULT 'Live GPS Coordinates',
      assigned_volunteer_id TEXT REFERENCES volunteers(id) ON DELETE SET NULL,
      accepted_at TEXT DEFAULT NULL,
      resolved_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS locations (
      id TEXT PRIMARY KEY,
      alert_id TEXT NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      accuracy_m REAL DEFAULT 12,
      speed_kmh REAL DEFAULT 0,
      heading REAL DEFAULT 0,
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS safety_resources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('safe_zone', 'police_desk', 'hospital', 'support_center', 'helpline_hub')),
      address TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Bengaluru',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      radius_m INTEGER NOT NULL DEFAULT 300,
      phone TEXT NOT NULL,
      hours TEXT NOT NULL DEFAULT '24x7',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_events (
      id TEXT PRIMARY KEY,
      alert_id TEXT NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
      actor_id TEXT,
      actor_role TEXT NOT NULL,
      event_type TEXT NOT NULL,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS volunteer_declines (
      alert_id TEXT NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
      volunteer_id TEXT NOT NULL REFERENCES volunteers(id) ON DELETE CASCADE,
      reason TEXT DEFAULT '',
      declined_at TEXT NOT NULL,
      PRIMARY KEY (alert_id, volunteer_id)
    );

    CREATE INDEX IF NOT EXISTS idx_alerts_user_id ON alerts(user_id);
    CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
    CREATE INDEX IF NOT EXISTS idx_locations_alert_id ON locations(alert_id);
    CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON emergency_contacts(user_id);
    CREATE INDEX IF NOT EXISTS idx_volunteers_status ON volunteers(verification_status);
  `);

  dbInstance = db;
  return db;
}

export function getDb() {
  if (!dbInstance) {
    return initDb();
  }
  return dbInstance;
}
