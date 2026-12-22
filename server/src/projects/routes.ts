import { Router } from 'express';
import { z } from 'zod';
import { requireManager } from '../auth/middleware.js';
import type { Db } from '../db.js';
import { idFrom, optionalText, requiredText } from '../validation.js';
import {
  addMember,
  createProject,
  getProject,
  listMembers,
  listProjects,
  removeMember,
  setArchived,
  updateProject,
} from './projects.js';

const projectFields = {
  key: z
    .string('Key is required')
    .trim()
    .toUpperCase()
    .regex(/^[A-Z][A-Z0-9]{1,5}$/, 'Key must be 2 to 6 letters or digits, starting with a letter'),
  name: requiredText('Name', 100),
  description: optionalText('Description', 2000),
  ownerId: z.int('Owner is required').positive('Owner is required'),
};
const newProject = z.strictObject({ ...projectFields, description: projectFields.description.default('') });
const projectChanges = z.strictObject(projectFields).partial();

/** Everyone can read the projects they can see. Every change needs a manager. */
export function projectRoutes(db: Db): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json({ projects: await listProjects(db, req.user!, req.query.archived === 'true') });
  });

  router.get('/:id', async (req, res) => {
    const project = await getProject(db, req.user!, idFrom(req.params.id));
    res.json({ project, members: await listMembers(db, project.id) });
  });

  router.post('/', requireManager, async (req, res) => {
    res.status(201).json({ project: await createProject(db, req.user!, newProject.parse(req.body)) });
  });

  router.patch('/:id', requireManager, async (req, res) => {
    const changes = projectChanges.parse(req.body);
    res.json({ project: await updateProject(db, req.user!, idFrom(req.params.id), changes) });
  });

  router.post('/:id/archive', requireManager, async (req, res) => {
    res.json({ project: await setArchived(db, req.user!, idFrom(req.params.id), true) });
  });

  router.post('/:id/restore', requireManager, async (req, res) => {
    res.json({ project: await setArchived(db, req.user!, idFrom(req.params.id), false) });
  });

  router.put('/:id/members/:userId', requireManager, async (req, res) => {
    await addMember(db, req.user!, idFrom(req.params.id), idFrom(req.params.userId));
    res.status(204).end();
  });

  router.delete('/:id/members/:userId', requireManager, async (req, res) => {
    await removeMember(db, req.user!, idFrom(req.params.id), idFrom(req.params.userId));
    res.status(204).end();
  });

  return router;
}
