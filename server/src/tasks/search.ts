import type { Db } from '../db.js';
import { visibleProjects } from '../projects/access.js';
import type { User } from '../users/users.js';
import type { Status } from './lifecycle.js';
import { overdueCondition } from './overdue.js';
import { SELECT_TASK, toTask, type Priority, type Task, type TaskRow } from './tasks.js';

export const PAGE_SIZE = 20;

export interface TaskFilters {
  text?: string;
  projectId?: number;
  /** One status, or 'open' for everything that is not Done. */
  status?: Status | 'open';
  priority?: Priority;
  /** A person's id, or 'none' for tasks nobody is assigned to. */
  assignee?: number | 'none';
  overdue?: boolean;
}

// The only text from these that reaches the SQL is written here, never taken from the request.
const SORT_COLUMNS = { due: 't.due_date', priority: 't.priority', updated: 't.updated_at' } as const;
export type SortBy = keyof typeof SORT_COLUMNS;

export interface TaskOrder {
  sort: SortBy;
  direction: 'asc' | 'desc';
}

/**
 * Turns the filters into a WHERE clause and its values. Everything that lists tasks across
 * projects uses this, so visibility, archived projects and deleted tasks are handled once.
 */
export function whereTasks(user: User, filters: TaskFilters): { where: string; params: unknown[] } {
  const params: unknown[] = [];
  const value = (input: unknown) => `$${params.push(input)}`;
  const conditions = [visibleProjects(user, params), 'p.archived_at IS NULL', 't.deleted_at IS NULL'];

  if (filters.text) {
    // % and _ mean "anything" to ILIKE, so escape them to search for the characters themselves.
    const pattern = value(`%${filters.text.replace(/[\\%_]/g, '\\$&')}%`);
    // A key must match in full, or WEB-1 would also find WEB-10 to WEB-19.
    const key = value(filters.text.toUpperCase());
    conditions.push(
      `(t.title ILIKE ${pattern} OR t.description ILIKE ${pattern} OR p.key || '-' || t.number = ${key})`,
    );
  }
  if (filters.projectId) conditions.push(`t.project_id = ${value(filters.projectId)}`);
  if (filters.status === 'open') conditions.push("t.status <> 'done'");
  else if (filters.status) conditions.push(`t.status = ${value(filters.status)}`);
  if (filters.priority) conditions.push(`t.priority = ${value(filters.priority)}`);
  if (filters.assignee === 'none') {
    conditions.push('NOT EXISTS (SELECT 1 FROM task_assignees a WHERE a.task_id = t.id)');
  } else if (filters.assignee) {
    conditions.push(
      `EXISTS (SELECT 1 FROM task_assignees a WHERE a.task_id = t.id AND a.user_id = ${value(filters.assignee)})`,
    );
  }
  if (filters.overdue) conditions.push(overdueCondition(params));

  return { where: conditions.join(' AND '), params };
}

export async function searchTasks(
  db: Db,
  user: User,
  filters: TaskFilters,
  order: TaskOrder,
  page: number,
): Promise<{ tasks: Task[]; total: number }> {
  const { where, params } = whereTasks(user, filters);
  const count = await db.query<{ total: number }>(
    `SELECT count(*)::int AS total FROM tasks t JOIN projects p ON p.id = t.project_id WHERE ${where}`,
    params,
  );
  const { rows } = await db.query<TaskRow>(
    `${SELECT_TASK} WHERE ${where} ${orderBy(order)} LIMIT ${PAGE_SIZE} OFFSET $${params.length + 1}`,
    [...params, (page - 1) * PAGE_SIZE],
  );
  return { tasks: rows.map(toTask), total: count.rows[0]!.total };
}

/** Every match, without pages, for the CSV export. */
export async function searchAllTasks(db: Db, user: User, filters: TaskFilters, order: TaskOrder): Promise<Task[]> {
  const { where, params } = whereTasks(user, filters);
  const { rows } = await db.query<TaskRow>(`${SELECT_TASK} WHERE ${where} ${orderBy(order)}`, params);
  return rows.map(toTask);
}

function orderBy({ sort, direction }: TaskOrder): string {
  // Tasks without a due date always go last. The id settles ties, so that no task
  // appears on two pages or on none.
  return `ORDER BY ${SORT_COLUMNS[sort]} ${direction === 'desc' ? 'DESC' : 'ASC'} NULLS LAST, t.id`;
}

/** The people someone can filter by: everyone in the projects they can see. */
export async function listColleagues(db: Db, user: User): Promise<{ id: number; name: string }[]> {
  const params: unknown[] = [];
  const { rows } = await db.query<{ id: number; name: string }>(
    `SELECT DISTINCT u.id, u.name
       FROM users u
       JOIN project_members pm ON pm.user_id = u.id
       JOIN projects p ON p.id = pm.project_id
      WHERE p.archived_at IS NULL AND ${visibleProjects(user, params)}
      ORDER BY u.name, u.id`,
    params,
  );
  return rows;
}
