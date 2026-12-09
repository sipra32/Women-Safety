import { verifyToken } from '../utils/crypto.js';
import { getDb } from '../db.js';

export function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.query && typeof req.query.token === 'string') {
    return req.query.token.trim();
  }
  return null;
}

export function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const payload = verifyToken(token);
  if (!payload || !payload.sub) {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
  const db = getDb();
  const user = db
    .prepare('SELECT id, name, email, phone, role, status, city, home_lat, home_lng FROM users WHERE id = ?')
    .get(payload.sub);
  if (!user) {
    return res.status(401).json({ error: 'User account not found' });
  }
  if (user.status !== 'active') {
    return res.status(403).json({ error: 'Account is suspended. Contact administrator.' });
  }
  db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(new Date().toISOString(), user.id);
  req.user = user;
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Access denied for role '${req.user.role}'` });
    }
    next();
  };
}
