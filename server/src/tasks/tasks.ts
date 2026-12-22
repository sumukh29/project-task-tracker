import { inTransaction, type Db, type Queryable } from '../db.js';
import { HttpError } from '../errors.js';
import { lockActiveProject, visibleProjects } from '../projects/access.js';
import type { User } from '../users/users.js';
import { recordEvent } from './history.js';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type Status = 'backlog' | 'in_progress' | 'in_review' | 'blocked' | 'done';

export interface TaskInput {
  title: string;
  description: string;
  priority: Priority;
  dueDate: string | null;
}

export interface Task extends TaskInput {
  id: number;
  projectId: number;
  /** The readable name, such as WEB-12. */
  key: string;
  status: Status;
  createdAt: Date;
  updatedAt: Date;
}

// Deleted tasks are left out here, so nothing that reads through this can show one.
const SELECT_TASK = `
  SELECT t.id, t.project_id AS "projectId", p.key || '-' || t.number AS key,
         t.title, t.description, t.priority, t.status, t.due_date AS "dueDate",
         t.created_at AS "createdAt", t.updated_at AS "updatedAt"
    FROM tasks t JOIN projects p ON p.id = t.project_id AND t.deleted_at IS NULL`;

export async function listProjectTasks(db: Db, projectId: number): Promise<Task[]> {
  const { rows } = await db.query<Task>(`${SELECT_TASK} WHERE t.project_id = $1 ORDER BY t.number`, [projectId]);
  return rows;
}

export async function getTask(db: Queryable, user: User, id: number): Promise<Task> {
  const params: unknown[] = [id];
  const { rows } = await db.query<Task>(`${SELECT_TASK} WHERE t.id = $1 AND ${visibleProjects(user, params)}`, params);
  if (!rows[0]) throw new HttpError(404, 'Task not found');
  return rows[0];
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
      await tx.query(`UPDATE tasks SET ${column} = $2, updated_at = now() WHERE id = $1`, [id, newValue]);
      await recordEvent(tx, id, user.id, {
        type: 'field_changed',
        field: column,
        oldValue: before[field],
        newValue,
      });
    }
    return getTask(tx, user, id);
  });
}

/** Holds the task's project, which every change does first, so changes run one at a time. */
async function lockTask(tx: Queryable, user: User, id: number): Promise<Task> {
  const { projectId } = await getTask(tx, user, id);
  await lockActiveProject(tx, user, projectId);
  // Read again: someone may have changed the task while we waited for the lock.
  return getTask(tx, user, id);
}
