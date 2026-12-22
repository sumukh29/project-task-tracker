import { inTransaction, type Db, type Queryable } from '../db.js';
import { HttpError } from '../errors.js';
import { lockActiveProject, visibleProjects } from '../projects/access.js';
import type { User } from '../users/users.js';
import { recordEvent } from './history.js';
import type { Status } from './lifecycle.js';
import { isOverdue } from './overdue.js';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface TaskInput {
  title: string;
  description: string;
  priority: Priority;
  dueDate: string | null;
}

export interface Task extends TaskInput {
  id: number;
  projectId: number;
  projectName: string;
  /** The readable name, such as WEB-12. */
  key: string;
  status: Status;
  blockedFrom: Status | null;
  createdAt: Date;
  updatedAt: Date;
  /** Set only on deleted tasks, which only managers can open. */
  deletedAt: Date | null;
  assignees: { id: number; name: string }[];
  overdue: boolean;
}

/** A task as the database returns it, before toTask. */
export type TaskRow = Omit<Task, 'overdue'>;

export const SELECT_TASK = `
  SELECT t.id, t.project_id AS "projectId", p.name AS "projectName", p.key || '-' || t.number AS key,
         t.title, t.description, t.priority, t.status, t.blocked_from AS "blockedFrom",
         t.due_date AS "dueDate", t.created_at AS "createdAt", t.updated_at AS "updatedAt",
         t.deleted_at AS "deletedAt",
         (SELECT coalesce(json_agg(json_build_object('id', u.id, 'name', u.name) ORDER BY u.name, u.id), '[]')
            FROM task_assignees a JOIN users u ON u.id = a.user_id
           WHERE a.task_id = t.id) AS assignees
    FROM tasks t JOIN projects p ON p.id = t.project_id`;

export function toTask(row: TaskRow): Task {
  return { ...row, overdue: isOverdue(row) };
}

export async function listProjectTasks(db: Db, projectId: number, deleted = false): Promise<Task[]> {
  const { rows } = await db.query<TaskRow>(
    `${SELECT_TASK} WHERE t.project_id = $1 AND (t.deleted_at IS NOT NULL) = $2 ORDER BY t.number`,
    [projectId, deleted],
  );
  return rows.map(toTask);
}

/** Finds a task that can be worked on. A deleted task counts as not found. */
export async function getTask(db: Queryable, user: User, id: number): Promise<Task> {
  const task = await getTaskEvenDeleted(db, user, id);
  if (task.deletedAt) throw new HttpError(404, 'Task not found');
  return task;
}

/** For reading only: managers can still open a deleted task to see its history. */
export async function getTaskToRead(db: Queryable, user: User, id: number): Promise<Task> {
  return user.role === 'manager' ? getTaskEvenDeleted(db, user, id) : getTask(db, user, id);
}

async function getTaskEvenDeleted(db: Queryable, user: User, id: number): Promise<Task> {
  const params: unknown[] = [id];
  const { rows } = await db.query<TaskRow>(`${SELECT_TASK} WHERE t.id = $1 AND ${visibleProjects(user, params)}`, params);
  if (!rows[0]) throw new HttpError(404, 'Task not found');
  return toTask(rows[0]);
}

export function createTask(db: Db, user: User, projectId: number, input: TaskInput): Promise<Task> {
  return inTransaction(db, async (tx) => {
    await lockActiveProject(tx, user, projectId);
    // The project is locked, so two tasks created at once cannot get the same number.
    const { rows } = await tx.query<{ id: number }>(
      `WITH project AS (
         UPDATE projects SET next_task_number = next_task_number + 1 WHERE id = $1
         RETURNING next_task_number - 1 AS number
       )
       INSERT INTO tasks (project_id, number, title, description, priority, due_date, created_by)
       SELECT $1, number, $2, $3, $4, $5, $6 FROM project
       RETURNING id`,
      [projectId, input.title, input.description, input.priority, input.dueDate, user.id],
    );
    const id = rows[0]!.id;
    await recordEvent(tx, id, user.id, { type: 'created' });
    return getTask(tx, user, id);
  });
}

const COLUMNS = {
  title: 'title',
  description: 'description',
  priority: 'priority',
  dueDate: 'due_date',
} as const satisfies Record<keyof TaskInput, string>;

/** Saves only the fields that really changed, with one history entry for each. */
export function updateTask(db: Db, user: User, id: number, changes: Partial<TaskInput>): Promise<Task> {
  return inTransaction(db, async (tx) => {
    const before = await lockTask(tx, user, id);

    for (const field of Object.keys(COLUMNS) as (keyof TaskInput)[]) {
      const newValue = changes[field];
      if (newValue === undefined || newValue === before[field]) continue;
      const column = COLUMNS[field]; // from the fixed list above, never from the request
      await tx.query(`UPDATE tasks SET ${column} = $2 WHERE id = $1`, [id, newValue]);
      await recordEvent(tx, id, user.id, {
        type: 'field_changed',
        field: column,
        oldValue: before[field],
        newValue,
      });
      // A new due date is a new deadline, so its overdue alert must be able to appear again.
      if (field === 'dueDate') await tx.query('DELETE FROM alert_dismissals WHERE task_id = $1', [id]);
    }
    return getTask(tx, user, id);
  });
}

/** Holds the task's project, which every change does first, so changes run one at a time. */
export async function lockTask(tx: Queryable, user: User, id: number): Promise<Task> {
  const { projectId } = await getTask(tx, user, id);
  await lockActiveProject(tx, user, projectId);
  // Read again: someone may have changed the task while we waited for the lock.
  return getTask(tx, user, id);
}
