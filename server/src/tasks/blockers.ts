import type { PoolClient } from 'pg';
import { inTransaction, violates, type Db, type Queryable } from '../db.js';
import { HttpError } from '../errors.js';
import type { User } from '../users/users.js';
import { recordEvent } from './history.js';
import type { Status } from './lifecycle.js';
import { getTask, lockTask } from './tasks.js';

export interface Blocker {
  id: number;
  key: string;
  title: string;
  status: Status;
}

export async function listBlockers(db: Queryable, taskId: number): Promise<Blocker[]> {
  const { rows } = await db.query<Blocker>(
    `SELECT b.id, p.key || '-' || b.number AS key, b.title, b.status
       FROM task_dependencies d
       JOIN tasks b ON b.id = d.blocked_by_task_id
       JOIN projects p ON p.id = b.project_id
      WHERE d.task_id = $1 ORDER BY b.number`,
    [taskId],
  );
  return rows;
}

export function unfinished(blockers: Blocker[]): string[] {
  return blockers.filter((blocker) => blocker.status !== 'done').map((blocker) => blocker.key);
}

export async function addBlocker(db: Db, user: User, taskId: number, blockerId: number): Promise<void> {
  if (taskId === blockerId) throw new HttpError(400, 'A task cannot block itself');
  try {
    await inTransaction(db, async (tx) => {
      const task = await lockTask(tx, user, taskId);
      const blocker = await getTask(tx, user, blockerId);
      if (blocker.projectId !== task.projectId) {
        throw new HttpError(400, 'A blocking task must be in the same project');
      }
      if (task.status === 'done' && blocker.status !== 'done') {
        throw new HttpError(409, 'This task is already Done. Reopen it before adding an unfinished blocking task.');
      }
      const { rowCount } = await tx.query(
        `INSERT INTO task_dependencies (task_id, blocked_by_task_id, project_id) VALUES ($1, $2, $3)
         ON CONFLICT (task_id, blocked_by_task_id) DO NOTHING`,
        [taskId, blockerId, task.projectId],
      );
      if (rowCount) await recordEvent(tx, taskId, user.id, { type: 'blocker_added', subjectTaskId: blockerId });
    });
  } catch (error) {
    if (violates(error, 'task_dependencies_one_direction')) {
      throw new HttpError(409, 'That task is already blocked by this one, so neither could ever finish');
    }
    throw error;
  }
}

export function removeBlocker(db: Db, user: User, taskId: number, blockerId: number): Promise<void> {
  return inTransaction(db, async (tx) => {
    await lockTask(tx, user, taskId);
    await unlink(tx, user, taskId, blockerId);
  });
}

/** Used when a task is deleted, so that it does not hold up other tasks forever. */
export async function stopBlockingOthers(tx: PoolClient, user: User, blockerId: number): Promise<void> {
  const { rows } = await tx.query<{ task_id: number }>(
    'SELECT task_id FROM task_dependencies WHERE blocked_by_task_id = $1 ORDER BY task_id',
    [blockerId],
  );
  for (const row of rows) await unlink(tx, user, row.task_id, blockerId);
}

async function unlink(tx: PoolClient, user: User, taskId: number, blockerId: number): Promise<void> {
  const { rowCount } = await tx.query(
    'DELETE FROM task_dependencies WHERE task_id = $1 AND blocked_by_task_id = $2',
    [taskId, blockerId],
  );
  if (rowCount) await recordEvent(tx, taskId, user.id, { type: 'blocker_removed', subjectTaskId: blockerId });
}
