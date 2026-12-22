import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createDb } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { createUser } from '../src/users/users.js';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('Set TEST_DATABASE_URL to an empty database. The tests erase it.');

const db = createDb(url);
const PASSWORD = 'correct horse';
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate(db);
});

beforeEach(async () => {
  await db.query('TRUNCATE users, sessions RESTART IDENTITY');
  await createUser(db, { email: 'Maya@example.com', name: 'Maya', role: 'manager', password: PASSWORD });
  await createUser(db, { email: 'sam@example.com', name: 'Sam', role: 'member', password: PASSWORD });
  app = createApp(db, { production: false }); // a new app also resets the rate limit
});

afterAll(() => db.end());

async function signIn(email: string) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
  return agent;
}

const newMember = { email: 'new@example.com', name: 'New', role: 'member', password: 'long enough' };

describe('signing in', () => {
  it('accepts the right password, ignoring capitals in the email, and never returns the hash', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'maya@EXAMPLE.com', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: { id: 1, email: 'Maya@example.com', name: 'Maya', role: 'manager' } });
    expect(res.headers['set-cookie']?.[0]).toMatch(/HttpOnly; SameSite=Lax/);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ email: 'sam@example.com', password: 'nope' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'who@example.com', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('refuses a request with missing fields', async () => {
    await request(app).post('/api/auth/login').send({}).expect(400);
    await request(app).post('/api/auth/login').expect(400);
  });

  it('blocks further attempts after ten failures', async () => {
    const attempt = () => request(app).post('/api/auth/login').send({ email: 'sam@example.com', password: 'nope' });
    for (let i = 0; i < 10; i++) await attempt().expect(401);
    await attempt().expect(429);
  });
});

describe('sessions', () => {
  it('requires one for the API', async () => {
    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/users').expect(401);
    await request(app).get('/api/users').set('Cookie', 'session=made-up').expect(401);
  });

  it('stops working on the server after signing out, even if the cookie was kept', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'sam@example.com', password: PASSWORD });
    const cookie = res.headers['set-cookie']![0]!.split(';')[0]!;
    await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200);
    await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401);
  });

  it('stops working once expired', async () => {
    const sam = await signIn('sam@example.com');
    await db.query("UPDATE sessions SET expires_at = now() - interval '1 second'");
    await sam.get('/api/auth/me').expect(401);
  });
});

describe('roles', () => {
  it('refuses members on manager-only routes', async () => {
    const sam = await signIn('sam@example.com');
    await sam.get('/api/users').expect(403);
    await sam.post('/api/users').send(newMember).expect(403);
  });

  it('applies a role change to the very next request', async () => {
    const maya = await signIn('maya@example.com');
    await maya.get('/api/users').expect(200);
    await db.query("UPDATE users SET role = 'member' WHERE lower(email) = 'maya@example.com'");
    await maya.get('/api/users').expect(403);
  });

  it('lets managers add people, who can then sign in', async () => {
    const maya = await signIn('maya@example.com');
    await maya.post('/api/users').send(newMember).expect(201);
    await request(app)
      .post('/api/auth/login')
      .send({ email: newMember.email, password: newMember.password })
      .expect(200);
  });

  it('refuses a duplicate email and a short password', async () => {
    const maya = await signIn('maya@example.com');
    await maya.post('/api/users').send({ ...newMember, email: 'SAM@example.com' }).expect(409);
    await maya.post('/api/users').send({ ...newMember, password: 'short' }).expect(400);
  });
});
