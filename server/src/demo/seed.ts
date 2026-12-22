import type { PoolClient } from 'pg';
import { hashPassword } from '../auth/passwords.js';
import { inTransaction, type Db } from '../db.js';
import type { Status } from '../tasks/lifecycle.js';
import { today } from '../tasks/overdue.js';
import { DEMO_PROJECTS, DEMO_USERS, type DemoPerson, type DemoProject, type DemoTask } from './data.js';

type UserIds = Record<DemoPerson, number>;

const DAY = 24 * 60 * 60 * 1000;
const SEED_LOCK = 4022; // Any fixed number; it stops two servers seeding at once.

/**
 * Creates the demo accounts, projects and tasks, unless they are already there. Safe to run at
 * every start, and it never changes anything that people have added.
 *
 * It writes rows directly instead of calling createTask and moveTask, because those always
 * record the present moment, and the demo needs a believable past.
 */
export async function seedDemo(db: Db, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  await inTransaction(db, async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [SEED_LOCK]);
    const users = await seedUsers(tx, passwordHash);

    const keys = DEMO_PROJECTS.map((project) => project.key);
    const { rows } = await tx.query('SELECT 1 FROM projects WHERE key = ANY($1) LIMIT 1', [keys]);
    if (rows.length > 0) return;

    for (const project of DEMO_PROJECTS) await seedProject(tx, users, project);
    console.log('Added the demo projects');
  });
}

async function seedUsers(tx: PoolClient, passwordHash: string): Promise<UserIds> {
  const ids: Partial<UserIds> = {};
  for (const [name, user] of Object.entries(DEMO_USERS) as [DemoPerson, (typeof DEMO_USERS)[DemoPerson]][]) {
    await tx.query(
      `INSERT INTO users (email, name, role, password_hash) VALUES ($1, $2, $3, $4)
       ON CONFLICT (lower(email)) DO NOTHING`,
      [user.email, user.name, user.role, passwordHash],
    );
    const { rows } = await tx.query<{ id: number }>('SELECT id FROM users WHERE lower(email) = $1', [user.email]);
    ids[name] = rows[0]!.id;
  }
  return ids as UserIds;
}

async function seedProject(tx: PoolClient, users: UserIds, project: DemoProject): Promise<void> {
  const created = daysAgo(Math.max(...project.tasks.map((task) => task.created)) + 1);
  const { rows } = await tx.query<{ id: number }>(
    `INSERT INTO projects (key, name, description, owner_id, next_task_number, archived_at, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $7) RETURNING id`,
    [
      project.key,
      project.name,
      project.description,
      users.maya,
      project.tasks.length + 1,
      project.archived ? daysAgo(1) : null,
      created,
    ],
  );
  const projectId = rows[0]!.id;
  for (const person of project.members) {
    await tx.query('INSERT INTO project_members (project_id, user_id, added_at) VALUES ($1, $2, $3)', [
      projectId,
      users[person],
      created,
    ]);
  }

  const taskIds = new Map<string, number>();
  for (const [index, task] of project.tasks.entries()) {
    taskIds.set(task.title, await seedTask(tx, users, projectId, index + 1, task, taskIds));
  }
}

// The moves that lead from Backlog to each status. Blocked demo tasks were blocked in progress.
const PATHS: Record<Status, Status[]> = {
  backlog: [],
  in_progress: ['in_progress'],
  in_review: ['in_progress', 'in_review'],
  blocked: ['in_progress', 'blocked'],
  done: ['in_progress', 'in_review', 'done'],
};

async function seedTask(
  tx: PoolClient,
  users: UserIds,
  projectId: number,
  number: number,
  task: DemoTask,
  earlierTasks: Map<string, number>,
): Promise<number> {
  const created = daysAgo(task.created);
  const lastMove = daysAgo(task.finished ?? 1);
  const path = PATHS[task.status];
  // Spreads the moves evenly, so that the last one lands exactly on lastMove.
  const moves = path.map((status, index) => ({
    status,
    from: path[index - 1] ?? 'backlog',
    at: new Date(created.getTime() + ((lastMove.getTime() - created.getTime()) * (index + 1)) / path.length),
  }));
  const lastMoveAt = moves.at(-1)?.at ?? created;
  const commentAt = new Date(lastMoveAt.getTime() + DAY / 24);

  const { rows } = await tx.query<{ id: number }>(
    `INSERT INTO tasks (project_id, number, title, description, priority, status, blocked_from, due_date,
                        completed_at, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [
      projectId,
      number,
      task.title,
      task.description ?? '',
      task.priority,
      task.status,
      task.status === 'blocked' ? 'in_progress' : null,
      task.due === undefined ? null : dayFromToday(task.due),
      task.status === 'done' ? lastMoveAt : null,
      users.maya,
      created,
      task.comment ? commentAt : lastMoveAt,
    ],
  );
  const taskId = rows[0]!.id;

  const record = (at: Date, actor: DemoPerson, type: string, details: Record<string, unknown> = {}) =>
    tx.query(
      `INSERT INTO task_events (task_id, actor_id, type, field, old_value, new_value, subject_user_id,
                                subject_task_id, body, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        taskId,
        users[actor],
        type,
        details.field,
        details.oldValue,
        details.newValue,
        details.subjectUserId,
        details.subjectTaskId,
        details.body,
        at,
      ],
    );

  await record(created, 'maya', 'created');
  for (const person of task.who) {
    await tx.query('INSERT INTO task_assignees (task_id, user_id, project_id, assigned_at) VALUES ($1, $2, $3, $4)', [
      taskId,
      users[person],
      projectId,
      created,
    ]);
    await record(created, 'maya', 'assigned', { subjectUserId: users[person] });
  }
  for (const title of task.blockedBy ?? []) {
    const blockerId = earlierTasks.get(title);
    if (!blockerId) throw new Error(`"${task.title}" is blocked by "${title}", which is not an earlier task`);
    await tx.query('INSERT INTO task_dependencies (task_id, blocked_by_task_id, project_id) VALUES ($1, $2, $3)', [
      taskId,
      blockerId,
      projectId,
    ]);
    await record(created, 'maya', 'blocker_added', { subjectTaskId: blockerId });
  }
  for (const move of moves) {
    await record(move.at, task.who[0] ?? 'maya', 'field_changed', {
      field: 'status',
      oldValue: move.from,
      newValue: move.status,
    });
  }
  if (task.comment) await record(commentAt, task.comment[0], 'commented', { body: task.comment[1] });
  return taskId;
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY);
}

function dayFromToday(days: number): string {
  return new Date(Date.parse(today()) + days * DAY).toISOString().slice(0, 10);
}
