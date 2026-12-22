import { beforeEach, describe, expect, it } from 'vitest';
import { db, resetDatabase, signIn } from './helpers.js';
import { checkMove, legalMoves, type LifecycleTask, type Status } from '../src/tasks/lifecycle.js';

describe('the rules on their own', () => {
  const statuses: Status[] = ['backlog', 'in_progress', 'in_review', 'blocked', 'done'];
  const cases: [LifecycleTask, Status[]][] = [
    [{ status: 'backlog', blockedFrom: null }, ['in_progress']],
    [{ status: 'in_progress', blockedFrom: null }, ['in_review', 'blocked']],
    [{ status: 'in_review', blockedFrom: null }, ['done', 'blocked']],
    [{ status: 'blocked', blockedFrom: 'in_progress' }, ['in_progress']],
    [{ status: 'blocked', blockedFrom: 'in_review' }, ['in_review']],
    [{ status: 'done', blockedFrom: null }, ['in_progress']],
  ];

  it.each(cases)('%o can only move to %o', (task, allowed) => {
    expect(legalMoves(task, [])).toEqual(allowed);
    for (const to of statuses) {
      if (allowed.includes(to)) expect(() => checkMove(task, to, [])).not.toThrow();
      else expect(() => checkMove(task, to, [])).toThrow(/can only move to|already/);
    }
  });
});

