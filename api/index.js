import { createApp } from '../server/src/app.js';
import { config } from '../server/src/config.js';
import { initDb } from '../server/src/db.js';
import { seedDatabase } from '../server/src/seed.js';

let initialized = false;
let app = null;

function getApp() {
  if (!initialized) {
    initDb(config.dbPath);
    seedDatabase();
    app = createApp();
    initialized = true;
  }
  return app;
}

export default function handler(req, res) {
  return getApp()(req, res);
}
