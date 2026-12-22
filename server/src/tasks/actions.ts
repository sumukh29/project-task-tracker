import { inTransaction, type Db } from '../db.js';
import type { User } from '../users/users.js';
import { listBlockers, stopBlockingOthers, unfinished } from './blockers.js';
import { recordEvent } from './history.js';
import { checkMove, type Status } from './lifecycle.js';
import { getTask, lockTask, type Task } from './tasks.js';

export function moveTask(db: Db, user: User, id: number, to: Status): Promise<Task> {
  return inTransaction(db, async (tx) => {
    const task = await lockTask(tx, user, id);
    checkMove(task, to, unfinished(await listBlockers(tx, id)));
    await tx.query(
      `UPDATE tasks SET status = $2, blocked_from = $3, completed_at = CASE WHEN $4 THEN now() END WHERE id = $1`,
      [id, to, to === 'blocked' ? task.status : null, to === 'done'],
    );
    await recordEvent(tx, id, user.id, {
      type: 'field_changed',
      field: 'status',
      oldValue: task.status,
      newValue: to,
    });
    return getTask(tx, user, id);
  });
}

export function addComment(db: Db, user: User, id: number, body: string): Promise<void> {
  return inTransaction(db, async (tx) => {
    await lockTask(tx, user, id);
    await recordEvent(tx, id, user.id, { type: 'commented', body });
  });
}

/** Hides the task everywhere but keeps the row, because its history must never be lost. */
export function deleteTask(db: Db, user: User, id: number): Promise<void> {
  return inTransaction(db, async (tx) => {
    await lockTask(tx, user, id);
    await stopBlockingOthers(tx, user, id);
    await recordEvent(tx, id, user.id, { type: 'deleted' });
    await tx.query('UPDATE tasks SET deleted_at = now() WHERE id = $1', [id]);
  });
}
