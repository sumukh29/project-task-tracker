import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type Express } from 'express';
import { requireUser } from './auth/middleware.js';
import { authRoutes } from './auth/routes.js';
import { getDashboard } from './dashboard/dashboard.js';
import type { Db } from './db.js';
import { errorHandler, HttpError } from './errors.js';
import { projectRoutes } from './projects/routes.js';
import { taskRoutes } from './tasks/routes.js';
import { userRoutes } from './users/routes.js';

const WEB_DIR = fileURLToPath(new URL('../../web/dist/', import.meta.url));

/** Builds the app without starting it, so tests can use it directly. */
export function createApp(db: Db, options: { production: boolean }): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
  res.set({
      'X-Frame-Options': 'DENY', // other sites cannot show the app inside a hidden frame
      'X-Content-Type-Options': 'nosniff', // browsers must not guess a file's type
      'Referrer-Policy': 'same-origin', // other sites are not told which page a visitor came from
    });
    next();
  });
  // In production the browser's HTTPS connection ends at a proxy, which tells us about it.
  if (options.production) app.set('trust proxy', 1);
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/auth', authRoutes(db, { production: options.production }));

  // Every API route added below this line needs a signed-in user.
  app.use('/api', requireUser(db));
  app.use('/api/users', userRoutes(db));
  app.use('/api/projects', projectRoutes(db));
  app.use('/api', taskRoutes(db));
  app.get('/api/dashboard', async (req, res) => {
    res.json(await getDashboard(db, req.user!));
  });
  app.use('/api', () => {
    throw new HttpError(404, 'Not found');
  });

  // The built React app. In development Vite serves it instead.
  if (existsSync(WEB_DIR)) {
    app.use(express.static(WEB_DIR));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: WEB_DIR }));
  }

  app.use(errorHandler);
  return app;
}
