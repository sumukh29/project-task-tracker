import { beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase, signIn } from './helpers.js';

let maya: Awaited<ReturnType<typeof signIn>>; // manager, id 1
let sam: typeof maya; // member, id 2

beforeEach(async () => {
  await resetDatabase();
  maya = await signIn('maya@example.com');
  sam = await signIn('sam@example.com');
  await maya.post('/api/projects').send({ key: 'web', name: 'Website', ownerId: 1 }).expect(201);
});

describe('creating and editing', () => {
  it('saves the project, puts the key in capitals and makes the owner a member', async () => {
    const res = await maya.get('/api/projects/1').expect(200);
    expect(res.body.project).toMatchObject({ key: 'WEB', name: 'Website', description: '', ownerName: 'Maya' });
    expect(res.body.members.map((member: { id: number }) => member.id)).toEqual([1]);
  });

  it('changes only the fields that were sent, and makes a new owner a member', async () => {
    const res = await maya.patch('/api/projects/1').send({ ownerId: 2 }).expect(200);
    expect(res.body.project).toMatchObject({ key: 'WEB', name: 'Website', ownerName: 'Sam' });
    await sam.get('/api/projects/1').expect(200);
  });

  it('explains a duplicate key, a bad key and an unknown owner', async () => {
    const duplicate = await maya.post('/api/projects').send({ key: 'WEB', name: 'Other', ownerId: 1 });
    expect([duplicate.status, duplicate.body.error]).toEqual([409, 'Another project already uses this key']);
    await maya.post('/api/projects').send({ key: '1!', name: 'Other', ownerId: 1 }).expect(400);
    const owner = await maya.post('/api/projects').send({ key: 'APP', name: 'App', ownerId: 99 });
    expect([owner.status, owner.body.error]).toEqual([400, 'That person does not exist']);
  });
});

describe('what members can see and do', () => {
  it('shows a member only the projects they belong to', async () => {
    expect((await sam.get('/api/projects')).body.projects).toEqual([]);
    await sam.get('/api/projects/1').expect(404);
    await sam.get('/api/projects/1/tasks').expect(404);

    await maya.put('/api/projects/1/members/2').expect(204);
    expect((await sam.get('/api/projects')).body.projects).toHaveLength(1);
    await sam.get('/api/projects/1').expect(200);

    await maya.delete('/api/projects/1/members/2').expect(204);
    await sam.get('/api/projects/1').expect(404);
  });

  it('refuses every project change from a member, even in their own project', async () => {
    await maya.put('/api/projects/1/members/2').expect(204);
    await sam.post('/api/projects').send({ key: 'APP', name: 'App', ownerId: 2 }).expect(403);
    await sam.patch('/api/projects/1').send({ name: 'Mine' }).expect(403);
    await sam.post('/api/projects/1/archive').expect(403);
    await sam.post('/api/projects/1/restore').expect(403);
    await sam.put('/api/projects/1/members/3').expect(403);
    await sam.delete('/api/projects/1/members/1').expect(403);
  });
});

it('refuses to remove the owner', async () => {
  await maya.delete('/api/projects/1/members/1').expect(409);
});

describe('archiving', () => {
  it('hides the project from the default list, keeps its tasks, and can be undone', async () => {
    await maya.post('/api/projects/1/tasks').send({ title: 'Keep me' }).expect(201);
    await maya.post('/api/projects/1/archive').expect(200);
    expect((await maya.get('/api/projects')).body.projects).toEqual([]);
    expect((await maya.get('/api/projects?archived=true')).body.projects).toHaveLength(1);

    await maya.post('/api/projects/1/restore').expect(200);
    expect((await maya.get('/api/projects')).body.projects).toHaveLength(1);
    expect((await maya.get('/api/projects/1/tasks')).body.tasks).toHaveLength(1);
  });

  it('makes the project read-only until it is restored', async () => {
    await maya.post('/api/projects/1/tasks').send({ title: 'Old' }).expect(201);
    await maya.post('/api/projects/1/archive').expect(200);
    await maya.patch('/api/projects/1').send({ name: 'New' }).expect(409);
    await maya.put('/api/projects/1/members/2').expect(409);
    await maya.post('/api/projects/1/tasks').send({ title: 'New' }).expect(409);
    await maya.patch('/api/tasks/1').send({ title: 'New' }).expect(409);
    await maya.get('/api/tasks/1').expect(200);
  });
});
