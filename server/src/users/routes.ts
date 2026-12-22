import { Router } from 'express';
import { z } from 'zod';
import { requireManager } from '../auth/middleware.js';
import type { Db } from '../db.js';
import { createUser, listUsers } from './users.js';

const newUser = z.object(
  {
    email: z.string('Email is required').trim().pipe(z.email('Enter a valid email')),
    name: z.string('Name is required').trim().min(1, 'Name is required'),
    role: z.enum(['manager', 'member'], 'Role must be manager or member'),
    // bcrypt ignores everything after 72 bytes, so longer passwords are refused.
    password: z
      .string('Password is required')
      .min(8, 'Password must be at least 8 characters')
      .refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long'),
  },
  'User details are required',
);

export function userRoutes(db: Db): Router {
  const router = Router();
  router.use(requireManager);

  router.get('/', async (_req, res) => {
    res.json({ users: await listUsers(db) });
  });

  router.post('/', async (req, res) => {
    res.status(201).json({ user: await createUser(db, newUser.parse(req.body)) });
  });

  return router;
}
