import type { Priority, Status } from '../api';
import { PRIORITY_LABELS, STATUS_LABELS } from '../labels';

export function StatusLabel({ status }: { status: Status }) {
  return <span className={`status status-${status}`}>{STATUS_LABELS[status]}</span>;
}

const PRIORITIES = Object.keys(PRIORITY_LABELS) as Priority[]; // lowest first

/** Four bars, of which one is filled for Low and all four for Urgent. */
export function PriorityLabel({ priority }: { priority: Priority }) {
  const level = PRIORITIES.indexOf(priority);
  return (
    <span className={`priority priority-${priority}`}>
      <svg viewBox="0 0 16 13" aria-hidden="true">
        {PRIORITIES.map((name, index) => (
          <rect
            key={name}
            className={index <= level ? 'on' : undefined}
            x={index * 4}
            y={9 - index * 3}
            width="3"
            height={4 + index * 3}
            rx="1"
          />
        ))}
      </svg>
      {PRIORITY_LABELS[priority]}
    </span>
  );
}
