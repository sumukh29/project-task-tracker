import type { Status } from './lifecycle.js';

// "Overdue" has to mean the same for everyone, so the whole company shares one time zone.
export const TIME_ZONE = process.env.COMPANY_TIME_ZONE ?? 'Asia/Kolkata';

/** Today's date for the company, as YYYY-MM-DD. */
export function today(): string {
  // Canadian English writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());
}

/** A task is overdue from the day after its due date until it is Done. */
export function isOverdue(task: { dueDate: string | null; status: Status }): boolean {
  return task.dueDate !== null && task.dueDate < today() && task.status !== 'done';
}

/** The same rule as isOverdue, for a query on the tasks table, aliased t. */
export function overdueCondition(params: unknown[]): string {
  params.push(today());
  return `(t.due_date < $${params.length} AND t.status <> 'done')`;
}
