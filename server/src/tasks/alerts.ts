import { inTransaction, violates, type Db } from '../db.js';
import { HttpError } from '../errors.js';
import type { User } from '../users/users.js';
import { whereTasks } from './search.js';
import { lockTask, SELECT_TASK, toTask, type Task, type TaskRow } from './tasks.js';

/** Every overdue task the user can see, except those whose alert they dismissed. */
function whereAlerts(user: User): { where: string; params: unknown[] } {
  const { where, params } = whereTasks(user, { overdue: true });
  params.push(user.id);
  const dismissed = `SELECT 1 FROM alert_dismissals d WHERE d.task_id = t.id AND d.user_id = $${params.length}`;
  return { where: `${where} AND NOT EXISTS (${dismissed})`, params };
}

export async function listAlerts(db: Db, user: User): Promise<Task[]> {
  const { where, params } = whereAlerts(user);
  const { rows } = await db.query<TaskRow>(`${SELECT_TASK} WHERE ${where} ORDER BY t.due_date, t.id`, params);
  return rows.map(toTask);
}

export async function countAlerts(db: Db, user: User): Promise<number> {
  const { where, params } = whereAlerts(user);
  const { rows } = await db.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM tasks t JOIN projects p ON p.id = t.project_id WHERE ${where}`,
    params,
  );
  return rows[0]!.count;
}

/**
 * Hides one alert for this person only. Changing the task's due date deletes the dismissal
 * (see updateTask), which is what brings the alert back.
 */
export async function dismissAlert(db: Db, user: User, taskId: number): Promise<void> {
  try {
    await inTransaction(db, async (tx) => {
      const task = await lockTask(tx, user, taskId);
      if (!task.overdue) throw new HttpError(409, 'This task is not overdue');
      await tx.query(
        `INSERT INTO alert_dismissals (task_id, user_id) VALUES ($1, $2)
         ON CONFLICT (task_id, user_id) DO NOTHING`,
        [taskId, user.id],
      );
    });
  } catch (error) {
    if (violates(error, 'dismissed_by_assignee')) {
      throw new HttpError(403, 'Only people assigned to a task can dismiss its alert');
    }
    throw error;
  }
}
