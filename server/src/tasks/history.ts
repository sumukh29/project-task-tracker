import type { PoolClient } from 'pg';
import type { Queryable } from '../db.js';

/** What can be written to a task's timeline. */
export type TaskEvent =
  | { type: 'created' | 'deleted' }
  | { type: 'field_changed'; field: string; oldValue: string | null; newValue: string | null }
  | { type: 'assigned' | 'unassigned'; subjectUserId: number }
  | { type: 'blocker_added' | 'blocker_removed'; subjectTaskId: number }
  | { type: 'commented'; body: string };

/**
 * Adds one entry to a task's timeline. It takes a transaction's connection, not the pool,
 * so that a change and its history entry are always saved together.
 */
export async function recordEvent(
  tx: PoolClient,
  taskId: number,
  actorId: number,
  event: TaskEvent,
): Promise<void> {
  const { type, field, oldValue, newValue, subjectUserId, subjectTaskId, body } = {
    field: null,
    oldValue: null,
    newValue: null,
    subjectUserId: null,
    subjectTaskId: null,
    body: null,
    ...event,
  };
  await tx.query(
    `INSERT INTO task_events
       (task_id, actor_id, type, field, old_value, new_value, subject_user_id, subject_task_id, body)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [taskId, actorId, type, field, oldValue, newValue, subjectUserId, subjectTaskId, body],
  );
  // A task's last update is always the time of its newest timeline entry.
  await tx.query('UPDATE tasks SET updated_at = now() WHERE id = $1', [taskId]);
}

export interface TimelineEntry {
  id: string;
  type: string;
  actorName: string;
  field: string | null;
  oldValue: string | null;
  newValue: string | null;
  /** Who was assigned or unassigned. */
  subjectUser: string | null;
  /** The other task, for blocker entries, such as "WEB-3 Fix header". */
  subjectTask: string | null;
  body: string | null;
  createdAt: Date;
}

export async function listTimeline(db: Queryable, taskId: number): Promise<TimelineEntry[]> {
  const { rows } = await db.query<TimelineEntry>(
    `SELECT e.id, e.type, actor.name AS "actorName", e.field,
            e.old_value AS "oldValue", e.new_value AS "newValue", person.name AS "subjectUser",
            p.key || '-' || other.number || ' ' || other.title AS "subjectTask",
            e.body, e.created_at AS "createdAt"
       FROM task_events e
       JOIN users actor ON actor.id = e.actor_id
       LEFT JOIN users person ON person.id = e.subject_user_id
       LEFT JOIN tasks other ON other.id = e.subject_task_id
       LEFT JOIN projects p ON p.id = other.project_id
      WHERE e.task_id = $1
      ORDER BY e.id`,
    [taskId],
  );
  return rows;
}
