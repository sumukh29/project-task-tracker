import { useState } from 'react';
import { api, messageOf, type Project, type User } from './api';
import { Form } from './Form';
import { ProjectFields } from './ProjectFields';
import { useLoad } from './useLoad';

interface Props {
  project: Project;
  members: User[];
  onChange(): Promise<void>;
}

/** The part of a project's page that only managers see. */
export function ManageProject({ project, members, onChange }: Props) {
  const { data, error: loadError } = useLoad<{ users: User[] }>('/users');
  const [error, setError] = useState('');
  const path = `/projects/${project.id}`;

  async function change(method: string, target: string) {
    setError('');
    try {
      await api(method, target);
      await onChange();
    } catch (err) {
      setError(messageOf(err));
    }
  }

  if (loadError) return <p className="error">{loadError}</p>;
  if (!data) return null;
  const errorLine = error && <p className="error" role="alert">{error}</p>;

  if (project.archivedAt) {
    return (
      <>
        <h2>Manage project</h2>
        {errorLine}
        <button onClick={() => change('POST', `${path}/restore`)}>Restore project</button>
      </>
    );
  }

  const memberIds = new Set(members.map((member) => member.id));
  const others = data.users.filter((person) => !memberIds.has(person.id));

  return (
    <>
      <h2>Members</h2>
      <ul className="members">
        {members.map((member) => (
          <li key={member.id}>
            {member.name}
            {member.id === project.ownerId
              ? <span className="muted"> (owner)</span>
              : (
                <button className="plain" onClick={() => change('DELETE', `${path}/members/${member.id}`)}>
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

      <h2>Manage project</h2>
      {errorLine}
      <details>
        <summary>Edit details</summary>
        <Form
          button="Save project"
          onSubmit={async (values) => {
            await api('PATCH', path, { ...values, ownerId: Number(values.ownerId) });
            await onChange();
          }}
        >
          <ProjectFields project={project} people={data.users} />
        </Form>
      </details>
      <button className="plain" onClick={() => change('POST', `${path}/archive`)}>Archive project</button>
    </>
  );
}
