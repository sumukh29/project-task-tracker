import { api, type Person, type Task } from '../api';
import { Form } from '../Form';
import { Person as PersonName } from '../ui/Person';
import { useAction } from '../useAction';

interface Props {
  task: Task;
  /** The project's members, who are the only people that can be assigned. */
  members: Person[];
  readOnly: boolean;
  onChange(): Promise<void>;
}

export function Assignees({ task, members, readOnly, onChange }: Props) {
  const { run, busy, error } = useAction();
  const path = `/tasks/${task.id}/assignees`;
  const assigned = new Set(task.assignees.map((person) => person.id));
  const others = members.filter((member) => !assigned.has(member.id));

  async function remove(person: Person) {
    await api('DELETE', `${path}/${person.id}`);
    await onChange();
  }

  return (
    <section className="panel">
      <h2>Assigned to</h2>
      {task.assignees.length === 0 && <p className="muted">Nobody is assigned to this task.</p>}
      {task.assignees.length > 0 && (
        <ul className="members">
          {task.assignees.map((person) => (
            <li key={person.id}>
              <PersonName name={person.name} />
              {!readOnly && (
                <button className="plain compact" disabled={busy} onClick={() => run(() => remove(person))}>
                  Unassign <span className="visually-hidden">{person.name}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {!readOnly && others.length > 0 && (
        <details>
          <summary>Assign someone</summary>
          <Form
            button="Assign"
            onSubmit={async ({ userId }) => {
              await api('PUT', `${path}/${userId}`);
              await onChange();
            }}
          >
            <label>
              Person
              <select name="userId">
                {others.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
          </Form>
        </details>
      )}
    </section>
  );
}
