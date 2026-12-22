import { createHash, randomBytes } from 'node:crypto';
import type { Db } from '../db.js';
import type { User } from '../users/users.js';

export const SESSION_DAYS = 7;

// Only the hash is stored, so a leaked copy of the table cannot be used to sign in.
// A fast hash is enough here because the token is random, unlike a password.
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(db: Db, userId: number): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.query('DELETE FROM sessions WHERE expires_at < now()');
  await db.query(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))',
    [hashToken(token), userId, SESSION_DAYS],
  );
  return token;
}

/** The role is read on every request, so changing it takes effect immediately. */
export async function findSessionUser(db: Db, token: string): Promise<User | undefined> {
  const { rows } = await db.query<User>(
    `SELECT u.id, u.email, u.name, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)],
  );
  return rows[0];
}

export async function deleteSession(db: Db, token: string): Promise<void> {
  await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}
