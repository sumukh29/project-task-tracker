import { Router } from 'express';
import { z } from 'zod';
import { requireManager } from '../auth/middleware.js';
import type { Db } from '../db.js';
import { HttpError } from '../errors.js';
import { getProject, listProjects } from '../projects/projects.js';
import { idFrom, optionalText, requiredText } from '../validation.js';
import { addComment, deleteTask, moveTask } from './actions.js';
import { assign, unassign } from './assignees.js';
import { addBlocker, listBlockers, removeBlocker, unfinished } from './blockers.js';
import { listTimeline } from './history.js';
import { legalMoves } from './lifecycle.js';
import { listColleagues, PAGE_SIZE, searchTasks } from './search.js';
import { createTask, getTaskToRead, listProjectTasks, updateTask } from './tasks.js';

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
const status = z.enum(['backlog', 'in_progress', 'in_review', 'blocked', 'done'], 'Choose a valid status');
const move = z.strictObject({ status });
const comment = z.strictObject({ body: requiredText('Comment', 5000) });

const filterId = z.coerce.number('Choose a valid filter').int().positive().max(2_147_483_647);
const search = z.object({
  text: z.string().trim().max(200, 'Search for at most 200 characters').optional(),
  project: filterId.optional(),
  status: status.optional(),
  priority: taskFields.priority.optional(),
  assignee: z.union([z.literal(['me', 'none']), filterId], 'Choose a valid assignee').optional(),
  overdue: z.literal('true').optional(),
  sort: z.enum(['due', 'priority', 'updated'], 'Sort by due, priority or updated').default('due'),
  direction: z.enum(['asc', 'desc'], 'Direction must be asc or desc').default('asc'),
  page: z.coerce.number('Page must be a number').int().positive().max(100_000).default(1),
});

/** Reads the list's filters from the address, for the signed-in user. */
function readSearch(query: unknown, userId: number) {
  const { text, project, status, priority, assignee, overdue, sort, direction, page } = search.parse(query);
  return {
    filters: {
      text,
      projectId: project,
      status,
      priority,
      assignee: assignee === 'me' ? userId : assignee,
      overdue: overdue === 'true',
    },
    order: { sort, direction },
    page,
  };
}

/** Mounted on /api, because tasks are reached both through a project and directly. */
export function taskRoutes(db: Db): Router {
  const router = Router();

  router.get('/projects/:id/tasks', async (req, res) => {
    const project = await getProject(db, req.user!, idFrom(req.params.id));
    const deleted = req.query.deleted === 'true';
    if (deleted && req.user!.role !== 'manager') throw new HttpError(403, 'Only managers can see deleted tasks');
    res.json({ tasks: await listProjectTasks(db, project.id, deleted) });
  });

  router.post('/projects/:id/tasks', async (req, res) => {
    const input = newTask.parse(req.body);
    res.status(201).json({ task: await createTask(db, req.user!, idFrom(req.params.id), input) });
  });

  router.get('/tasks', async (req, res) => {
    const { filters, order, page } = readSearch(req.query, req.user!.id);
    const { tasks, total } = await searchTasks(db, req.user!, filters, order, page);
    res.json({ tasks, total, page, pageSize: PAGE_SIZE });
  });

  router.get('/tasks/filter-options', async (req, res) => {
    const projects = await listProjects(db, req.user!, false);
    res.json({
      projects: projects.map(({ id, name }) => ({ id, name })),
      people: await listColleagues(db, req.user!),
    });
  });

  router.get('/tasks/:id', async (req, res) => {
    const task = await getTaskToRead(db, req.user!, idFrom(req.params.id));
    const blockers = await listBlockers(db, task.id);
    res.json({
      task,
      blockers,
      // The interface shows exactly these buttons, so the rules live only on the server.
      moves: task.deletedAt ? [] : legalMoves(task, unfinished(blockers)),
      timeline: await listTimeline(db, task.id),
    });
  });

  router.patch('/tasks/:id', async (req, res) => {
    const changes = taskChanges.parse(req.body);
    res.json({ task: await updateTask(db, req.user!, idFrom(req.params.id), changes) });
  });

  router.post('/tasks/:id/status', async (req, res) => {
    const { status } = move.parse(req.body);
    res.json({ task: await moveTask(db, req.user!, idFrom(req.params.id), status) });
  });

  router.post('/tasks/:id/comments', async (req, res) => {
    const { body } = comment.parse(req.body);
    await addComment(db, req.user!, idFrom(req.params.id), body);
    res.status(204).end();
  });

  router.put('/tasks/:id/assignees/:userId', async (req, res) => {
    await assign(db, req.user!, idFrom(req.params.id), idFrom(req.params.userId));
    res.status(204).end();
  });

  router.delete('/tasks/:id/assignees/:userId', async (req, res) => {
    await unassign(db, req.user!, idFrom(req.params.id), idFrom(req.params.userId));
    res.status(204).end();
  });

  router.put('/tasks/:id/blockers/:blockerId', async (req, res) => {
    await addBlocker(db, req.user!, idFrom(req.params.id), idFrom(req.params.blockerId));
    res.status(204).end();
  });

  router.delete('/tasks/:id/blockers/:blockerId', async (req, res) => {
    await removeBlocker(db, req.user!, idFrom(req.params.id), idFrom(req.params.blockerId));
    res.status(204).end();
  });

  router.delete('/tasks/:id', requireManager, async (req, res) => {
    await deleteTask(db, req.user!, idFrom(req.params.id));
    res.status(204).end();
  });

  return router;
}
