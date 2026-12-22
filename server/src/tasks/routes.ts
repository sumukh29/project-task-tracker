import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db.js';
import { getProject } from '../projects/projects.js';
import { idFrom, optionalText, requiredText } from '../validation.js';
import { createTask, getTask, listProjectTasks, updateTask } from './tasks.js';

const taskFields = {
  title: requiredText('Title', 200),
  description: optionalText('Description', 10_000),
  priority: z.enum(['low', 'medium', 'high', 'urgent'], 'Priority must be low, medium, high or urgent'),
  dueDate: z.iso.date('Due date must be a real date, as YYYY-MM-DD').nullable(),
};
const newTask = z.strictObject({
  title: taskFields.title,
  description: taskFields.description.default(''),
  priority: taskFields.priority.default('medium'),
  dueDate: taskFields.dueDate.default(null),
});
const taskChanges = z.strictObject(taskFields).partial();

/** Mounted on /api, because tasks are reached both through a project and directly. */
export function taskRoutes(db: Db): Router {
  const router = Router();

  router.get('/projects/:id/tasks', async (req, res) => {
    const project = await getProject(db, req.user!, idFrom(req.params.id));
    res.json({ tasks: await listProjectTasks(db, project.id) });
  });

  router.post('/projects/:id/tasks', async (req, res) => {
    const input = newTask.parse(req.body);
    res.status(201).json({ task: await createTask(db, req.user!, idFrom(req.params.id), input) });
  });

  router.get('/tasks/:id', async (req, res) => {
    res.json({ task: await getTask(db, req.user!, idFrom(req.params.id)) });
  });

  router.patch('/tasks/:id', async (req, res) => {
    const changes = taskChanges.parse(req.body);
    res.json({ task: await updateTask(db, req.user!, idFrom(req.params.id), changes) });
  });

  return router;
}
