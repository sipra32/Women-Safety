import express from 'express';
import { getDb } from '../db.js';
import { eventBus } from '../events.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

function computeKpis(db) {
  const userCounts = db
    .prepare(
      `SELECT
         COUNT(*) AS totalUsers,
         SUM(CASE WHEN role = 'woman' THEN 1 ELSE 0 END) AS womenCount,
         SUM(CASE WHEN role = 'volunteer' THEN 1 ELSE 0 END) AS volunteerUsersCount,
         SUM(CASE WHEN datetime(last_active_at) >= datetime('now', '-30 days') THEN 1 ELSE 0 END) AS monthlyActiveUsers
       FROM users`
    )
    .get();

  const volunteerStats = db
    .prepare(
      `SELECT
         COUNT(*) AS totalVolunteers,
         SUM(CASE WHEN verification_status = 'verified' THEN 1 ELSE 0 END) AS verifiedVolunteers,
         SUM(CASE WHEN verification_status = 'pending' THEN 1 ELSE 0 END) AS pendingVolunteers,
         SUM(CASE WHEN availability = 'available' AND verification_status = 'verified' THEN 1 ELSE 0 END) AS availableNow
       FROM volunteers`
    )
    .get();

  const alerts = db.prepare('SELECT * FROM alerts ORDER BY created_at DESC').all();
  const totalAlerts = alerts.length;
  const activeAlerts = alerts.filter((a) => !['resolved', 'cancelled'].includes(a.status)).length;
  const resolvedAlerts = alerts.filter((a) => a.status === 'resolved').length;
  const acceptedAlerts = alerts.filter((a) => Boolean(a.accepted_at));

  const responseTimesSec = acceptedAlerts.map((a) =>
    Math.max(1, Math.round((new Date(a.accepted_at).getTime() - new Date(a.created_at).getTime()) / 1000))
  );
  const avgResponseSeconds =
    responseTimesSec.length > 0
      ? Math.round(responseTimesSec.reduce((sum, s) => sum + s, 0) / responseTimesSec.length)
      : 0;

  const nonCancelled = alerts.filter((a) => a.status !== 'cancelled').length;
  const successfulAssistanceRate =
    nonCancelled > 0 ? Number(((resolvedAlerts / nonCancelled) * 100).toFixed(1)) : 100;

  const volunteerResponseRate =
    totalAlerts > 0 ? Number(((acceptedAlerts.length / totalAlerts) * 100).toFixed(1)) : 100;

  const resourceCount = db.prepare('SELECT COUNT(*) AS cnt FROM safety_resources WHERE is_active = 1').get().cnt;

  const categoryMap = new Map();
  for (const a of alerts) {
    categoryMap.set(a.category, (categoryMap.get(a.category) || 0) + 1);
  }
  const categoryBreakdown = Array.from(categoryMap.entries()).map(([category, count]) => ({
    category,
    count,
  }));

  const statusMap = new Map();
  for (const a of alerts) {
    statusMap.set(a.status, (statusMap.get(a.status) || 0) + 1);
  }
  const statusBreakdown = Array.from(statusMap.entries()).map(([status, count]) => ({
    status,
    count,
  }));

  return {
    registeredUsers: userCounts.totalUsers || 0,
    womenRegistered: userCounts.womenCount || 0,
    monthlyActiveUsers: userCounts.monthlyActiveUsers || 0,
    totalVolunteers: volunteerStats.totalVolunteers || 0,
    verifiedVolunteers: volunteerStats.verifiedVolunteers || 0,
    pendingVolunteers: volunteerStats.pendingVolunteers || 0,
    availableRespondersNow: volunteerStats.availableNow || 0,
    emergencyAlertsTriggered: totalAlerts,
    activeAlertsCount: activeAlerts,
    resolvedAlertsCount: resolvedAlerts,
    avgResponseSeconds,
    successfulAssistanceRate,
    volunteerResponseRate,
    activeSafeZonesCount: resourceCount,
    categoryBreakdown,
    statusBreakdown,
  };
}

router.get('/kpis', (req, res) => {
  const db = getDb();
  res.json({ kpis: computeKpis(db) });
});

