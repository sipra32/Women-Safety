import express from 'express';
import { getDb } from '../db.js';
import { eventBus } from '../events.js';
import { extractToken } from '../middleware/auth.js';
import { verifyToken } from '../utils/crypto.js';

const router = express.Router();

router.get('/stream', (req, res) => {
  const token = extractToken(req);
  const shareToken = typeof req.query.shareToken === 'string' ? req.query.shareToken.trim() : null;

  let userId = null;
  let role = 'guest';
  let watchAlertId = null;

  if (token) {
    const payload = verifyToken(token);
    if (!payload || !payload.sub) {
      return res.status(401).json({ error: 'Invalid SSE token' });
    }
    const db = getDb();
    const user = db.prepare('SELECT id, role, status FROM users WHERE id = ?').get(payload.sub);
    if (!user || user.status !== 'active') {
      return res.status(401).json({ error: 'User unavailable' });
    }
    userId = user.id;
    role = user.role;
  } else if (shareToken) {
    const db = getDb();
    const alert = db.prepare('SELECT id FROM alerts WHERE share_token = ?').get(shareToken);
    if (!alert) {
      return res.status(404).json({ error: 'Tracking link not found' });
    }
    watchAlertId = alert.id;
  } else {
    return res.status(401).json({ error: 'Authentication or shareToken required for live stream.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const clientId = eventBus.addClient({ res, userId, role, watchAlertId });
  req.on('close', () => {
    eventBus.removeClient(clientId);
  });
});

export default router;
