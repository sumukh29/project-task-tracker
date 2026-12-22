import type { Queryable } from '../db.js';
import { HttpError } from '../errors.js';
import type { User } from '../users/users.js';

/**
 * The one place that says which projects someone can see: managers see all of them,
 * members only the ones they belong to. Returns a condition on the projects table,
 * aliased p, and adds any value it needs to params.
 */
export function visibleProjects(user: User, params: unknown[]): string {
  if (user.role === 'manager') return 'TRUE';
  params.push(user.id);
  return `EXISTS (SELECT 1 FROM project_members m WHERE m.project_id = p.id AND m.user_id = $${params.length})`;
}

/**
 * Checks that the user can see the project and that it is not archived, then holds it
 * so that nobody can archive it until the transaction ends.
 *
 * A project the user cannot see gives the same "not found" as one that does not exist.
 */
export async function lockActiveProject(tx: Queryable, user: User, projectId: number): Promise<void> {
  const params: unknown[] = [projectId];
  const { rows } = await tx.query<{ archived: boolean }>(
    `SELECT p.archived_at IS NOT NULL AS archived FROM projects p
      WHERE p.id = $1 AND ${visibleProjects(user, params)}
        FOR UPDATE`,
    params,
  );
  if (!rows[0]) throw new HttpError(404, 'Project not found');
  if (rows[0].archived) throw new HttpError(409, 'This project is archived. Restore it to make changes.');
}
