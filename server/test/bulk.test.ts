import { beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase, signIn } from './helpers.js';

let maya: Awaited<ReturnType<typeof signIn>>; // manager, id 1
let sam: typeof maya; // member of Website only, id 2

// Tasks 1 and 2 are in Website; task 3 is in App.
beforeEach(async () => {
  await resetDatabase();
  maya = await signIn('maya@example.com');
  sam = await signIn('sam@example.com');
  await maya.post('/api/projects').send({ key: 'WEB', name: 'Website', ownerId: 1 }).expect(201);
  await maya.post('/api/projects').send({ key: 'APP', name: 'App', ownerId: 1 }).expect(201);
  await maya.put('/api/projects/1/members/2').expect(204);
  await maya.post('/api/projects/1/tasks').send({ title: 'One' }).expect(201);
  await maya.post('/api/projects/1/tasks').send({ title: 'Two, "quoted"', description: '=1+1' }).expect(201);
  await maya.post('/api/projects/2/tasks').send({ title: 'Three' }).expect(201);
});

async function bulk(agent: typeof maya, taskIds: number[], change: object) {
  const res = await agent.post('/api/tasks/bulk').send({ taskIds, change }).expect(200);
  return res.body.results as { taskId: number; ok: boolean; error: string | null }[];
}
const read = async (id: number) => (await maya.get(`/api/tasks/${id}`).expect(200)).body;

describe('bulk changes', () => {
  it('makes the legal moves and explains each refusal', async () => {
    await maya.post('/api/tasks/1/status').send({ status: 'in_progress' }).expect(200);
    const results = await bulk(maya, [1, 2, 3], { type: 'status', status: 'in_review' });
    expect(results.map((result) => result.ok)).toEqual([true, false, false]);
    expect(results[1]!.error).toBe('A task that is Backlog can only move to In Progress, not to In Review');
    expect((await read(1)).task.status).toBe('in_review');
    expect((await read(2)).task.status).toBe('backlog');
  });

  it('assigns only where the person is a member', async () => {
    const results = await bulk(maya, [1, 3], { type: 'assign', userId: 2 });
    expect(results).toEqual([
      { taskId: 1, ok: true, error: null },
      { taskId: 3, ok: false, error: "Only members of the task's project can be assigned to it" },
    ]);
    await bulk(maya, [1], { type: 'unassign', userId: 2 });
    expect((await read(1)).task.assignees).toEqual([]);
  });

  it('sets a due date, with a history entry on each task', async () => {
    await bulk(maya, [1, 2], { type: 'dueDate', dueDate: '2027-03-01' });
    for (const id of [1, 2]) {
      expect((await read(id)).timeline.at(-1)).toMatchObject({ field: 'due_date', newValue: '2027-03-01' });
    }
  });

  it('does not touch or reveal tasks the person cannot see', async () => {
    const results = await bulk(sam, [1, 3, 99], { type: 'dueDate', dueDate: '2027-03-01' });
    expect(results.map((result) => result.error)).toEqual([null, 'Task not found', 'Task not found']);
    expect((await read(3)).task.dueDate).toBeNull();
  });

  it('refuses an empty selection, too many tasks and unknown changes', async () => {
    const dueDate = { type: 'dueDate', dueDate: null };
    const tooMany = Array.from({ length: 101 }, (_, i) => i + 1);
    for (const body of [
      { taskIds: [], change: dueDate },
      { taskIds: tooMany, change: dueDate },
      { taskIds: [1], change: { type: 'delete' } },
    ]) {
      await maya.post('/api/tasks/bulk').send(body).expect(400);
    }
  });
});

describe('CSV export', () => {
  it('exports exactly the filtered list, ignoring pages', async () => {
    const res = await maya.get('/api/tasks/export.csv?project=1&page=5').expect(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename=tasks-[\d-]+\.csv$/);
    const lines = res.text.trim().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^\uFEFF?Task,Title,Description/);
    expect(lines[1]).toMatch(/^WEB-1,One,/);
  });

  it('quotes commas and quotes, and stops text from running as a formula', async () => {
    const res = await maya.get('/api/tasks/export.csv?text=two').expect(200);
    expect(res.text).toContain(`WEB-2,"Two, ""quoted""",'=1+1,Website,Backlog`);
  });

  it('leaves out tasks the person cannot see', async () => {
    const res = await sam.get('/api/tasks/export.csv').expect(200);
    expect(res.text).not.toContain('Three');
  });
});
