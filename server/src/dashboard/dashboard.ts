import type { Db } from '../db.js';
import type { Status } from '../tasks/lifecycle.js';
import { overdueCondition, TIME_ZONE, today } from '../tasks/overdue.js';
import { listColleagues, whereTasks } from '../tasks/search.js';
import type { User } from '../users/users.js';

const WEEKS = 8;

export interface Dashboard {
  totals: { open: number; overdue: number; dueThisWeek: number; completedThisWeek: number };
  byStatus: Record<Status, number>;
  /** Unfinished tasks per person, busiest first. An id of null counts tasks nobody is assigned to. */
  byAssignee: { id: number | null; name: string; open: number; overdue: number }[];
  /** One entry for each of the last eight weeks, oldest first, including this week. */
  completions: { weekStart: string; count: number }[];
}

/** Covers the same tasks as the All tasks list: active projects the user can see, not deleted. */
export async function getDashboard(db: Db, user: User): Promise<Dashboard> {
  const [counts, byAssignee, completions] = await Promise.all([
    countTasks(db, user),
    countByAssignee(db, user),
    countCompletions(db, user),
  ]);
  const completedThisWeek = completions[completions.length - 1]!.count;
  return { totals: { ...counts.totals, completedThisWeek }, byStatus: counts.byStatus, byAssignee, completions };
}

async function countTasks(db: Db, user: User) {
  const { where, params } = whereTasks(user, {});
  const overdue = overdueCondition(params);
  const day = `$${params.push(today())}::date`;
  const { rows } = await db.query<{ status: Status; count: number; overdue: number; dueThisWeek: number }>(
    // Weeks run from Monday to Sunday. "Due this week" starts today, so that it never
    // counts a task that is already overdue.
    `SELECT t.status, count(*)::int AS count,
            (count(*) FILTER (WHERE ${overdue}))::int AS overdue,
            (count(*) FILTER (WHERE t.due_date >= ${day}
                                AND t.due_date < date_trunc('week', ${day})::date + 7))::int AS "dueThisWeek"
       FROM tasks t JOIN projects p ON p.id = t.project_id
      WHERE ${where} GROUP BY t.status`,
    params,
  );

  const byStatus: Record<Status, number> = { backlog: 0, in_progress: 0, in_review: 0, blocked: 0, done: 0 };
  const totals = { open: 0, overdue: 0, dueThisWeek: 0 };
  for (const row of rows) {
    byStatus[row.status] = row.count;
    if (row.status === 'done') continue;
    totals.open += row.count;
    totals.overdue += row.overdue;
    totals.dueThisWeek += row.dueThisWeek;
  }
  return { byStatus, totals };
}

async function countByAssignee(db: Db, user: User): Promise<Dashboard['byAssignee']> {
  const { where, params } = whereTasks(user, {});
  const { rows } = await db.query<{ id: number | null; open: number; overdue: number }>(
    `SELECT a.user_id AS id, count(*)::int AS open,
            (count(*) FILTER (WHERE ${overdueCondition(params)}))::int AS overdue
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN task_assignees a ON a.task_id = t.id
      WHERE ${where} AND t.status <> 'done'
      GROUP BY a.user_id`,
    params,
  );
  const counts = new Map(rows.map((row) => [row.id, row]));
  // Start from the people, not the tasks, so that someone with nothing to do still appears.
  const people = [...(await listColleagues(db, user)), { id: null, name: 'Nobody' }];
  return people
    .map(({ id, name }) => ({ id, name, open: counts.get(id)?.open ?? 0, overdue: counts.get(id)?.overdue ?? 0 }))
    .filter((person) => person.id !== null || person.open > 0)
    .sort((a, b) => b.open - a.open);
}

async function countCompletions(db: Db, user: User): Promise<Dashboard['completions']> {
  const { where, params } = whereTasks(user, {});
  const day = `$${params.push(today())}::date`;
  const zone = `$${params.push(TIME_ZONE)}`;
  const { rows } = await db.query<{ weekStart: string; count: number }>(
    // generate_series lists every week, so a week without completions shows as zero.
    `WITH weeks AS (
       SELECT date_trunc('week', ${day})::date - 7 * n AS start FROM generate_series(0, ${WEEKS - 1}) AS n
     ), finished AS (
       SELECT date_trunc('week', t.completed_at AT TIME ZONE ${zone})::date AS start
         FROM tasks t JOIN projects p ON p.id = t.project_id
        WHERE ${where} AND t.status = 'done'
     )
     SELECT weeks.start AS "weekStart", count(finished.start)::int AS count
       FROM weeks LEFT JOIN finished USING (start)
      GROUP BY weeks.start ORDER BY weeks.start`,
    params,
  );
  return rows;
}