describe('through the API', () => {
  let maya: Awaited<ReturnType<typeof signIn>>; // manager
  let sam: typeof maya; // member of project 1
  let lee: typeof maya; // member of nothing

  beforeEach(async () => {
    await resetDatabase();
    maya = await signIn('maya@example.com');
    sam = await signIn('sam@example.com');
    lee = await signIn('lee@example.com');
    await maya.post('/api/projects').send({ key: 'WEB', name: 'Website', ownerId: 1 }).expect(201);
    await maya.put('/api/projects/1/members/2').expect(204);
    await sam.post('/api/projects/1/tasks').send({ title: 'First' }).expect(201);
    await sam.post('/api/projects/1/tasks').send({ title: 'Second' }).expect(201);
  });

  async function move(taskId: number, ...path: Status[]) {
    for (const status of path) await sam.post(`/api/tasks/${taskId}/status`).send({ status }).expect(200);
  }
  const open = async (taskId: number) => (await maya.get(`/api/tasks/${taskId}`).expect(200)).body;

  it('refuses Backlog to Done and explains why', async () => {
    const res = await sam.post('/api/tasks/1/status').send({ status: 'done' }).expect(409);
    expect(res.body.error).toBe('A task that is Backlog can only move to In Progress, not to Done');
    expect((await open(1)).task.status).toBe('backlog');
  });

  it('returns an unblocked task to where it was, and records every move', async () => {
    await move(1, 'in_progress', 'in_review', 'blocked');
    expect((await open(1)).moves).toEqual(['in_review']);
    await sam.post('/api/tasks/1/status').send({ status: 'in_progress' }).expect(409);
    await move(1, 'in_review');
    const { timeline } = await open(1);
    expect(timeline.slice(1).map((e: { newValue: string }) => e.newValue)).toEqual([
      'in_progress', 'in_review', 'blocked', 'in_review',
    ]);
  });

  it('sets the completion date on Done and clears it on reopening', async () => {
    const completed = async () => (await db.query('SELECT completed_at FROM tasks WHERE id = 1')).rows[0].completed_at;
    await move(1, 'in_progress', 'in_review', 'done');
    expect(await completed()).toBeInstanceOf(Date);
    await move(1, 'in_progress');
    expect(await completed()).toBeNull();
  });

  it('refuses Done while a blocking task is unfinished, then allows it', async () => {
    await sam.put('/api/tasks/1/blockers/2').expect(204);
    await move(1, 'in_progress', 'in_review');
    expect((await open(1)).moves).toEqual(['blocked']);
    const res = await sam.post('/api/tasks/1/status').send({ status: 'done' }).expect(409);
    expect(res.body.error).toContain('WEB-2');

    await move(2, 'in_progress', 'in_review', 'done');
    expect((await open(1)).moves).toEqual(['done', 'blocked']);
    await move(1, 'done');
  });

  it('refuses blockers that make no sense', async () => {
    await maya.post('/api/projects').send({ key: 'APP', name: 'App', ownerId: 1 }).expect(201);
    await maya.post('/api/projects/2/tasks').send({ title: 'Elsewhere' }).expect(201);
    await maya.put('/api/tasks/1/blockers/3').expect(400); // another project
    await sam.put('/api/tasks/1/blockers/3').expect(404); // a project Sam cannot see
    await sam.put('/api/tasks/1/blockers/1').expect(400); // itself
    await sam.put('/api/tasks/1/blockers/2').expect(204);
    await sam.put('/api/tasks/2/blockers/1').expect(409); // each blocking the other
  });

  it('refuses a loop of blockers of any length, but allows two routes to the same task', async () => {
    for (const title of ['Third', 'Fourth']) {
      await sam.post('/api/projects/1/tasks').send({ title }).expect(201); // ids 3 and 4
    }
    await sam.put('/api/tasks/1/blockers/2').expect(204);
    await sam.put('/api/tasks/2/blockers/3').expect(204);
    await sam.put('/api/tasks/3/blockers/4').expect(204);
    const refused = await sam.put('/api/tasks/4/blockers/1').expect(409);
    expect(refused.body.error).toMatch(/^WEB-1 is already waiting for WEB-4/);
    await sam.put('/api/tasks/1/blockers/4').expect(204); // not a loop: 1 waits for 4 both ways

    await sam.delete('/api/tasks/2/blockers/3').expect(204);
    await sam.delete('/api/tasks/1/blockers/4').expect(204);
    await sam.put('/api/tasks/4/blockers/1').expect(204); // the chain is broken, so this is fine now
  });

  it('refuses an unfinished blocker on a task that is Done', async () => {
    await move(1, 'in_progress', 'in_review', 'done');
    await sam.put('/api/tasks/1/blockers/2').expect(409);
  });

  it('records blockers added and removed once each', async () => {
    await sam.put('/api/tasks/1/blockers/2').expect(204);
    await sam.put('/api/tasks/1/blockers/2').expect(204);
    await sam.delete('/api/tasks/1/blockers/2').expect(204);
    await sam.delete('/api/tasks/1/blockers/2').expect(204);
    const { timeline } = await open(1);
    expect(timeline.map((e: { type: string; subjectTask: string }) => [e.type, e.subjectTask])).toEqual([
      ['created', null], ['blocker_added', 'WEB-2 Second'], ['blocker_removed', 'WEB-2 Second'],
    ]);
  });

  it('shows comments in the timeline, with no way to edit or delete them', async () => {
    await sam.post('/api/tasks/1/comments').send({ body: 'Waiting for the client' }).expect(204);
    await sam.post('/api/tasks/1/comments').send({ body: '  ' }).expect(400);
    await lee.post('/api/tasks/1/comments').send({ body: 'Hello' }).expect(404);
    const { timeline } = await open(1);
    expect(timeline.at(-1)).toMatchObject({ type: 'commented', actorName: 'Sam', body: 'Waiting for the client' });
    await maya.delete(`/api/tasks/1/comments/${timeline.at(-1).id}`).expect(404);
    await maya.patch(`/api/tasks/1/comments/${timeline.at(-1).id}`).send({ body: 'x' }).expect(404);
  });

  it('lets only managers delete, hides the task, frees what it blocked, and keeps its history', async () => {
    await sam.put('/api/tasks/1/blockers/2').expect(204);
    await sam.delete('/api/tasks/2').expect(403);
    await maya.delete('/api/tasks/2').expect(204);

    expect((await sam.get('/api/projects/1/tasks')).body.tasks).toHaveLength(1);
    await sam.get('/api/tasks/2').expect(404);
    await sam.get('/api/projects/1/tasks?deleted=true').expect(403);
    await maya.post('/api/tasks/2/comments').send({ body: 'Too late' }).expect(404);

    const blocked = await open(1);
    expect(blocked.blockers).toEqual([]);
    expect(blocked.timeline.at(-1)).toMatchObject({ type: 'blocker_removed', subjectTask: 'WEB-2 Second' });

    const deleted = await open(2);
    expect(deleted.moves).toEqual([]);
    expect(deleted.timeline.map((e: { type: string }) => e.type)).toEqual(['created', 'deleted']);
  });

  it('refuses moves, comments, blockers and deleting in an archived project', async () => {
    await maya.post('/api/projects/1/archive').expect(200);
    await maya.post('/api/tasks/1/status').send({ status: 'in_progress' }).expect(409);
    await maya.post('/api/tasks/1/comments').send({ body: 'x' }).expect(409);
    await maya.put('/api/tasks/1/blockers/2').expect(409);
    await maya.delete('/api/tasks/1').expect(409);
  });
});
