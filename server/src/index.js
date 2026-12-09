import { createApp } from './app.js';
import { config } from './config.js';
import { initDb } from './db.js';
import { seedDatabase } from './seed.js';

initDb(config.dbPath);
const seedResult = seedDatabase();
if (seedResult.seeded) {
  console.log('[SafeHer] Seeded initial demo accounts, safe zones, and historical alerts.');
}

const app = createApp();
app.listen(config.port, () => {
  console.log(`[SafeHer] Server running at http://localhost:${config.port}`);
});
