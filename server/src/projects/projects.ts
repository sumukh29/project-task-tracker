import { inTransaction, violates, type Db, type Queryable } from '../db.js';
import { HttpError } from '../errors.js';
import { unassignFromProject } from '../tasks/assignees.js';
import type { User } from '../users/users.js';
import { lockActiveProject, visibleProjects } from './access.js';

export interface Project {
  id: number;
  key: string;
  name: string;
  description: string;
  ownerId: number;
  ownerName: string;
  archivedAt: Date | null;
}

export interface ProjectInput {
  key: string;
  name: string;
  description: string;
  ownerId: number;
}

const SELECT_PROJECT = `
  SELECT p.id, p.key, p.name, p.description, p.owner_id AS "ownerId",
         owner.name AS "ownerName", p.archived_at AS "archivedAt"
    FROM projects p JOIN users owner ON owner.id = p.owner_id`;

export async function listProjects(db: Db, user: User, archived: boolean): Promise<Project[]> {
  const params: unknown[] = [archived];
  const { rows } = await db.query<Project>(
    `${SELECT_PROJECT}
      WHERE (p.archived_at IS NOT NULL) = $1 AND ${visibleProjects(user, params)}
      ORDER BY p.name, p.id`,
    params,
  );
  return rows;
}

export async function getProject(db: Queryable, user: User, id: number): Promise<Project> {
  const params: unknown[] = [id];
  const { rows } = await db.query<Project>(
    `${SELECT_PROJECT} WHERE p.id = $1 AND ${visibleProjects(user, params)}`,
    params,
  );
  if (!rows[0]) throw new HttpError(404, 'Project not found');
  return rows[0];
}

export async function createProject(db: Db, user: User, input: ProjectInput): Promise<Project> {
  try {
    return await inTransaction(db, async (tx) => {
      const { rows } = await tx.query<{ id: number }>(
        'INSERT INTO projects (key, name, description, owner_id) VALUES ($1, $2, $3, $4) RETURNING id',
        [input.key, input.name, input.description, input.ownerId],
      );
      const id = rows[0]!.id;
      await insertMember(tx, id, input.ownerId); // an owner is always a member
      return getProject(tx, user, id);
    });
  } catch (error) {
    throw explain(error);
  }
}

export async function updateProject(
  db: Db,
  user: User,
  id: number,
  changes: Partial<ProjectInput>,
): Promise<Project> {
  try {
    return await inTransaction(db, async (tx) => {
      await lockActiveProject(tx, user, id);
      const merged = { ...(await getProject(tx, user, id)), ...changes };
      await tx.query(
        `UPDATE projects SET key = $2, name = $3, description = $4, owner_id = $5, updated_at = now()
          WHERE id = $1`,
        [id, merged.key, merged.name, merged.description, merged.ownerId],
      );
      await insertMember(tx, id, merged.ownerId);
      return getProject(tx, user, id);
    });
  } catch (error) {
    throw explain(error);
  }
}

/** Archiving only sets a date. The project's tasks and members are left as they are. */
export async function setArchived(db: Db, user: User, id: number, archived: boolean): Promise<Project> {
  await db.query(
    `UPDATE projects SET archived_at = CASE WHEN $2 THEN now() END, updated_at = now()
      WHERE id = $1 AND (archived_at IS NOT NULL) <> $2`,
    [id, archived],
  );
  return getProject(db, user, id);
}

export async function listMembers(db: Db, projectId: number): Promise<User[]> {
  const { rows } = await db.query<User>(
    `SELECT u.id, u.email, u.name, u.role
       FROM project_members m JOIN users u ON u.id = m.user_id
      WHERE m.project_id = $1 ORDER BY u.name, u.id`,
    [projectId],
  );
  return rows;
}

export async function addMember(db: Db, user: User, projectId: number, memberId: number): Promise<void> {
  try {
    await inTransaction(db, async (tx) => {
      await lockActiveProject(tx, user, projectId);
      await insertMember(tx, projectId, memberId);
    });
  } catch (error) {
    throw explain(error);
  }
}

export async function removeMember(db: Db, user: User, projectId: number, memberId: number): Promise<void> {
  await inTransaction(db, async (tx) => {
    await lockActiveProject(tx, user, projectId);
    const project = await getProject(tx, user, projectId);
    if (project.ownerId === memberId) {
      throw new HttpError(409, 'The owner cannot be removed. Choose another owner first.');
    }
    await unassignFromProject(tx, user, projectId, memberId);
    await tx.query('DELETE FROM project_members WHERE project_id = $1 AND user_id = $2', [projectId, memberId]);
  });
}

async function insertMember(tx: Queryable, projectId: number, userId: number): Promise<void> {
  await tx.query(
    'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [projectId, userId],
  );
}

/** Turns the database's refusals into messages a person can act on. */
function explain(error: unknown): unknown {
  if (violates(error, 'projects_key_unique')) return new HttpError(409, 'Another project already uses this key');
  if (violates(error, 'projects_owner_id_fkey') || violates(error, 'project_members_user_id_fkey')) {
    return new HttpError(400, 'That person does not exist');
  }
  return error;
}
