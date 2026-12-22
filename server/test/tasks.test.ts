import { beforeEach, describe, expect, it } from 'vitest';
import { db, resetDatabase, signIn } from './helpers.js';

let maya: Awaited<ReturnType<typeof signIn>>; // manager, id 1
let sam: typeof maya; // member of the project, id 2
let lee: typeof maya; // member of nothing, id 3

beforeEach(async () => {
  await resetDatabase();
  maya = await signIn('maya@example.com');
  sam = await signIn('sam@example.com');
  lee = await signIn('lee@example.com');
  await maya.post('/api/projects').send({ key: 'WEB', name: 'Website', ownerId: 1 }).expect(201);
  await maya.put('/api/projects/1/members/2').expect(204);
});

async function history() {
  const { rows } = await db.query(
    'SELECT actor_id, type, field, old_value, new_value FROM task_events WHERE task_id = 1 ORDER BY id',
  );
  return rows.map((row) => Object.values(row));
}

it('lets a project member create a task, with defaults', async () => {
  const res = await sam.post('/api/projects/1/tasks').send({ title: ' Fix header ' }).expect(201);
  expect(res.body.task).toMatchObject({
    key: 'WEB-1', title: 'Fix header', description: '', priority: 'medium', status: 'backlog', dueDate: null,
  });
});

it('gives tasks created at the same moment different numbers', async () => {
  const titles = ['a', 'b', 'c', 'd', 'e'];
  await Promise.all(titles.map((title) => sam.post('/api/projects/1/tasks').send({ title }).expect(201)));
  const { body } = await sam.get('/api/projects/1/tasks').expect(200);
  expect(body.tasks.map((task: { key: string }) => task.key)).toEqual(['WEB-1', 'WEB-2', 'WEB-3', 'WEB-4', 'WEB-5']);
});

it('explains a value that cannot be saved instead of failing', async () => {
  const create = (body: object) => sam.post('/api/projects/1/tasks').send(body);
  await create({ title: 'Zero byte \u0000' }).expect(400);
  await create({ title: 'Year zero', dueDate: '0000-01-01' }).expect(400);
  await create({ title: 'Huge', description: 'x'.repeat(200_000) }).expect(413);
  await sam.get('/api/tasks/%E0').expect(400);
});

it('hides tasks from people outside the project', async () => {
  await sam.post('/api/projects/1/tasks').send({ title: 'Private' }).expect(201);
  await lee.post('/api/projects/1/tasks').send({ title: 'Sneaky' }).expect(404);
  await lee.get('/api/tasks/1').expect(404);
  await lee.patch('/api/tasks/1').send({ title: 'Changed' }).expect(404);
});

it('refuses missing titles, bad dates and fields that cannot be edited this way', async () => {
  await sam.post('/api/projects/1/tasks').send({ title: '  ' }).expect(400);
  await sam.post('/api/projects/1/tasks').send({ title: 'x', dueDate: '2026-02-30' }).expect(400);
  await sam.post('/api/projects/1/tasks').send({ title: 'x' }).expect(201);
  await sam.patch('/api/tasks/1').send({ status: 'done' }).expect(400);
  await sam.get('/api/tasks/abc').expect(400);
});

describe('history', () => {
  beforeEach(async () => {
    await sam.post('/api/projects/1/tasks').send({ title: 'Old', dueDate: '2027-01-05' }).expect(201);
  });

  it('records who created the task, and each field that changed with both values', async () => {
    await maya.patch('/api/tasks/1').send({ title: 'New', priority: 'medium', dueDate: null }).expect(200);
    expect(await history()).toEqual([
      [2, 'created', null, null, null],
      [1, 'field_changed', 'title', 'Old', 'New'],
      [1, 'field_changed', 'due_date', '2027-01-05', null],
    ]);
  });

  it('records nothing when nothing changed', async () => {
    const before = (await sam.get('/api/tasks/1')).body.task;
    const after = (await sam.patch('/api/tasks/1').send({ title: 'Old' }).expect(200)).body.task;
    expect(after).toEqual(before);
    expect(await history()).toHaveLength(1);
  });

  it('loses no change when two people edit at the same moment', async () => {
    await Promise.all([
      maya.patch('/api/tasks/1').send({ title: 'A' }).expect(200),
      sam.patch('/api/tasks/1').send({ title: 'B' }).expect(200),
    ]);
    const [, first, second] = await history();
    expect(first![3]).toBe('Old');
    expect(second![3]).toBe(first![4]);
  });

  it('cannot be changed or deleted, even directly in the database', async () => {
    const refusal = 'Task history cannot be changed or deleted';
    await expect(db.query("UPDATE task_events SET type = 'created'")).rejects.toThrow(refusal);
    await expect(db.query('DELETE FROM task_events')).rejects.toThrow(refusal);
    await expect(db.query('TRUNCATE task_events')).rejects.toThrow(refusal);
  });
});
