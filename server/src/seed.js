import { getDb, initDb } from './db.js';
import { encryptText, hashPassword, newId } from './utils/crypto.js';

const REGIONAL_RESOURCES = [
  // Bhubaneswar, Cuttack, Rourkela & Puri (Odisha)
  ['res_bbsr_mahila_ps', 'Mahila Police Station & Women Help Desk', 'police_desk', 'Saheed Nagar, Janpath Road, Bhubaneswar', 'Bhubaneswar', 20.2896, 85.8453, 450, '1091 / 0674-2540200', '24x7'],
  ['res_bbsr_capital_hosp', 'Capital Hospital & Sakhi One-Stop Crisis Center', 'hospital', 'Unit 6, Ekamra Marg, Bhubaneswar', 'Bhubaneswar', 20.2647, 85.8266, 400, '108 / 0674-2391983', '24x7'],
  ['res_bbsr_patia_hub', 'Patia KIIT Square Women Support Hub', 'support_center', 'KIIT Road, Patia, Bhubaneswar', 'Bhubaneswar', 20.3533, 85.8266, 450, '181 / 0674-2725100', '24x7'],
  ['res_bbsr_khandagiri', 'Khandagiri 24x7 Transit Safe Haven', 'safe_zone', 'Khandagiri Square Security Booth, NH-16, Bhubaneswar', 'Bhubaneswar', 20.2569, 85.7792, 400, '112 / 0674-2386100', '24x7'],
  ['res_bbsr_station', 'Master Canteen Railway Safe Zone Booth', 'safe_zone', 'Station Square, Unit 3, Bhubaneswar', 'Bhubaneswar', 20.2669, 85.8436, 400, '182 / 1091', '24x7'],
  ['res_bbsr_aiims', 'AIIMS Bhubaneswar Emergency Trauma & Care', 'hospital', 'Sijua, Patrapada, Bhubaneswar', 'Bhubaneswar', 20.2323, 85.7745, 500, '0674-2476789', '24x7'],
  ['res_bbsr_jayadev', 'Jayadev Vihar Women Helpline & Escort Base', 'helpline_hub', 'Jayadev Vihar Square, Nandankanan Road, Bhubaneswar', 'Bhubaneswar', 20.2996, 85.8241, 350, '181 / 0674-2361100', '24x7'],
  ['res_ctc_mahila', 'Cuttack Mahila Police Desk & Safe Hub', 'police_desk', 'Buxi Bazar, Cantonment Road, Cuttack', 'Cuttack', 20.4658, 85.8793, 450, '1091 / 0671-2304100', '24x7'],
  ['res_puri_sakhi', 'Puri Grand Road Police & Women Safety Desk', 'police_desk', 'Grand Road, Hospital Square, Puri', 'Puri', 19.8077, 85.8266, 400, '112 / 181', '24x7'],
  ['res_rkl_mahila', 'Rourkela Mahila Police Station & Safe Zone', 'police_desk', 'Sector 19 / Udit Nagar Main Road, Rourkela', 'Rourkela', 22.2492, 84.8828, 450, '112 / 1091', '24x7'],
  ['res_rkl_igh', 'Ispat General Hospital Emergency Crisis Care', 'hospital', 'Sector 19, Rourkela', 'Rourkela', 22.2535, 84.8927, 450, '108 / 112', '24x7'],

  // Pan-India Regional Safety Hubs (North, West, Central, South, East, Northeast)
  ['res_del_cp', 'Connaught Place 24x7 Women Safety Booth', 'police_desk', 'Outer Circle, Block B, Connaught Place, New Delhi', 'New Delhi', 28.6315, 77.2167, 450, '1091 / 112', '24x7'],
  ['res_del_aiims', 'AIIMS New Delhi Trauma & Crisis Care', 'hospital', 'Sri Aurobindo Marg, Ansari Nagar, New Delhi', 'New Delhi', 28.5672, 77.21, 500, '011-26588500', '24x7'],
  ['res_noida_s18', 'Noida Sector 18 Pink Police Booth & Metro Desk', 'police_desk', 'Sector 18 Market, Gautam Buddha Nagar, Noida', 'Noida', 28.5706, 77.326, 400, '1090 / 112', '24x7'],
  ['res_ggn_cyber', 'Gurugram Durga Shakti Women Safety Hub', 'support_center', 'IFFCO Chowk / Cyber City Corridor, Gurugram', 'Gurugram', 28.4779, 77.0725, 450, '1091 / 112', '24x7'],
  ['res_jai_mahila', 'Jaipur Garima Mahila Police Station & Abhay Desk', 'police_desk', 'MI Road, Lal Kothi / Panch Batti, Jaipur', 'Jaipur', 26.9154, 75.8189, 450, '1090 / 112', '24x7'],
  ['res_jai_sms', 'SMS Hospital Trauma & Sakhi Crisis Center', 'hospital', 'JLN Marg, Rambagh, Jaipur', 'Jaipur', 26.9061, 75.8165, 450, '108 / 181', '24x7'],
  ['res_lko_1090', 'UP Women Power Line 1090 Central Dispatch Hub', 'helpline_hub', '1090 Chauraha, Gomti Nagar, Lucknow', 'Lucknow', 26.8542, 80.9675, 500, '1090 / 112', '24x7'],
  ['res_chd_swayam', 'Chandigarh Sector 17 Swayam Women Help Desk', 'police_desk', 'Sector 17 Plaza, Chandigarh', 'Chandigarh', 30.7398, 76.7827, 400, '112 / 1091', '24x7'],
  ['res_mum_bandra', 'Bandra West Nirbhaya Safe Zone & Help Desk', 'police_desk', 'Hill Road, Bandra West, Mumbai', 'Mumbai', 19.0558, 72.8312, 400, '103 / 1091', '24x7'],
  ['res_pun_shivaji', 'Damini Squad Women Support Base — Shivajinagar', 'support_center', 'Jangli Maharaj Road, Shivajinagar, Pune', 'Pune', 18.5308, 73.8475, 400, '1091 / 112', '24x7'],
  ['res_nag_bharosa', 'Nagpur Bharosa Cell & Mahila Help Center', 'support_center', 'Sitabuldi, Civil Lines, Nagpur', 'Nagpur', 21.1496, 79.0806, 400, '1091 / 112', '24x7'],
  ['res_ahm_181', 'Ahmedabad Abhayam 181 & Navrangpura Police Desk', 'police_desk', 'CG Road, Navrangpura, Ahmedabad', 'Ahmedabad', 23.0301, 72.5597, 450, '181 / 112', '24x7'],
  ['res_sur_she', 'Surat SHE Team Women Safety Safe Haven', 'police_desk', 'Athwa Lines, Ring Road, Surat', 'Surat', 21.1782, 72.8129, 400, '181 / 1091', '24x7'],
  ['res_bpl_urja', 'Bhopal Urja Mahila Help Desk & Safe Zone', 'police_desk', 'MP Nagar Zone 1, Bhopal', 'Bhopal', 23.2332, 77.4343, 450, '1090 / 112', '24x7'],
  ['res_ind_vijay', 'Indore Vijay Nagar Women Safety Hub', 'support_center', 'Vijay Nagar Square, AB Road, Indore', 'Indore', 22.7533, 75.8937, 400, '1090 / 112', '24x7'],
  ['res_hyd_she', 'Hyderabad SHE Teams Rapid Support Hub', 'support_center', 'Madhapur HITEC Road, Hyderabad', 'Hyderabad', 17.4486, 78.3908, 450, '100 / 181', '24x7'],
  ['res_viz_disha', 'Visakhapatnam Disha Mahila Police Desk', 'police_desk', 'MVP Colony / Dwaraka Nagar, Visakhapatnam', 'Visakhapatnam', 17.7289, 83.3105, 450, '112 / 181', '24x7'],
  ['res_chn_tnagar', 'Kavalan SOS Help Desk — T. Nagar', 'police_desk', 'Usman Road, T. Nagar, Chennai', 'Chennai', 13.0418, 80.2341, 400, '1091 / 112', '24x7'],
  ['res_koc_pink', 'Kochi Ernakulam Pink Police Safe Zone & Metro Hub', 'police_desk', 'Marine Drive / MG Road, Ernakulam, Kochi', 'Kochi', 9.9716, 76.2804, 450, '1515 / 112', '24x7'],
  ['res_koc_gen', 'Ernakulam General Hospital Crisis & Trauma Unit', 'hospital', 'Hospital Road, Ernakulam, Kochi', 'Kochi', 9.9739, 76.2784, 400, '108 / 181', '24x7'],
  ['res_tvm_mitra', 'Thiruvananthapuram Mithra 181 & Pink Patrol Desk', 'police_desk', 'Statue Junction, Palayam, Thiruvananthapuram', 'Thiruvananthapuram', 8.5048, 76.9491, 400, '1515 / 181', '24x7'],
  ['res_kol_park', 'Park Street Women Safety Help Desk', 'police_desk', 'Park Street Crossing, Kolkata', 'Kolkata', 22.5551, 88.3522, 400, '1091 / 100', '24x7'],
  ['res_pat_112', 'Patna Dial 112 & Mahila Thana Guard Post', 'police_desk', 'Gardani Bagh / Fraser Road, Patna', 'Patna', 25.6093, 85.1376, 450, '112 / 181', '24x7'],
  ['res_ran_shakti', 'Ranchi Shakti Women Support & Safe Haven', 'police_desk', 'Main Road, Albert Ekka Chowk, Ranchi', 'Ranchi', 23.3688, 85.3257, 400, '112 / 181', '24x7'],
  ['res_rai_abhi', 'Raipur Abhivyakti Mahila Help Desk', 'police_desk', 'Civil Lines / Telibandha, Raipur', 'Raipur', 21.2411, 81.6528, 400, '112 / 181', '24x7'],
  ['res_guw_sakhi', 'Guwahati Paltan Bazar Police & 181 Sakhi Hub', 'police_desk', 'GS Road / Paltan Bazar, Guwahati', 'Guwahati', 26.1818, 91.7501, 450, '112 / 181', '24x7'],
  ['res_guw_gmch', 'Gauhati Medical College Emergency Trauma Center', 'hospital', 'Bhangagarh, GS Road, Guwahati', 'Guwahati', 26.1544, 91.7713, 450, '108 / 112', '24x7'],
  ['res_shl_women', 'Shillong Police Bazar Women Safety Booth', 'police_desk', 'Police Bazar, Shillong', 'Shillong', 25.5762, 91.8832, 400, '112 / 181', '24x7'],
];

