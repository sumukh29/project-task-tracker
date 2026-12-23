import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { app, db, PASSWORD, resetDatabase, signIn } from './helpers.js';

beforeEach(resetDatabase);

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

  it('in production, counts the failures of each visitor separately', async () => {
    const live = createApp(db, { production: true });
    const attempt = (address: string) =>
      request(live)
        .post('/api/auth/login')
        .set('CF-Connecting-IP', address)
        .send({ email: 'sam@example.com', password: 'wrong' });
    for (let i = 0; i < 10; i++) await attempt('203.0.113.1').expect(401);
    await attempt('203.0.113.1').expect(429);
    await attempt('203.0.113.2').expect(401);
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

it('sends security headers with every answer', async () => {
  const res = await request(app).get('/api/health').expect(200);
  expect(res.headers['x-frame-options']).toBe('DENY');
  expect(res.headers['x-content-type-options']).toBe('nosniff');
  expect(res.headers['referrer-policy']).toBe('same-origin');
});
