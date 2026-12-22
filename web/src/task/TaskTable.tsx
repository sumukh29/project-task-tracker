import { Link } from 'react-router';
import type { Task } from '../api';
import { PRIORITY_LABELS, STATUS_LABELS } from '../labels';
import { DueDate } from './DueDate';

interface Props {
  tasks: Task[];
  showProject?: boolean;
  /** Adds a checkbox to each row. Leave out for a table where tasks cannot be selected. */
  selection?: { selected: Set<number>; onChange(selected: Set<number>): void };
}

/** The table of tasks used by a project's page and the task lists. */
export function TaskTable({ tasks, showProject, selection }: Props) {
  const allSelected = tasks.every((task) => selection?.selected.has(task.id));

  function toggle(id: number) {
    const next = new Set(selection?.selected);
    if (!next.delete(id)) next.add(id);
    selection?.onChange(next);
  }

  function toggleAll() {
    selection?.onChange(new Set(allSelected ? [] : tasks.map((task) => task.id)));
  }

  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {selection && (
              <th>
                <input type="checkbox" aria-label="Select all on this page" checked={allSelected} onChange={toggleAll} />
              </th>
            )}
            <th>Task</th>
            <th>Title</th>
            {showProject && <th>Project</th>}
            <th>Status</th>
            <th>Priority</th>
            <th>Assigned to</th>
            <th>Due</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.id}>
              {selection && (
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Select ${task.key}`}
                    checked={selection.selected.has(task.id)}
                    onChange={() => toggle(task.id)}
                  />
                </td>
              )}
              <td className="nowrap">{task.key}</td>
              <td><Link to={`/tasks/${task.id}`}>{task.title}</Link></td>
              {showProject && <td>{task.projectName}</td>}
              <td className="nowrap">{STATUS_LABELS[task.status]}</td>
              <td>{PRIORITY_LABELS[task.priority]}</td>
              <td>{task.assignees.map((person) => person.name).join(', ') || <span className="muted">Nobody</span>}</td>
              <td className="nowrap"><DueDate task={task} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