const REGIONAL_VOLUNTEERS = [
  {
    userId: 'usr_vol_bbsr_smita',
    volId: 'vol_bbsr_smita',
    name: 'Smita Mohanty',
    email: 'smita.bbsr@safeher.app',
    phone: '+91 94370 11220',
    city: 'Bhubaneswar',
    lat: 20.2912,
    lng: 85.8435,
    badge: 'SH-TEAM-701',
    type: 'support_team',
    org: 'Odisha Mahila Sahayata Unit',
    doc: 'GOV-ID-OD-55101',
    skills: 'Crisis De-escalation, Rapid Escort, First Aid',
  },
  {
    userId: 'usr_vol_bbsr_debasis',
    volId: 'vol_bbsr_debasis',
    name: 'Debasis Patnaik',
    email: 'debasis.bbsr@safeher.app',
    phone: '+91 94370 33440',
    city: 'Bhubaneswar',
    lat: 20.3018,
    lng: 85.8225,
    badge: 'SH-VOL-708',
    type: 'volunteer',
    org: 'Bhubaneswar Night Guardian Network',
    doc: 'GOV-ID-OD-55824',
    skills: 'Night Transit Escort, KIIT-Patia Patrol',
  },
  {
    userId: 'usr_vol_rkl_subham',
    volId: 'vol_rkl_subham',
    name: 'Subham Mohanty',
    email: 'subham.rourkela@safeher.app',
    phone: '+91 94372 44551',
    city: 'Rourkela',
    lat: 22.2488,
    lng: 84.8812,
    badge: 'SH-VOL-721',
    type: 'volunteer',
    org: 'Sundargarh Women Safe Watch',
    doc: 'GOV-ID-OD-56112',
    skills: 'Campus & Station Escort, First Aid',
  },
  {
    userId: 'usr_vol_del_anita',
    volId: 'vol_del_anita',
    name: 'Anita Kapoor',
    email: 'anita.delhi@safeher.app',
    phone: '+91 98110 22334',
    city: 'New Delhi',
    lat: 28.6301,
    lng: 77.2191,
    badge: 'SH-TEAM-402',
    type: 'support_team',
    org: 'Delhi Safe Corridor Team',
    doc: 'GOV-ID-DL-44012',
    skills: 'Metro Escort, Crisis Response',
  },
  {
    userId: 'usr_vol_mum_sneha',
    volId: 'vol_mum_sneha',
    name: 'Sneha Joshi',
    email: 'sneha.mumbai@safeher.app',
    phone: '+91 98200 55667',
    city: 'Mumbai',
    lat: 19.0596,
    lng: 72.832,
    badge: 'SH-TEAM-511',
    type: 'support_team',
    org: 'Mumbai Nirbhaya Rapid Unit',
    doc: 'GOV-ID-MH-31099',
    skills: 'First Aid, Commute Escort',
  },
  {
    userId: 'usr_vol_jai_meenakshi',
    volId: 'vol_jai_meenakshi',
    name: 'Meenakshi Rathore',
    email: 'meenakshi.jaipur@safeher.app',
    phone: '+91 98290 66778',
    city: 'Jaipur',
    lat: 26.9142,
    lng: 75.8161,
    badge: 'SH-TEAM-301',
    type: 'support_team',
    org: 'Rajasthan Garima Rapid Desk',
    doc: 'GOV-ID-RJ-21045',
    skills: 'Crisis Intervention, Old City & Metro Escort',
  },
  {
    userId: 'usr_vol_guw_ananya',
    volId: 'vol_guw_ananya',
    name: 'Ananya Bora',
    email: 'ananya.guwahati@safeher.app',
    phone: '+91 98640 77889',
    city: 'Guwahati',
    lat: 26.1782,
    lng: 91.7512,
    badge: 'SH-TEAM-781',
    type: 'support_team',
    org: 'Assam Sakhi North-East Unit',
    doc: 'GOV-ID-AS-19033',
    skills: 'Night Transit Support, Bilingual Crisis Help',
  },
  {
    userId: 'usr_vol_koc_lakshmi',
    volId: 'vol_koc_lakshmi',
    name: 'Lakshmi Nair',
    email: 'lakshmi.kochi@safeher.app',
    phone: '+91 98470 88990',
    city: 'Kochi',
    lat: 9.9698,
    lng: 76.2788,
    badge: 'SH-TEAM-682',
    type: 'support_team',
    org: 'Kerala Mithra Commute Watch',
    doc: 'GOV-ID-KL-68021',
    skills: 'Safe Escort, Medical Coordination',
  },
  {
    userId: 'usr_vol_kol_rituparna',
    volId: 'vol_kol_rituparna',
    name: 'Rituparna Sen',
    email: 'rituparna.kolkata@safeher.app',
    phone: '+91 98300 11229',
    city: 'Kolkata',
    lat: 22.5562,
    lng: 88.3531,
    badge: 'SH-TEAM-700',
    type: 'support_team',
    org: 'Kolkata Women Guard Network',
    doc: 'GOV-ID-WB-70016',
    skills: 'Transit Escort, Crisis De-escalation',
  },
  {
    userId: 'usr_vol_hyd_divya',
    volId: 'vol_hyd_divya',
    name: 'Divya Reddy',
    email: 'divya.hyderabad@safeher.app',
    phone: '+91 98490 22339',
    city: 'Hyderabad',
    lat: 17.4472,
    lng: 78.3895,
    badge: 'SH-TEAM-500',
    type: 'support_team',
    org: 'Hyderabad SHE Rapid Volunteers',
    doc: 'GOV-ID-TS-50081',
    skills: 'IT Corridor Night Escort, First Aid',
  },
  {
    userId: 'usr_vol_lko_pooja',
    volId: 'vol_lko_pooja',
    name: 'Pooja Mishra',
    email: 'pooja.lucknow@safeher.app',
    phone: '+91 94150 33449',
    city: 'Lucknow',
    lat: 26.8511,
    lng: 80.9582,
    badge: 'SH-TEAM-226',
    type: 'support_team',
    org: 'Awadh Women Rapid Help Team',
    doc: 'GOV-ID-UP-22601',
    skills: '1090 Coordination, Transit Support',
  },
  {
    userId: 'usr_vol_ahm_komal',
    volId: 'vol_ahm_komal',
    name: 'Komal Desai',
    email: 'komal.ahmedabad@safeher.app',
    phone: '+91 98250 44559',
    city: 'Ahmedabad',
    lat: 23.0285,
    lng: 72.5621,
    badge: 'SH-TEAM-380',
    type: 'support_team',
    org: 'Gujarat Abhayam Community Squad',
    doc: 'GOV-ID-GJ-38009',
    skills: 'Abhayam Escort, Emergency Care',
  },
  {
    userId: 'usr_vol_chd_harpreet',
    volId: 'vol_chd_harpreet',
    name: 'Harpreet Kaur',
    email: 'harpreet.chandigarh@safeher.app',
    phone: '+91 98140 55669',
    city: 'Chandigarh',
    lat: 30.7375,
    lng: 76.7812,
    badge: 'SH-TEAM-160',
    type: 'support_team',
    org: 'Tricity Swayam Support Unit',
    doc: 'GOV-ID-CH-16017',
    skills: 'Night Escort, Campus Quick Response',
  },
  {
    userId: 'usr_vol_pat_shruti',
    volId: 'vol_pat_shruti',
    name: 'Shruti Verma',
    email: 'shruti.patna@safeher.app',
    phone: '+91 94310 66779',
    city: 'Patna',
    lat: 25.6052,
    lng: 85.1389,
    badge: 'SH-TEAM-800',
    type: 'support_team',
    org: 'Bihar Sakhi Rapid Brigade',
    doc: 'GOV-ID-BR-80001',
    skills: 'Crisis Intervention, Railway & Bus Escort',
  },
];

