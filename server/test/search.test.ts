import { beforeEach, describe, expect, it } from 'vitest';
import { daysFromToday, resetDatabase, signIn } from './helpers.js';

let maya: Awaited<ReturnType<typeof signIn>>; // manager, id 1
let sam: typeof maya; // member of Website only, id 2

beforeEach(async () => {
  await resetDatabase();
  maya = await signIn('maya@example.com');
  sam = await signIn('sam@example.com');
  await maya.post('/api/projects').send({ key: 'WEB', name: 'Website', ownerId: 1 }).expect(201);
  await maya.post('/api/projects').send({ key: 'APP', name: 'App', ownerId: 1 }).expect(201);
  await maya.put('/api/projects/1/members/2').expect(204);
  const add = (project: number, body: object) =>
    maya.post(`/api/projects/${project}/tasks`).send(body).expect(201);
  await add(1, { title: 'Late', priority: 'low', dueDate: daysFromToday(-1) });
  await add(1, { title: 'Due today', description: 'Needs 100% cover', priority: 'urgent', dueDate: daysFromToday(0) });
  await add(1, { title: 'No date', priority: 'high' });
  await add(2, { title: 'App late', priority: 'medium', dueDate: daysFromToday(-5) });
  await maya.put('/api/tasks/2/assignees/2').expect(204);
});

async function titles(agent: typeof maya, query = ''): Promise<string[]> {
  const res = await agent.get(`/api/tasks?${query}`).expect(200);
  return res.body.tasks.map((task: { title: string }) => task.title);
}

describe('who sees what', () => {
  it('lists tasks from every project the viewer can see, and no others', async () => {
    expect(await titles(maya)).toEqual(['App late', 'Late', 'Due today', 'No date']);
    expect(await titles(sam)).toEqual(['Late', 'Due today', 'No date']);
    expect(await titles(sam, 'project=2')).toEqual([]);
  });

  it('leaves out deleted tasks and archived projects', async () => {
    await maya.delete('/api/tasks/1').expect(204);
    await maya.post('/api/projects/2/archive').expect(200);
    expect(await titles(maya)).toEqual(['Due today', 'No date']);
  });

  it('offers only visible projects and people as filters', async () => {
    const { body } = await sam.get('/api/tasks/filter-options').expect(200);
    expect(body).toEqual({
      projects: [{ id: 1, name: 'Website' }],
      people: [{ id: 1, name: 'Maya' }, { id: 2, name: 'Sam' }],
    });
  });
});

describe('filters', () => {
  it('searches titles and descriptions, ignoring capitals', async () => {
    expect(await titles(maya, 'text=LATE')).toEqual(['App late', 'Late']);
    expect(await titles(maya, 'text=cover')).toEqual(['Due today']);
  });

  it('finds a task by its whole key', async () => {
    for (let i = 4; i <= 10; i++) await maya.post('/api/projects/1/tasks').send({ title: `Task ${i}` }).expect(201);
    expect(await titles(maya, 'text=web-1')).toEqual(['Late']); // and not WEB-10
    expect(await titles(sam, 'text=APP-1')).toEqual([]); // a project Sam cannot see
  });

  it('treats % and _ as ordinary characters', async () => {
    expect(await titles(maya, `text=${encodeURIComponent('100%')}`)).toEqual(['Due today']);
    expect(await titles(maya, 'text=_')).toEqual([]);
  });

  it('filters by project, status, priority and assignee, and combines them', async () => {
    await maya.post('/api/tasks/3/status').send({ status: 'in_progress' }).expect(200);
    expect(await titles(maya, 'project=2')).toEqual(['App late']);
    expect(await titles(maya, 'status=in_progress')).toEqual(['No date']);
    expect(await titles(maya, 'priority=urgent')).toEqual(['Due today']);
    expect(await titles(maya, 'assignee=2')).toEqual(['Due today']);
    expect(await titles(sam, 'assignee=me')).toEqual(['Due today']);
    expect(await titles(maya, 'assignee=none')).toEqual(['App late', 'Late', 'No date']);
    expect(await titles(maya, 'assignee=none&project=1&text=late')).toEqual(['Late']);
  });

  it('can list everything that is not Done', async () => {
    for (const status of ['in_progress', 'in_review', 'done']) {
      await maya.post('/api/tasks/1/status').send({ status }).expect(200);
    }
    expect(await titles(maya, 'status=open')).toEqual(['App late', 'Due today', 'No date']);
  });

  it('counts a task as overdue only after its due date, and not once it is Done', async () => {
    expect(await titles(maya, 'overdue=true')).toEqual(['App late', 'Late']);
    for (const status of ['in_progress', 'in_review', 'done']) {
      await maya.post('/api/tasks/1/status').send({ status }).expect(200);
    }
    expect(await titles(maya, 'overdue=true')).toEqual(['App late']);
  });

  it('refuses filters it does not understand', async () => {
    for (const query of ['status=finished', 'sort=title', 'assignee=bob', 'page=0', 'project=abc']) {
      await maya.get(`/api/tasks?${query}`).expect(400);
    }
  });
});

describe('sorting and pages', () => {
  it('sorts by due date, priority and last update, with undated tasks always last', async () => {
    expect(await titles(maya, 'sort=due&direction=desc')).toEqual(['Due today', 'Late', 'App late', 'No date']);
    expect(await titles(maya, 'sort=priority&direction=desc')).toEqual(['Due today', 'No date', 'App late', 'Late']);
    await maya.post('/api/tasks/1/comments').send({ body: 'Chasing this' }).expect(204);
    expect((await titles(maya, 'sort=updated&direction=desc'))[0]).toBe('Late');
  });

  it('splits results into pages, and counts every match', async () => {
    const titlesToAdd = Array.from({ length: 23 }, (_, i) => `Extra ${i}`);
    for (const title of titlesToAdd) await maya.post('/api/projects/1/tasks').send({ title }).expect(201);
    const first = (await maya.get('/api/tasks?text=extra')).body;
    const second = (await maya.get('/api/tasks?text=extra&page=2')).body;
    expect([first.total, first.tasks.length, second.total, second.tasks.length]).toEqual([23, 20, 23, 3]);
    const seen = [...first.tasks, ...second.tasks].map((task: { title: string }) => task.title);
    expect(new Set(seen)).toEqual(new Set(titlesToAdd));
  });
});
