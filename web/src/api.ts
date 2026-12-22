export interface User {
  id: number;
  email: string;
  name: string;
  role: 'manager' | 'member';
}

export interface Project {
  id: number;
  key: string;
  name: string;
  description: string;
  ownerId: number;
  ownerName: string;
  archivedAt: string | null;
}

export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type Status = 'backlog' | 'in_progress' | 'in_review' | 'blocked' | 'done';

export interface Person {
  id: number;
  name: string;
}

export interface Task {
  id: number;
  projectId: number;
  projectName: string;
  key: string;
  title: string;
  description: string;
  priority: Priority;
  status: Status;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  assignees: Person[];
  overdue: boolean;
}

export interface TaskPage {
  tasks: Task[];
  /** How many tasks match, on all pages together. */
  total: number;
  page: number;
  pageSize: number;
}

export interface FilterOptions {
  projects: { id: number; name: string }[];
  people: Person[];
}

export type BulkChange =
  | { type: 'status'; status: Status }
  | { type: 'assign' | 'unassign'; userId: number }
  | { type: 'dueDate'; dueDate: string | null };

export interface BulkResult {
  taskId: number;
  ok: boolean;
  error: string | null;
}

export type Blocker = Pick<Task, 'id' | 'key' | 'title' | 'status'>;

export interface TimelineEntry {
  id: string;
  type:
    | 'created'
    | 'field_changed'
    | 'assigned'
    | 'unassigned'
    | 'blocker_added'
    | 'blocker_removed'
    | 'commented'
    | 'deleted';
  actorName: string;
  field: string | null;
  oldValue: string | null;
  newValue: string | null;
  subjectUser: string | null;
  subjectTask: string | null;
  body: string | null;
  createdAt: string;
}

/** Everything the task page shows. The server decides which moves are legal. */
export interface TaskDetails {
  task: Task;
  blockers: Blocker[];
  moves: Status[];
  timeline: TimelineEntry[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Sent on the window after every change, so that the alert count can stay up to date. */
export const CHANGED_EVENT = 'tracker:changed';

/** Sent on the window when the server no longer knows who we are, such as after a week. */
export const SIGNED_OUT_EVENT = 'tracker:signed-out';

/** Calls the server and returns its JSON, or throws an ApiError with the server's message. */
export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
    throw new ApiError(response.status, data?.error ?? 'The server did not respond properly. Try again.');
  }
  if (method !== 'GET') window.dispatchEvent(new Event(CHANGED_EVENT));
  return data as T;
}

/**
 * Keeps only the fields that differ from what the form first showed. Sending the others too
 * would undo a change that someone else saved while the form was open.
 */
export function changedFields<T extends object>(before: T, after: Partial<T>): Partial<T> {
  const entries = Object.entries(after).filter(([name, value]) => value !== before[name as keyof T]);
  return Object.fromEntries(entries) as Partial<T>;
}

export function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Could not reach the server. Try again.';
}

export interface Dashboard {
  totals: { open: number; overdue: number; dueThisWeek: number; completedThisWeek: number };
  byStatus: Record<Status, number>;
  byAssignee: { id: number | null; name: string; open: number; overdue: number }[];
  completions: { weekStart: string; count: number }[];
}
