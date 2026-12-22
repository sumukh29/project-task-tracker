import { beforeEach, expect, it } from 'vitest';
import { today } from '../src/tasks/overdue.js';
import { daysFromToday, db, resetDatabase, signIn } from './helpers.js';

let maya: Awaited<ReturnType<typeof signIn>>; // manager, id 1
let sam: typeof maya; // member of Website only, id 2

// How far today is from Monday, so that the tests pass on any day of the week.
const sinceMonday = (new Date(`${today()}T00:00:00Z`).getUTCDay() + 6) % 7;
const untilSunday = 6 - sinceMonday;

beforeEach(async () => {
  await resetDatabase();
  maya = await signIn('maya@example.com');
  sam = await signIn('sam@example.com');
  await maya.post('/api/projects').send({ key: 'WEB', name: 'Website', ownerId: 1 }).expect(201);
  await maya.post('/api/projects').send({ key: 'APP', name: 'App', ownerId: 1 }).expect(201);
  await maya.put('/api/projects/1/members/2').expect(204);
});

const add = (project: number, dueDate: string | null) =>
  maya.post(`/api/projects/${project}/tasks`).send({ title: 'Task', dueDate }).expect(201);
const read = async (agent = maya) => (await agent.get('/api/dashboard').expect(200)).body;

/** Marks a task as finished at noon in India on the given day. */
async function finish(id: number, day: string) {
  await db.query("UPDATE tasks SET status = 'done', completed_at = $2 WHERE id = $1", [id, `${day}T12:00:00+05:30`]);
}

it('counts open, overdue and due this week without overlap', async () => {
  await add(1, daysFromToday(-1)); // overdue
  await add(1, daysFromToday(0)); // due this week
  await add(1, daysFromToday(untilSunday)); // Sunday, still this week
  await add(1, daysFromToday(untilSunday + 1)); // next Monday
  await add(1, null);
  await add(1, daysFromToday(-1)); // finished, so not overdue
  await finish(6, today());
  expect((await read()).totals).toEqual({ open: 5, overdue: 1, dueThisWeek: 2, completedThisWeek: 1 });
});

it('breaks tasks down by status and by person, including people with nothing', async () => {
  await add(1, daysFromToday(-1));
  await add(1, null);
  await maya.put('/api/tasks/1/assignees/2').expect(204);
  await maya.post('/api/tasks/1/status').send({ status: 'in_progress' }).expect(200);
  const { byStatus, byAssignee } = await read();
  expect(byStatus).toEqual({ backlog: 1, in_progress: 1, in_review: 0, blocked: 0, done: 0 });
  expect(byAssignee).toEqual([
    { id: 2, name: 'Sam', open: 1, overdue: 1 },
    { id: null, name: 'Nobody', open: 1, overdue: 0 },
    { id: 1, name: 'Maya', open: 0, overdue: 0 },
  ]);
});

it('counts completions in each of the last eight weeks, starting on Monday', async () => {
  for (let i = 0; i < 4; i++) await add(1, null);
  await finish(1, daysFromToday(-sinceMonday)); // this Monday
  await finish(2, daysFromToday(-sinceMonday - 1)); // last Sunday
  await finish(3, daysFromToday(-sinceMonday - 49)); // the first day covered
  await finish(4, daysFromToday(-sinceMonday - 50)); // one day too old
  const { completions } = await read();
  expect(completions.map((week: { count: number }) => week.count)).toEqual([1, 0, 0, 0, 0, 0, 1, 1]);
  expect(completions[7].weekStart).toBe(daysFromToday(-sinceMonday));
});

it("covers only the viewer's projects, and leaves out archived ones", async () => {
  await add(1, null);
  await add(2, null);
  expect((await read(sam)).totals.open).toBe(1);
  expect((await read(maya)).totals.open).toBe(2);
  await maya.post('/api/projects/2/archive').expect(200);
  expect((await read(maya)).totals.open).toBe(1);
});
