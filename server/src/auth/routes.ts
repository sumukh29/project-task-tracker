import { Router, type CookieOptions } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { Db } from '../db.js';
import { HttpError } from '../errors.js';
import { findUserForSignIn } from '../users/users.js';
import { requireUser, SESSION_COOKIE, sessionToken } from './middleware.js';
import { passwordMatches } from './passwords.js';
import { createSession, deleteSession, SESSION_DAYS } from './sessions.js';

const credentials = z.object(
  {
    email: z.string('Email is required').trim(),
    password: z.string('Password is required'),
  },
  'Email and password are required',
);

export function authRoutes(db: Db, options: { production: boolean }): Router {
  const router = Router();

  const cookieOptions: CookieOptions = {
    httpOnly: true, // page scripts cannot read it
    sameSite: 'lax', // other sites cannot send it with their POST requests
    secure: options.production,
    path: '/',
  };

  // Slows down password guessing. Successful sign-ins do not count.
  const limitFailures = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    // Counts each visitor separately. Render has several proxies, so req.ip is often one of theirs.
    // Its outermost one, Cloudflare, puts the visitor's address in this header and replaces any
    // value the visitor sent. Elsewhere anyone could fake the header, so it is ignored.
    keyGenerator: (req) =>
      ipKeyGenerator((options.production && req.get('cf-connecting-ip')) || req.ip || 'unknown'),
    message: { error: 'Too many failed attempts. Try again in 15 minutes.' },
  });

  router.post('/login', limitFailures, async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const found = await findUserForSignIn(db, email);
    if (!(await passwordMatches(password, found?.passwordHash)) || !found) {
      throw new HttpError(401, 'Wrong email or password');
    }
    const token = await createSession(db, found.user.id);
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 });
    res.json({ user: found.user });
  });

  router.post('/logout', async (req, res) => {
    const token = sessionToken(req);
    if (token) await deleteSession(db, token);
    res.clearCookie(SESSION_COOKIE, cookieOptions);
    res.status(204).end();
  });

  router.get('/me', requireUser(db), (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
