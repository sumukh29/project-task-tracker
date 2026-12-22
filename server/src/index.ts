import { createApp } from './app.js';
import { createDb } from './db.js';
import { migrate } from './migrate.js';
import { seedDemoUsers } from './seed.js';

const { DATABASE_URL, DEMO_PASSWORD, NODE_ENV, PORT = '3000' } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL is not set. See server/.env.example.');

const db = createDb(DATABASE_URL);
await migrate(db);
if (DEMO_PASSWORD) await seedDemoUsers(db, DEMO_PASSWORD);

createApp(db, { production: NODE_ENV === 'production' }).listen(Number(PORT), () => {
  console.log(`Listening on port ${PORT}`);
});
