import type { Task } from '../api';

export function DueDate({ task }: { task: Task }) {
  if (!task.dueDate) return <span className="muted">No due date</span>;
  return <>{task.dueDate}{task.overdue && <strong className="overdue"> Overdue</strong>}</>;
}
