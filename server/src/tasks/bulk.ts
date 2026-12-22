import type { Db } from '../db.js';
import { HttpError } from '../errors.js';
import type { User } from '../users/users.js';
import { moveTask } from './actions.js';
import { assign, unassign } from './assignees.js';
import type { Status } from './lifecycle.js';
import { updateTask } from './tasks.js';

export type BulkChange =
  | { type: 'status'; status: Status }
  | { type: 'assign' | 'unassign'; userId: number }
  | { type: 'dueDate'; dueDate: string | null };

export interface BulkResult {
  taskId: number;
  ok: boolean;
  /** Why the change was refused. Null when it succeeded. */
  error: string | null;
}

/**
 * Applies one change to many tasks, one at a time and each in its own transaction, so that a
 * refused task does not undo the others. It calls the same functions as the single-task
 * routes, so exactly the same rules, messages and history apply.
 */
export async function changeTasks(
  db: Db,
  user: User,
  taskIds: number[],
  change: BulkChange,
): Promise<BulkResult[]> {
  const results: BulkResult[] = [];
  for (const taskId of taskIds) {
    try {
      await applyChange(db, user, taskId, change);
      results.push({ taskId, ok: true, error: null });
    } catch (error) {
      // Even after an unexpected failure the person must learn what happened to the other tasks.
      if (!(error instanceof HttpError)) console.error(error);
      results.push({ taskId, ok: false, error: error instanceof HttpError ? error.message : 'Something went wrong' });
    }
  }
  return results;
}

function applyChange(db: Db, user: User, taskId: number, change: BulkChange): Promise<unknown> {
  switch (change.type) {
    case 'status':
      return moveTask(db, user, taskId, change.status);
    case 'assign':
      return assign(db, user, taskId, change.userId);
    case 'unassign':
      return unassign(db, user, taskId, change.userId);
    case 'dueDate':
      return updateTask(db, user, taskId, { dueDate: change.dueDate });
  }
}
