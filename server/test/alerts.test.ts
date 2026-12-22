import { beforeEach, expect, it } from 'vitest';
import { daysFromToday, resetDatabase, signIn } from './helpers.js';

let maya: Awaited<ReturnType<typeof signIn>>; // manager, id 1
let sam: typeof maya; // member, id 2, assigned to the late task
const LATE = daysFromToday(-3);

beforeEach(async () => {
  await resetDatabase();
  maya = await signIn('maya@example.com');
  sam = await signIn('sam@example.com');
  await maya.post('/api/projects').send({ key: 'WEB', name: 'Website', ownerId: 1 }).expect(201);
  await maya.put('/api/projects/1/members/2').expect(204);
  await maya.post('/api/projects/1/tasks').send({ title: 'Late', dueDate: LATE }).expect(201);
  await maya.post('/api/projects/1/tasks').send({ title: 'Due today', dueDate: daysFromToday(0) }).expect(201);
  await maya.put('/api/tasks/1/assignees/2').expect(204);
});

/** The alerts someone sees, after checking that the badge shows the same number. */
async function alerts(agent: typeof maya): Promise<string[]> {
  const { body } = await agent.get('/api/alerts').expect(200);
  expect((await agent.get('/api/alerts/count').expect(200)).body.count).toBe(body.alerts.length);
  return body.alerts.map((task: { title: string }) => task.title);
}
const setDueDate = (dueDate: string | null) => maya.patch('/api/tasks/1').send({ dueDate }).expect(200);

it('shows overdue tasks to everyone who can see them, but not to others', async () => {
  const lee = await signIn('lee@example.com');
  expect(await alerts(maya)).toEqual(['Late']);
  expect(await alerts(sam)).toEqual(['Late']);
  expect(await alerts(lee)).toEqual([]);
});

it('lets an assignee dismiss an alert, for themselves only', async () => {
  await sam.post('/api/tasks/1/dismiss-alert').expect(204);
  await sam.post('/api/tasks/1/dismiss-alert').expect(204);
  expect(await alerts(sam)).toEqual([]);
  expect(await alerts(maya)).toEqual(['Late']);
});

it('refuses to dismiss for someone not assigned, even a manager, or a task that is not overdue', async () => {
  await maya.post('/api/tasks/1/dismiss-alert').expect(403);
  await maya.post('/api/tasks/2/dismiss-alert').expect(409);
});

it('brings a dismissed alert back when the due date changes', async () => {
  await sam.post('/api/tasks/1/dismiss-alert').expect(204);
  await setDueDate(daysFromToday(-1));
  expect(await alerts(sam)).toEqual(['Late']);
});

it('brings it back even when the date is changed away and back again', async () => {
  await sam.post('/api/tasks/1/dismiss-alert').expect(204);
  await setDueDate(daysFromToday(5));
  expect(await alerts(sam)).toEqual([]); // not overdue for now
  await setDueDate(LATE);
  expect(await alerts(sam)).toEqual(['Late']);
});

it('brings it back when the date is changed in bulk', async () => {
  await sam.post('/api/tasks/1/dismiss-alert').expect(204);
  const change = { type: 'dueDate', dueDate: daysFromToday(-1) };
  await maya.post('/api/tasks/bulk').send({ taskIds: [1], change }).expect(200);
  expect(await alerts(sam)).toEqual(['Late']);
});

it('keeps it dismissed when something other than the due date changes', async () => {
  await sam.post('/api/tasks/1/dismiss-alert').expect(204);
  await maya.patch('/api/tasks/1').send({ title: 'Renamed', dueDate: LATE }).expect(200);
  expect(await alerts(sam)).toEqual([]);
});

it('stops when the task is Done, and when its project is archived', async () => {
  for (const status of ['in_progress', 'in_review', 'done']) {
    await maya.post('/api/tasks/1/status').send({ status }).expect(200);
  }
  expect(await alerts(sam)).toEqual([]);
  await maya.post('/api/tasks/1/status').send({ status: 'in_progress' }).expect(200);
  expect(await alerts(sam)).toEqual(['Late']);
  await maya.post('/api/projects/1/archive').expect(200);
  expect(await alerts(maya)).toEqual([]);
});
