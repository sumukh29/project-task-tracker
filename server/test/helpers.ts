import type { Express } from 'express';
import request from 'supertest';
import { afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/auth/passwords.js';
import { createDb } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { today } from '../src/tasks/overdue.js';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('Set TEST_DATABASE_URL to an empty database. The tests erase it.');

export const db = createDb(url);
export const PASSWORD = 'correct horse';
export let app: Express;

// Hashing is slow on purpose, so do it once for all the tests.
const passwordHash = await hashPassword(PASSWORD);

afterAll(() => db.end());

/**
 * Rebuilds the database before each test. History refuses to be emptied, even by tests,
 * so the tables are dropped and created again.
 */
export async function resetDatabase(): Promise<void> {
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate(db);
  await db.query(
    `INSERT INTO users (email, name, role, password_hash) VALUES
       ('Maya@example.com', 'Maya', 'manager', $1), -- id 1
       ('sam@example.com', 'Sam', 'member', $1),    -- id 2
       ('lee@example.com', 'Lee', 'member', $1)     -- id 3`,
    [passwordHash],
  );
  app = createApp(db, { production: false }); // a new app also resets the rate limit
}

export async function signIn(email: string) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
  return agent;
}

/** A due date relative to the company's today, such as -1 for yesterday. */
export function daysFromToday(days: number): string {
  const date = new Date(`${today()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
