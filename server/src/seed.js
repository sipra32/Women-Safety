import { getDb, initDb } from './db.js';
import { encryptText, hashPassword, newId } from './utils/crypto.js';

export function seedDatabase({ force = false } = {}) {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (count > 0 && !force) {
    return { seeded: false, reason: 'Database already populated' };
  }

  if (force) {
    db.exec(`
      DELETE FROM volunteer_declines;
      DELETE FROM alert_events;
      DELETE FROM locations;
      DELETE FROM alerts;
      DELETE FROM emergency_contacts;
      DELETE FROM volunteers;
      DELETE FROM safety_profiles;
      DELETE FROM safety_resources;
      DELETE FROM users;
    `);
  }

  const now = Date.now();
  const iso = (offsetMs = 0) => new Date(now + offsetMs).toISOString();
  const demoPass = hashPassword('SafeHer@123');

  const insertUser = db.prepare(`
    INSERT INTO users (id, name, email, phone, password_hash, role, status, city, home_lat, home_lng, created_at, last_active_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertProfile = db.prepare(`
    INSERT INTO safety_profiles (user_id, blood_group, medical_notes_enc, home_address_enc, emergency_instructions, silent_mode, cancel_pin_enc, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertContact = db.prepare(`
    INSERT INTO emergency_contacts (id, user_id, name, relationship, phone, email, priority, notify_on_sos, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertVolunteer = db.prepare(`
    INSERT INTO volunteers (id, user_id, badge_number, responder_type, organization, verification_status, id_document_ref, skills, availability, current_lat, current_lng, verified_by, verified_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertResource = db.prepare(`
    INSERT INTO safety_resources (id, name, type, address, city, lat, lng, radius_m, phone, hours, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertAlert = db.prepare(`
    INSERT INTO alerts (id, user_id, share_token, status, severity, category, message, silent_alert, initial_lat, initial_lng, latest_lat, latest_lng, address_label, assigned_volunteer_id, accepted_at, resolved_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertLocation = db.prepare(`
    INSERT INTO locations (id, alert_id, user_id, role, lat, lng, accuracy_m, speed_kmh, heading, recorded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertEvent = db.prepare(`
    INSERT INTO alert_events (id, alert_id, actor_id, actor_role, event_type, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  // Users
  const woman1 = 'usr_woman_ananya';
  const woman2 = 'usr_woman_meera';
  const vol1User = 'usr_vol_kavya';
  const vol2User = 'usr_vol_rohan';
  const vol3User = 'usr_vol_neha_pending';
  const admin1 = 'usr_admin_priya';

  insertUser.run(woman1, 'Ananya Sharma', 'ananya@safeher.app', '+91 98450 11223', demoPass, 'woman', 'active', 'Bengaluru', 12.9716, 77.5946, iso(-86400000 * 25), iso(-120000));
  insertUser.run(woman2, 'Meera Nair', 'meera@safeher.app', '+91 98450 44556', demoPass, 'woman', 'active', 'Bengaluru', 12.9784, 77.6408, iso(-86400000 * 18), iso(-3600000));
  insertUser.run(vol1User, 'Kavya Menon', 'kavya.responder@safeher.app', '+91 99001 77889', demoPass, 'volunteer', 'active', 'Bengaluru', 12.9742, 77.6032, iso(-86400000 * 40), iso(-60000));
  insertUser.run(vol2User, 'Rohan Kulkarni', 'rohan.volunteer@safeher.app', '+91 99001 33445', demoPass, 'volunteer', 'active', 'Bengaluru', 12.9675, 77.5891, iso(-86400000 * 30), iso(-300000));
  insertUser.run(vol3User, 'Neha Verma', 'neha.pending@safeher.app', '+91 99001 99887', demoPass, 'volunteer', 'active', 'Bengaluru', 12.9812, 77.6115, iso(-86400000 * 2), iso(-600000));
  insertUser.run(admin1, 'Priya Deshmukh', 'admin@safeher.app', '+91 98800 00100', demoPass, 'admin', 'active', 'Bengaluru', 12.9716, 77.5946, iso(-86400000 * 60), iso(-30000));

  // Safety Profiles (encrypted sensitive fields)
  insertProfile.run(
    woman1,
    'O+',
    encryptText('Mild asthma; carries rescue inhaler in handbag.'),
    encryptText('42 Lavender Residency, Indiranagar 12th Main, Bengaluru'),
    'Call primary contact immediately if unresponsive. Prefer female responder when available.',
    0,
    encryptText('2580'),
    iso(-86400000 * 5)
  );
  insertProfile.run(
    woman2,
    'A+',
    encryptText('No known allergies.'),
    encryptText('18 MG Road Metro Enclave, Bengaluru'),
    'Share live link with brother and local support hub.',
    1,
    encryptText('4321'),
    iso(-86400000 * 4)
  );

  // Emergency Contacts
  insertContact.run(newId('cnt'), woman1, 'Sunita Sharma', 'Mother', '+91 98451 10001', 'sunita.sharma@example.com', 1, 1, iso(-86400000 * 20));
  insertContact.run(newId('cnt'), woman1, 'Ritika Rao', 'Colleague & Neighbor', '+91 98451 10002', 'ritika.rao@example.com', 2, 1, iso(-86400000 * 19));
  insertContact.run(newId('cnt'), woman1, 'Arjun Sharma', 'Brother', '+91 98451 10003', 'arjun.sharma@example.com', 3, 1, iso(-86400000 * 15));
  insertContact.run(newId('cnt'), woman2, 'Vikram Nair', 'Brother', '+91 98452 20001', 'vikram.nair@example.com', 1, 1, iso(-86400000 * 12));

  // Volunteers & Support Teams
  const vol1Id = 'vol_sakhi_kavya';
  const vol2Id = 'vol_guardian_rohan';
  const vol3Id = 'vol_pending_neha';

  insertVolunteer.run(
    vol1Id,
    vol1User,
    'SH-TEAM-104',
    'support_team',
    'Sakhi Rapid Response Unit',
    'verified',
    'GOV-ID-KA-88412',
    'Crisis De-escalation, First Aid, Safe Escort',
    'available',
    12.9742,
    77.6032,
    admin1,
    iso(-86400000 * 35),
    iso(-86400000 * 40)
  );
  insertVolunteer.run(
    vol2Id,
    vol2User,
    'SH-VOL-219',
    'volunteer',
    'City Guardian Volunteers',
    'verified',
    'GOV-ID-KA-77319',
    'Night Transit Escort, CPR Certified',
    'available',
    12.9675,
    77.5891,
    admin1,
    iso(-86400000 * 28),
    iso(-86400000 * 30)
  );
  insertVolunteer.run(
    vol3Id,
    vol3User,
    'SH-VOL-305',
    'volunteer',
    'Indiranagar Women Watch',
    'pending',
    'GOV-ID-KA-99201',
    'Self Defense Trainer, Community Responder',
    'available',
    12.9812,
    77.6115,
    null,
    null,
    iso(-86400000 * 2)
  );

  // Safety Resources & Safe Zones
  insertResource.run(newId('res'), 'Sakhi 24x7 Women Help Desk — MG Road', 'police_desk', 'MG Road Metro Concourse, Gate B', 'Bengaluru', 12.9756, 77.6066, 400, '1091 / +91 80 2294 3100', '24x7', 1, iso(-86400000 * 50));
  insertResource.run(newId('res'), 'Cubbon Park Safe Haven Pavilion', 'safe_zone', 'Kasturba Road Entrance, Well-Lit Zone', 'Bengaluru', 12.9763, 77.5929, 500, '+91 80 2294 3222', '24x7', 1, iso(-86400000 * 50));
  insertResource.run(newId('res'), 'St. Martha’s Emergency Trauma Center', 'hospital', 'Nrupathunga Road, Sampangi Rama Nagar', 'Bengaluru', 12.9711, 77.5855, 350, '+91 80 2227 5081', '24x7', 1, iso(-86400000 * 45));
  insertResource.run(newId('res'), 'Indiranagar Women Support Hub', 'support_center', '100 Feet Road, Near Metro Station', 'Bengaluru', 12.9784, 77.6408, 450, '+91 80 2520 1199', '06:00 - 23:30', 1, iso(-86400000 * 40));
  insertResource.run(newId('res'), 'Shantinagar Night Transit Safe Corridor', 'safe_zone', 'KH Road Bus Terminal Security Booth', 'Bengaluru', 12.9569, 77.5936, 400, '112 / +91 80 2222 1818', '24x7', 1, iso(-86400000 * 35));
  insertResource.run(newId('res'), 'SheShield Crisis Helpline & Escort Base', 'helpline_hub', 'Richmond Circle Outreach Center', 'Bengaluru', 12.9661, 77.5998, 350, '181 / +91 80 4110 9900', '24x7', 1, iso(-86400000 * 30));

  // Historical Resolved Alerts (so KPIs & History are populated immediately)
  const hist1 = 'alt_hist_001';
  insertAlert.run(
    hist1,
    woman1,
    'share_hist_001',
    'resolved',
    'high',
    'Unsafe Commute',
    'Cab stopped abruptly on poorly lit road near Richmond Circle.',
    0,
    12.9665,
    77.5982,
    12.9672,
    77.5994,
    'Richmond Circle Flyover Approach',
    vol1Id,
    iso(-86400000 * 4 + 48000),
    iso(-86400000 * 4 + 780000),
    iso(-86400000 * 4),
    iso(-86400000 * 4 + 780000)
  );
  insertLocation.run(newId('loc'), hist1, woman1, 'woman', 12.9665, 77.5982, 10, 0, 0, iso(-86400000 * 4));
  insertLocation.run(newId('loc'), hist1, woman1, 'woman', 12.9672, 77.5994, 8, 4, 45, iso(-86400000 * 4 + 120000));
  insertEvent.run(newId('evt'), hist1, woman1, 'woman', 'SOS_TRIGGERED', 'One-click SOS sent with live coordinates.', iso(-86400000 * 4));
  insertEvent.run(newId('evt'), hist1, vol1User, 'volunteer', 'RESPONDER_ACCEPTED', 'Kavya Menon (Sakhi Rapid Response Unit) accepted alert.', iso(-86400000 * 4 + 48000));
  insertEvent.run(newId('evt'), hist1, vol1User, 'volunteer', 'STATUS_ARRIVED', 'Reached user near Richmond Circle Safe Zone.', iso(-86400000 * 4 + 420000));
  insertEvent.run(newId('evt'), hist1, woman1, 'woman', 'ALERT_RESOLVED', 'User confirmed safe arrival home.', iso(-86400000 * 4 + 780000));

  const hist2 = 'alt_hist_002';
  insertAlert.run(
    hist2,
    woman2,
    'share_hist_002',
    'resolved',
    'critical',
    'Following / Harassment',
    'Someone following from metro exit, heading to Safe Haven.',
    1,
    12.9781,
    77.6385,
    12.9784,
    77.6408,
    'Indiranagar Metro Exit Gate 2',
    vol2Id,
    iso(-86400000 * 2 + 35000),
    iso(-86400000 * 2 + 540000),
    iso(-86400000 * 2),
    iso(-86400000 * 2 + 540000)
  );
  insertLocation.run(newId('loc'), hist2, woman2, 'woman', 12.9781, 77.6385, 12, 6, 90, iso(-86400000 * 2));
  insertLocation.run(newId('loc'), hist2, woman2, 'woman', 12.9784, 77.6408, 7, 0, 0, iso(-86400000 * 2 + 180000));
  insertEvent.run(newId('evt'), hist2, woman2, 'woman', 'SOS_TRIGGERED', 'Silent SOS triggered with emergency contacts notified.', iso(-86400000 * 2));
  insertEvent.run(newId('evt'), hist2, vol2User, 'volunteer', 'RESPONDER_ACCEPTED', 'Rohan Kulkarni dispatched toward Indiranagar Metro.', iso(-86400000 * 2 + 35000));
  insertEvent.run(newId('evt'), hist2, vol2User, 'volunteer', 'ALERT_RESOLVED', 'Escorted safely to Indiranagar Women Support Hub.', iso(-86400000 * 2 + 540000));

  const hist3 = 'alt_hist_003';
  insertAlert.run(
    hist3,
    woman1,
    'share_hist_003',
    'resolved',
    'medium',
    'Late Night Escort',
    'Requesting verified volunteer escort for last-mile walk.',
    0,
    12.9722,
    77.5951,
    12.9716,
    77.5946,
    'Cubbon Park East Approach',
    vol1Id,
    iso(-86400000 * 1 + 62000),
    iso(-86400000 * 1 + 900000),
    iso(-86400000 * 1),
    iso(-86400000 * 1 + 900000)
  );
  insertLocation.run(newId('loc'), hist3, woman1, 'woman', 12.9722, 77.5951, 9, 4, 180, iso(-86400000 * 1));
  insertEvent.run(newId('evt'), hist3, woman1, 'woman', 'SOS_TRIGGERED', 'Late night escort alert triggered.', iso(-86400000 * 1));
  insertEvent.run(newId('evt'), hist3, vol1User, 'volunteer', 'RESPONDER_ACCEPTED', 'Kavya Menon accepted escort request.', iso(-86400000 * 1 + 62000));
  insertEvent.run(newId('evt'), hist3, woman1, 'woman', 'ALERT_RESOLVED', 'Escort completed safely.', iso(-86400000 * 1 + 900000));

  return { seeded: true };
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  initDb();
  const result = seedDatabase({ force: process.argv.includes('--force') });
  console.log('Seed result:', result);
}
