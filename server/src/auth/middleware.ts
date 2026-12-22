import { parseCookie } from 'cookie';
import type { Request, RequestHandler } from 'express';
import type { Db } from '../db.js';
import { HttpError } from '../errors.js';
import type { User } from '../users/users.js';
import { findSessionUser } from './sessions.js';

export const SESSION_COOKIE = 'session';

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export function sessionToken(req: Request): string | undefined {
  return parseCookie(req.headers.cookie ?? '')[SESSION_COOKIE];
}

/** Refuses anyone who is not signed in, and sets req.user for everything after it. */
export function requireUser(db: Db): RequestHandler {
  return async (req, _res, next) => {
    const token = sessionToken(req);
    const user = token ? await findSessionUser(db, token) : undefined;
    if (!user) throw new HttpError(401, 'Please sign in');
    req.user = user;
    next();
  };
}

/** Must run after requireUser. */
export const requireManager: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'manager') throw new HttpError(403, 'Only managers can do this');
  next();
};
