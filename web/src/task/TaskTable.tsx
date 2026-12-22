import { Link } from 'react-router';
import type { Task } from '../api';
import { PRIORITY_LABELS, STATUS_LABELS } from '../labels';
import { DueDate } from './DueDate';

/** The table of tasks used by a project's page and the task lists. */
export function TaskTable({ tasks, showProject }: { tasks: Task[]; showProject?: boolean }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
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
