import { hashPassword } from '../auth/passwords.js';
import type { Db } from '../db.js';
import { HttpError } from '../errors.js';

export type Role = 'manager' | 'member';

/** What the rest of the app sees. The password hash is deliberately not here. */
export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export interface NewUser {
  email: string;
  name: string;
  role: Role;
  password: string;
}

export async function findUserForSignIn(
  db: Db,
  email: string,
): Promise<{ user: User; passwordHash: string } | undefined> {
  const { rows } = await db.query<User & { password_hash: string }>(
    'SELECT id, email, name, role, password_hash FROM users WHERE lower(email) = lower($1)',
    [email],
  );
  if (!rows[0]) return undefined;
  const { password_hash: passwordHash, ...user } = rows[0];
  return { user, passwordHash };
}

export async function listUsers(db: Db): Promise<User[]> {
  const { rows } = await db.query<User>('SELECT id, email, name, role FROM users ORDER BY name, id');
  return rows;
}

export async function createUser(db: Db, input: NewUser): Promise<User> {
  const { rows } = await db.query<User>(
    `INSERT INTO users (email, name, role, password_hash) VALUES ($1, $2, $3, $4)
     ON CONFLICT (lower(email)) DO NOTHING
     RETURNING id, email, name, role`,
    [input.email, input.name, input.role, await hashPassword(input.password)],
  );
  if (!rows[0]) throw new HttpError(409, 'Someone already has this email');
  return rows[0];
}
