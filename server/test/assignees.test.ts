import { beforeEach, expect, it } from 'vitest';
import { db, resetDatabase, signIn } from './helpers.js';

let maya: Awaited<ReturnType<typeof signIn>>; // manager, id 1
let sam: typeof maya; // member of the project, id 2

beforeEach(async () => {
  await resetDatabase();
  maya = await signIn('maya@example.com');
  sam = await signIn('sam@example.com');
  await maya.post('/api/projects').send({ key: 'WEB', name: 'Website', ownerId: 1 }).expect(201);
  await maya.put('/api/projects/1/members/2').expect(204);
  await maya.post('/api/projects/1/tasks').send({ title: 'First' }).expect(201);
  await maya.post('/api/projects/1/tasks').send({ title: 'Second' }).expect(201);
});

const open = async (id: number) => (await maya.get(`/api/tasks/${id}`).expect(200)).body;
const names = (task: { assignees: { name: string }[] }) => task.assignees.map((person) => person.name);

it('assigns several people, and records each once', async () => {
  await sam.put('/api/tasks/1/assignees/2').expect(204);
  await sam.put('/api/tasks/1/assignees/2').expect(204);
  await sam.put('/api/tasks/1/assignees/1').expect(204);
  await sam.delete('/api/tasks/1/assignees/1').expect(204);
  const { task, timeline } = await open(1);
  expect(names(task)).toEqual(['Sam']);
  expect(timeline.slice(1).map((e: { type: string; subjectUser: string }) => [e.type, e.subjectUser])).toEqual([
    ['assigned', 'Sam'], ['assigned', 'Maya'], ['unassigned', 'Maya'],
  ]);
});

it('refuses people outside the project, even when a manager asks', async () => {
  const res = await maya.put('/api/tasks/1/assignees/3').expect(409);
  expect(res.body.error).toBe("Only members of the task's project can be assigned to it");
  expect(names((await open(1)).task)).toEqual([]);
});

it('unassigns someone from every task when they leave the project, and records it on each', async () => {
  await maya.put('/api/tasks/1/assignees/2').expect(204);
  await maya.put('/api/tasks/2/assignees/2').expect(204);
  await maya.delete('/api/tasks/2').expect(204); // a deleted task must not get in the way
  await maya.delete('/api/projects/1/members/2').expect(204);
  for (const id of [1, 2]) {
    const { task, timeline } = await open(id);
    expect(names(task)).toEqual([]);
    expect(timeline.at(-1)).toMatchObject({ type: 'unassigned', subjectUser: 'Sam', actorName: 'Maya' });
  }
});

it('is backed by the database, which refuses to lose an assignment silently', async () => {
  await maya.put('/api/tasks/1/assignees/2').expect(204);
  await expect(db.query('DELETE FROM project_members WHERE user_id = 2')).rejects.toThrow('assignee_is_project_member');
});
