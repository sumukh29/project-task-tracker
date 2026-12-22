import type { Priority, Status, TimelineEntry } from '../api';
import { dayLabel, PRIORITY_LABELS, STATUS_LABELS, timeLabel } from '../labels';

const FIELD_LABELS: Record<string, string> = {
  title: 'title',
  description: 'description',
  priority: 'priority',
  due_date: 'due date',
  status: 'status',
};

function valueLabel(field: string | null, value: string | null): string {
  if (!value) return 'nothing';
  if (field === 'status') return STATUS_LABELS[value as Status];
  if (field === 'priority') return PRIORITY_LABELS[value as Priority];
  if (field === 'due_date') return dayLabel(value);
  return `“${value}”`;
}

function describe(entry: TimelineEntry): string {
  switch (entry.type) {
    case 'created':
      return 'created this task';
    case 'field_changed': {
      const from = valueLabel(entry.field, entry.oldValue);
      const to = valueLabel(entry.field, entry.newValue);
      return `changed the ${FIELD_LABELS[entry.field ?? ''] ?? entry.field} from ${from} to ${to}`;
    }
    case 'assigned':
      return `assigned ${entry.subjectUser}`;
    case 'unassigned':
      return `unassigned ${entry.subjectUser}`;
    case 'blocker_added':
      return `added ${entry.subjectTask} as a blocking task`;
    case 'blocker_removed':
      return `removed ${entry.subjectTask} as a blocking task`;
    case 'commented':
      return 'commented';
    case 'deleted':
      return 'deleted this task';
  }
}

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="timeline">
      {entries.map((entry) => (
        <li key={entry.id}>
          <p className="prose"><strong>{entry.actorName}</strong> {describe(entry)}</p>
          {entry.body && <blockquote className="prose">{entry.body}</blockquote>}
          <time className="muted small" dateTime={entry.createdAt}>{timeLabel(entry.createdAt)}</time>
        </li>
      ))}
    </ol>
  );
}
