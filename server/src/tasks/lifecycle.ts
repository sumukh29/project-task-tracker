import { HttpError } from '../errors.js';

export type Status = 'backlog' | 'in_progress' | 'in_review' | 'blocked' | 'done';

export interface LifecycleTask {
  status: Status;
  /** Where a blocked task returns to. Null unless the task is blocked. */
  blockedFrom: Status | null;
}

export const STATUS_LABELS: Record<Status, string> = {
  backlog: 'Backlog',
  in_progress: 'In Progress',
  in_review: 'In Review',
  blocked: 'Blocked',
  done: 'Done',
};

const NEXT: Record<Exclude<Status, 'blocked'>, Status[]> = {
  backlog: ['in_progress'],
  in_progress: ['in_review', 'blocked'],
  in_review: ['done', 'blocked'],
  done: ['in_progress'], // reopening
};

function nextStatuses(task: LifecycleTask): Status[] {
  if (task.status === 'blocked') return task.blockedFrom ? [task.blockedFrom] : [];
  return NEXT[task.status];
}

/** The moves the interface may offer right now. */
export function legalMoves(task: LifecycleTask, unfinishedBlockers: string[]): Status[] {
  return nextStatuses(task).filter((status) => status !== 'done' || unfinishedBlockers.length === 0);
}

/** Refuses an illegal move with a message explaining why. Uses the same rules as legalMoves. */
export function checkMove(task: LifecycleTask, to: Status, unfinishedBlockers: string[]): void {
  if (to === task.status) throw new HttpError(409, `This task is already ${STATUS_LABELS[to]}`);

  const next = nextStatuses(task);
  if (!next.includes(to)) {
    const options = next.map((status) => STATUS_LABELS[status]).join(' or ');
    throw new HttpError(409, `A task that is ${STATUS_LABELS[task.status]} can only move to ${options}, not to ${STATUS_LABELS[to]}`);
  }
  if (to === 'done' && unfinishedBlockers.length > 0) {
    throw new HttpError(409, `This task cannot be Done until its blocking tasks are: ${unfinishedBlockers.join(', ')}`);
  }
}
