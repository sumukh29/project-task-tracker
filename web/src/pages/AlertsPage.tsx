import { Link } from 'react-router';
import { api, type Task } from '../api';
import { useAuth } from '../auth';
import { useAction } from '../useAction';
import { useLoad } from '../useLoad';

export function AlertsPage() {
  const { user } = useAuth();
  const { data, error: loadError, reload } = useLoad<{ alerts: Task[] }>('/alerts');
  const { run, busy, error } = useAction();

  async function dismiss(task: Task) {
    await api('POST', `/tasks/${task.id}/dismiss-alert`);
    await reload();
  }

  if (loadError) return <p className="error">{loadError}</p>;
  if (!data) return <p>Loading…</p>;
  return (
    <>
      <h1>Overdue alerts</h1>
      <p>
        You can dismiss an alert for a task assigned to you. It comes back if the due date changes.
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      {data.alerts.length === 0 && <p>Nothing here is overdue.</p>}
      {data.alerts.length > 0 && (
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Task</th><th>Title</th><th>Project</th><th>Assigned to</th><th>Was due</th><th></th></tr>
            </thead>
            <tbody>
              {data.alerts.map((task) => (
                <tr key={task.id}>
                  <td className="nowrap">{task.key}</td>
                  <td><Link to={`/tasks/${task.id}`}>{task.title}</Link></td>
                  <td>{task.projectName}</td>
                  <td>{task.assignees.map((person) => person.name).join(', ') || <span className="muted">Nobody</span>}</td>
                  <td className="nowrap">{task.dueDate}</td>
                  <td>
                    {task.assignees.some((person) => person.id === user?.id) && (
                      <button className="plain" disabled={busy} onClick={() => run(() => dismiss(task))}>
                        Dismiss <span className="visually-hidden">{task.key}</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