export function ensureRegionalCoverage(dbInstance = null) {
  const db = dbInstance || getDb();
  const now = new Date().toISOString();

  const insertResourceIgnore = db.prepare(`
    INSERT OR IGNORE INTO safety_resources (id, name, type, address, city, lat, lng, radius_m, phone, hours, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  for (const r of REGIONAL_RESOURCES) {
    insertResourceIgnore.run(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], now);
  }

  const demoPass = hashPassword('SafeHer@123');
  const insertUserIgnore = db.prepare(`
    INSERT OR IGNORE INTO users (id, name, email, phone, password_hash, role, status, city, home_lat, home_lng, created_at, last_active_at)
    VALUES (?, ?, ?, ?, ?, 'volunteer', 'active', ?, ?, ?, ?, ?)
  `);
  const insertVolIgnore = db.prepare(`
    INSERT OR IGNORE INTO volunteers (id, user_id, badge_number, responder_type, organization, verification_status, id_document_ref, skills, availability, current_lat, current_lng, verified_by, verified_at, created_at)
    VALUES (?, ?, ?, ?, ?, 'verified', ?, ?, 'available', ?, ?, 'usr_admin_priya', ?, ?)
  `);

  for (const v of REGIONAL_VOLUNTEERS) {
    insertUserIgnore.run(v.userId, v.name, v.email, v.phone, demoPass, v.city, v.lat, v.lng, now, now);
    insertVolIgnore.run(
      v.volId,
      v.userId,
      v.badge,
      v.type,
      v.org,
      v.doc,
      v.skills,
      v.lat,
      v.lng,
      now,
      now
    );
  }
}

export function seedDatabase({ force = false } = {}) {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (count > 0 && !force) {
    ensureRegionalCoverage(db);
    return { seeded: false, reason: 'Database already populated (regional coverage ensured)' };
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

  insertContact.run(newId('cnt'), woman1, 'Sunita Sharma', 'Mother', '+91 98451 10001', 'sunita.sharma@example.com', 1, 1, iso(-86400000 * 20));
  insertContact.run(newId('cnt'), woman1, 'Ritika Rao', 'Colleague & Neighbor', '+91 98451 10002', 'ritika.rao@example.com', 2, 1, iso(-86400000 * 19));
  insertContact.run(newId('cnt'), woman1, 'Arjun Sharma', 'Brother', '+91 98451 10003', 'arjun.sharma@example.com', 3, 1, iso(-86400000 * 15));
  insertContact.run(newId('cnt'), woman2, 'Vikram Nair', 'Brother', '+91 98452 20001', 'vikram.nair@example.com', 1, 1, iso(-86400000 * 12));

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

  insertResource.run(newId('res'), 'Sakhi 24x7 Women Help Desk — MG Road', 'police_desk', 'MG Road Metro Concourse, Gate B, Bengaluru', 'Bengaluru', 12.9756, 77.6066, 400, '1091 / +91 80 2294 3100', '24x7', 1, iso(-86400000 * 50));
  insertResource.run(newId('res'), 'Cubbon Park Safe Haven Pavilion', 'safe_zone', 'Kasturba Road Entrance, Well-Lit Zone, Bengaluru', 'Bengaluru', 12.9763, 77.5929, 500, '+91 80 2294 3222', '24x7', 1, iso(-86400000 * 50));
  insertResource.run(newId('res'), 'St. Martha’s Emergency Trauma Center', 'hospital', 'Nrupathunga Road, Sampangi Rama Nagar, Bengaluru', 'Bengaluru', 12.9711, 77.5855, 350, '+91 80 2227 5081', '24x7', 1, iso(-86400000 * 45));
  insertResource.run(newId('res'), 'Indiranagar Women Support Hub', 'support_center', '100 Feet Road, Near Metro Station, Bengaluru', 'Bengaluru', 12.9784, 77.6408, 450, '+91 80 2520 1199', '06:00 - 23:30', 1, iso(-86400000 * 40));
  insertResource.run(newId('res'), 'Shantinagar Night Transit Safe Corridor', 'safe_zone', 'KH Road Bus Terminal Security Booth, Bengaluru', 'Bengaluru', 12.9569, 77.5936, 400, '112 / +91 80 2222 1818', '24x7', 1, iso(-86400000 * 35));
  insertResource.run(newId('res'), 'SheShield Crisis Helpline & Escort Base', 'helpline_hub', 'Richmond Circle Outreach Center, Bengaluru', 'Bengaluru', 12.9661, 77.5998, 350, '181 / +91 80 4110 9900', '24x7', 1, iso(-86400000 * 30));

  ensureRegionalCoverage(db);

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
    'Richmond Circle Flyover Approach, Bengaluru',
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
    'Indiranagar Metro Exit Gate 2, Bengaluru',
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
    'Cubbon Park East Approach, Bengaluru',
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
