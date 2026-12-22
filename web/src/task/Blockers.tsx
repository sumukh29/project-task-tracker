import { Link } from 'react-router';
import { api, type Blocker, type Task } from '../api';
import { Form } from '../Form';
import { StatusLabel } from '../ui/TaskLabels';
import { useAction } from '../useAction';
import { useLoad } from '../useLoad';

interface Props {
  task: Task;
  blockers: Blocker[];
  readOnly: boolean;
  onChange(): Promise<void>;
}

export function Blockers({ task, blockers, readOnly, onChange }: Props) {
  const { data } = useLoad<{ tasks: Task[] }>(`/projects/${task.projectId}/tasks`);
  const { run, busy, error } = useAction();
  const path = `/tasks/${task.id}/blockers`;

  const taken = new Set([task.id, ...blockers.map((blocker) => blocker.id)]);
  const choices = data?.tasks.filter((other) => !taken.has(other.id)) ?? [];

  async function remove(blocker: Blocker) {
    await api('DELETE', `${path}/${blocker.id}`);
    await onChange();
  }

  return (
    <section className="panel">
      <h2>Blocking tasks</h2>
      {blockers.length === 0
        ? <p className="muted">Nothing is blocking this task.</p>
        : <p className="muted">These must be Done before this task can be.</p>}
      {blockers.length > 0 && (
        <ul className="members">
          {blockers.map((blocker) => (
            <li key={blocker.id}>
              <span>
                <Link to={`/tasks/${blocker.id}`}>{blocker.key} {blocker.title}</Link>{' '}
                <StatusLabel status={blocker.status} />
              </span>
              {!readOnly && (
                <button className="plain compact" disabled={busy} onClick={() => run(() => remove(blocker))}>
                  Remove <span className="visually-hidden">{blocker.key}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {!readOnly && choices.length > 0 && (
        <details>
          <summary>Add a blocking task</summary>
          <Form
            button="Add blocking task"
            onSubmit={async ({ blockerId }) => {
              await api('PUT', `${path}/${blockerId}`);
              await onChange();
            }}
          >
            <label>
              Task
              <select name="blockerId">
                {choices.map((other) => <option key={other.id} value={other.id}>{other.key} {other.title}</option>)}
              </select>
            </label>
          </Form>
        </details>
      )}
    </section>
  );
}
