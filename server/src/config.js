import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'safeher-dev-jwt-secret-change-in-production-2026',
  encryptionSecret: process.env.ENCRYPTION_SECRET || 'safeher-aes-256-gcm-dev-key-32bytes!',
  dbPath: process.env.DB_PATH || path.join(serverRoot, 'data', 'safeher.db'),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  tokenTtlSeconds: Number(process.env.TOKEN_TTL_SECONDS || 60 * 60 * 24 * 7),
};
