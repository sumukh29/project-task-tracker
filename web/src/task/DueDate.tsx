import type { Task } from '../api';
import { dayLabel } from '../labels';

export function DueDate({ task }: { task: Task }) {
  if (!task.dueDate) return <span className="muted">No due date</span>;
  return <>{dayLabel(task.dueDate)}{task.overdue && <strong className="overdue"> Overdue</strong>}</>;
}
