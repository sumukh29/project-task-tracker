import { Link, useParams } from 'react-router';
import { api, type Project, type Task, type User } from '../api';
import { useAuth } from '../auth';
import { Form } from '../Form';
import { PRIORITY_LABELS, STATUS_LABELS } from '../labels';
import { ManageProject } from '../ManageProject';
import { TaskFields, taskFromForm } from '../TaskFields';
import { useLoad } from '../useLoad';

export function ProjectPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, error, reload } = useLoad<{ project: Project; members: User[] }>(`/projects/${id}`);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading…</p>;
  const { project, members } = data;

  return (
    <>
      <p><Link to="/projects">Projects</Link></p>
      <h1>{project.name} <span className="muted">{project.key}</span></h1>
      {project.archivedAt && <p className="notice">This project is archived, so it is read-only.</p>}
      {project.description && <p className="prose">{project.description}</p>}
      <p>
        <strong>Owner:</strong> {project.ownerName}<br />
        <strong>Members:</strong> {members.map((member) => member.name).join(', ')}
      </p>
      <ProjectTasks project={project} />
      {user?.role === 'manager' && <ManageProject project={project} members={members} onChange={reload} />}
    </>
  );
}

function ProjectTasks({ project }: { project: Project }) {
  const path = `/projects/${project.id}/tasks`;
  const { data, error, reload } = useLoad<{ tasks: Task[] }>(path);

  async function create(values: Record<string, string>) {
    await api('POST', path, taskFromForm(values));
    await reload();
  }

  if (error) return <p className="error">{error}</p>;
  return (
    <>
      <h2>Tasks</h2>
      {data?.tasks.length === 0 && <p>This project has no tasks yet.</p>}
      {data && data.tasks.length > 0 && (
        <table>
          <thead>
            <tr><th>Task</th><th>Title</th><th>Status</th><th>Priority</th><th>Due</th></tr>
          </thead>
          <tbody>
            {data.tasks.map((task) => (
              <tr key={task.id}>
                <td>{task.key}</td>
                <td><Link to={`/tasks/${task.id}`}>{task.title}</Link></td>
                <td>{STATUS_LABELS[task.status]}</td>
                <td>{PRIORITY_LABELS[task.priority]}</td>
                <td>{task.dueDate ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!project.archivedAt && (
        <details>
          <summary>New task</summary>
          <Form button="Create task" onSubmit={create} clearAfter>
            <TaskFields />
          </Form>
        </details>
      )}
    </>
  );
}
