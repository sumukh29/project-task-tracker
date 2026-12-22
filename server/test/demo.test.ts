import { beforeEach, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../src/demo/data.js';
import { seedDemo } from '../src/demo/seed.js';
import { db, PASSWORD, resetDatabase, signIn } from './helpers.js';

// History cannot be corrected after it is written, so the demo data has to be right first time.
beforeEach(resetDatabase);

const count = async (sql: string) => (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${sql}`)).rows[0]!.n;

it('adds the demo once, next to projects that already exist', async () => {
  const maya = await signIn('maya@example.com');
  await maya.post('/api/projects').send({ key: 'WEB', name: 'Mine', ownerId: 1 }).expect(201);
  await seedDemo(db, PASSWORD);
  const events = await count('task_events');
  await seedDemo(db, PASSWORD);
  expect(await count('projects')).toBe(DEMO_PROJECTS.length + 1);
  expect(await count('task_events')).toBe(events);
});

it('tells a story that the rules would have allowed', async () => {
  await seedDemo(db, PASSWORD);
  // Nothing happens in the future, and each timeline is in order.
  expect(await count('task_events WHERE created_at > now()')).toBe(0);
  expect(await count(`(SELECT created_at < lag(created_at) OVER (PARTITION BY task_id ORDER BY id) AS wrong
                         FROM task_events) e WHERE wrong`)).toBe(0);
  // A finished task's blockers were finished before it.
  expect(await count(`task_dependencies d JOIN tasks t ON t.id = d.task_id JOIN tasks b ON b.id = d.blocked_by_task_id
                       WHERE t.status = 'done' AND (b.status <> 'done' OR b.completed_at > t.completed_at)`)).toBe(0);
  // Every blocking task existed when it was linked.
  expect(await count(`task_dependencies d JOIN tasks t ON t.id = d.task_id JOIN tasks b ON b.id = d.blocked_by_task_id
                       WHERE b.created_at > t.created_at`)).toBe(0);
  // Each task's status matches the last move in its timeline.
  expect(await count(`tasks t WHERE t.status::text <> coalesce((SELECT e.new_value FROM task_events e
                       WHERE e.task_id = t.id AND e.field = 'status' ORDER BY e.id DESC LIMIT 1), 'backlog')`)).toBe(0);
});

it('gives both demo roles something to look at', async () => {
  await seedDemo(db, PASSWORD);
  const manager = (await (await signIn('manager@demo.test')).get('/api/dashboard').expect(200)).body;
  const member = (await (await signIn('member@demo.test')).get('/api/dashboard').expect(200)).body;
  for (const { totals } of [manager, member]) {
    expect(totals.open).toBeGreaterThan(0);
    expect(totals.overdue).toBeGreaterThan(0);
  }
  expect(member.totals.open).toBeLessThan(manager.totals.open);
  expect(manager.byAssignee.some((person: { open: number }) => person.open === 0)).toBe(true);
});
