import type { PoolClient } from 'pg';
import { inTransaction, violates, type Db } from '../db.js';
import { HttpError } from '../errors.js';
import type { User } from '../users/users.js';
import { recordEvent } from './history.js';
import { lockTask } from './tasks.js';

export async function assign(db: Db, user: User, taskId: number, assigneeId: number): Promise<void> {
  try {
    await inTransaction(db, async (tx) => {
      const task = await lockTask(tx, user, taskId);
      const { rowCount } = await tx.query(
        `INSERT INTO task_assignees (task_id, user_id, project_id) VALUES ($1, $2, $3)
         ON CONFLICT (task_id, user_id) DO NOTHING`,
        [taskId, assigneeId, task.projectId],
      );
      if (rowCount) await recordEvent(tx, taskId, user.id, { type: 'assigned', subjectUserId: assigneeId });
    });
  } catch (error) {
    if (violates(error, 'assignee_is_project_member')) {
      throw new HttpError(409, "Only members of the task's project can be assigned to it");
    }
    throw error;
  }
}

export function unassign(db: Db, user: User, taskId: number, assigneeId: number): Promise<void> {
  return inTransaction(db, async (tx) => {
    await lockTask(tx, user, taskId);
    await removeAssignee(tx, user, taskId, assigneeId);
  });
}

/** Used when someone leaves a project. Each of their tasks gets its own history entry. */
export async function unassignFromProject(
  tx: PoolClient,
  user: User,
  projectId: number,
  assigneeId: number,
): Promise<void> {
  const { rows } = await tx.query<{ task_id: number }>(
    'SELECT task_id FROM task_assignees WHERE project_id = $1 AND user_id = $2 ORDER BY task_id',
    [projectId, assigneeId],
  );
  for (const row of rows) await removeAssignee(tx, user, row.task_id, assigneeId);
}

async function removeAssignee(tx: PoolClient, user: User, taskId: number, assigneeId: number): Promise<void> {
  const { rowCount } = await tx.query('DELETE FROM task_assignees WHERE task_id = $1 AND user_id = $2', [
    taskId,
    assigneeId,
  ]);
  if (rowCount) await recordEvent(tx, taskId, user.id, { type: 'unassigned', subjectUserId: assigneeId });
}
