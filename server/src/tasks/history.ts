import type { PoolClient } from 'pg';

/** What can be written to a task's timeline. More kinds arrive with later features. */
export type TaskEvent =
  | { type: 'created' }
  | { type: 'field_changed'; field: string; oldValue: string | null; newValue: string | null };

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
  const change = event.type === 'field_changed' ? event : undefined;
  await tx.query(
    `INSERT INTO task_events (task_id, actor_id, type, field, old_value, new_value)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [taskId, actorId, event.type, change?.field, change?.oldValue, change?.newValue],
  );
}