router.get('/users', (req, res) => {
  const db = getDb();
  const users = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.status, u.city, u.created_at, u.last_active_at,
              (SELECT COUNT(*) FROM alerts a WHERE a.user_id = u.id) AS alertsCount,
              (SELECT COUNT(*) FROM emergency_contacts c WHERE c.user_id = u.id) AS contactsCount
       FROM users u
       ORDER BY u.created_at DESC`
    )
    .all();
  res.json({ users });
});

router.patch('/users/:id/status', (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'suspended'].includes(status)) {
    return res.status(400).json({ error: "Status must be 'active' or 'suspended'." });
  }
  if (req.params.id === req.user.id) {
    return res.status(400).json({ error: 'Cannot suspend your own admin account.' });
  }
  const db = getDb();
  const result = db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'User not found.' });
  }
  const user = db.prepare('SELECT id, name, email, role, status FROM users WHERE id = ?').get(req.params.id);
  res.json({ user });
});

router.get('/volunteers', (req, res) => {
  const db = getDb();
  const volunteers = db
    .prepare(
      `SELECT v.*, u.name, u.email, u.phone, u.city, u.status AS account_status,
              (SELECT COUNT(*) FROM alerts a WHERE a.assigned_volunteer_id = v.id) AS total_responses,
              (SELECT COUNT(*) FROM alerts a WHERE a.assigned_volunteer_id = v.id AND a.status = 'resolved') AS resolved_responses
       FROM volunteers v
       JOIN users u ON u.id = v.user_id
       ORDER BY CASE WHEN v.verification_status = 'pending' THEN 0 ELSE 1 END, v.created_at DESC`
    )
    .all()
    .map((v) => ({
      id: v.id,
      userId: v.user_id,
      name: v.name,
      email: v.email,
      phone: v.phone,
      city: v.city,
      accountStatus: v.account_status,
      badgeNumber: v.badge_number,
      responderType: v.responder_type,
      organization: v.organization,
      verificationStatus: v.verification_status,
      idDocumentRef: v.id_document_ref,
      skills: v.skills,
      availability: v.availability,
      currentLat: v.current_lat,
      currentLng: v.current_lng,
      verifiedAt: v.verified_at,
      totalResponses: v.total_responses,
      resolvedResponses: v.resolved_responses,
      createdAt: v.created_at,
    }));

  res.json({ volunteers });
});

router.patch('/volunteers/:id/verify', (req, res) => {
  const { verificationStatus } = req.body || {};
  if (!['verified', 'rejected', 'pending'].includes(verificationStatus)) {
    return res.status(400).json({ error: "verificationStatus must be 'verified', 'rejected', or 'pending'." });
  }
  const db = getDb();
  const vol = db.prepare('SELECT * FROM volunteers WHERE id = ?').get(req.params.id);
  if (!vol) {
    return res.status(404).json({ error: 'Volunteer not found.' });
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE volunteers
     SET verification_status = ?, verified_by = ?, verified_at = ?
     WHERE id = ?`
  ).run(verificationStatus, req.user.id, verificationStatus === 'verified' ? now : null, vol.id);

  eventBus.emit('volunteer:verified', { volunteerId: vol.id, userId: vol.user_id, verificationStatus });
  res.json({
    volunteer: {
      id: vol.id,
      userId: vol.user_id,
      verificationStatus,
      verifiedAt: verificationStatus === 'verified' ? now : null,
    },
  });
});

router.get('/reports/export', (req, res) => {
  const format = req.query.format === 'csv' ? 'csv' : 'json';
  const db = getDb();
  const kpis = computeKpis(db);
  const incidents = db
    .prepare(
      `SELECT a.id, a.created_at, a.status, a.severity, a.category, a.address_label,
              a.accepted_at, a.resolved_at, u.name AS user_name,
              vu.name AS responder_name, v.badge_number AS responder_badge
       FROM alerts a
       JOIN users u ON u.id = a.user_id
       LEFT JOIN volunteers v ON v.id = a.assigned_volunteer_id
       LEFT JOIN users vu ON vu.id = v.user_id
       ORDER BY a.created_at DESC`
    )
    .all();

  if (format === 'csv') {
    const headers = [
      'Alert ID',
      'Created At',
      'Status',
      'Severity',
      'Category',
      'User',
      'Location',
      'Responder',
      'Badge',
      'Accepted At',
      'Resolved At',
    ];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...incidents.map((row) =>
        [
          row.id,
          row.created_at,
          row.status,
          row.severity,
          row.category,
          row.user_name,
          row.address_label,
          row.responder_name || 'Unassigned',
          row.responder_badge || '-',
          row.accepted_at || '-',
          row.resolved_at || '-',
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="safeher-incident-report.csv"');
    return res.send(lines.join('\n'));
  }

  res.json({
    generatedAt: new Date().toISOString(),
    kpis,
    incidents,
  });
});

export default router;
