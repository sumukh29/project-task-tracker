import { api, changedFields, type Project, type User } from './api';
import { Form } from './Form';
import { ProjectFields } from './ProjectFields';
import { Person } from './ui/Person';
import { useAction } from './useAction';
import { useLoad } from './useLoad';

interface Props {
  project: Project;
  members: User[];
  onChange(): Promise<void>;
}

/** The part of a project's page that only managers see. */
export function ManageProject({ project, members, onChange }: Props) {
  const { data, error: loadError } = useLoad<{ users: User[] }>('/users');
  const { run, busy, error } = useAction();
  const path = `/projects/${project.id}`;

  function change(method: string, target: string) {
    return run(async () => {
      await api(method, target);
      await onChange();
    });
  }

  if (loadError) return <p className="error">{loadError}</p>;
  if (!data) return null;
  const errorLine = error && <p className="error" role="alert">{error}</p>;

  if (project.archivedAt) {
    return (
      <section className="panel">
        <h2>Manage project</h2>
        {errorLine}
        <button disabled={busy} onClick={() => change('POST', `${path}/restore`)}>Restore project</button>
      </section>
    );
  }

  const memberIds = new Set(members.map((member) => member.id));
  const others = data.users.filter((person) => !memberIds.has(person.id));

  return (
    <div className="columns">
      <section className="panel">
        <h2>Members</h2>
        <ul className="members">
          {members.map((member) => (
            <li key={member.id}>
              <Person name={member.name} />
              {member.id === project.ownerId
                ? <span className="muted"> (owner)</span>
                : (
                  <button className="plain compact" disabled={busy} onClick={() => change('DELETE', `${path}/members/${member.id}`)}>
                    Remove <span className="visually-hidden">{member.name}</span>
                  </button>
                )}
            </li>
          ))}
        </ul>
        {others.length > 0 && (
          <Form
            button="Add member"
            onSubmit={async ({ userId }) => {
              await api('PUT', `${path}/members/${userId}`);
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
        )}
      </section>

      <section className="panel">
        <h2>Manage project</h2>
        {errorLine}
        <details>
          <summary>Edit details</summary>
          {/* The key refills the form when the project's details change. */}
          <Form
            key={JSON.stringify(project)}
            button="Save project"
            onSubmit={async (values) => {
              await api('PATCH', path, changedFields(project, { ...values, ownerId: Number(values.ownerId) }));
              await onChange();
            }}
          >
            <ProjectFields project={project} people={data.users} />
          </Form>
        </details>
        <button className="plain" disabled={busy} onClick={() => change('POST', `${path}/archive`)}>Archive project</button>
      </section>
    </div>
  );
}
