import type { Db } from './db.js';
import { hashPassword } from './auth/passwords.js';
import type { Role } from './users/users.js';

const DEMO_USERS: { email: string; name: string; role: Role }[] = [
  { email: 'manager@demo.test', name: 'Maya Manager', role: 'manager' },
  { email: 'member@demo.test', name: 'Sam Member', role: 'member' },
];

/** Creates the demo accounts that do not exist yet. Safe to run at every start. */
export async function seedDemoUsers(db: Db, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  for (const user of DEMO_USERS) {
    await db.query(
      `INSERT INTO users (email, name, role, password_hash) VALUES ($1, $2, $3, $4)
       ON CONFLICT (lower(email)) DO NOTHING`,
      [user.email, user.name, user.role, passwordHash],
    );
  }
}
