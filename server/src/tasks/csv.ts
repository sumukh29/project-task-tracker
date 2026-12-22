import { STATUS_LABELS } from './lifecycle.js';
import type { Task } from './tasks.js';

const COLUMNS: [heading: string, value: (task: Task) => string][] = [
  ['Task', (task) => task.key],
  ['Title', (task) => task.title],
  ['Description', (task) => task.description],
  ['Project', (task) => task.projectName],
  ['Status', (task) => STATUS_LABELS[task.status]],
  ['Priority', (task) => task.priority],
  ['Assigned to', (task) => task.assignees.map((person) => person.name).join('; ')],
  ['Due date', (task) => task.dueDate ?? ''],
  ['Overdue', (task) => (task.overdue ? 'Yes' : 'No')],
  ['Last update', (task) => task.updatedAt.toISOString()],
];

export function toCsv(tasks: Task[]): string {
  const lines = [
    COLUMNS.map(([heading]) => heading),
    ...tasks.map((task) => COLUMNS.map(([, value]) => value(task))),
  ].map((cells) => cells.map(cell).join(','));
  // The first character tells Excel that the file is UTF-8, so accents survive.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

function cell(text: string): string {
  // A spreadsheet would run a title like "=HYPERLINK(...)" as a formula. A quote in front
  // makes it plain text.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
