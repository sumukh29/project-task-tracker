import { Link, useParams, useSearchParams } from 'react-router';
import { api, type Project, type Task, type User } from '../api';
import { useAuth } from '../auth';
import { Form } from '../Form';
import { ManageProject } from '../ManageProject';
import { TaskTable } from '../task/TaskTable';
import { TaskFields, taskFromForm } from '../TaskFields';
import { PageHeader } from '../ui/PageHeader';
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
      <p className="small"><Link to="/projects">Projects</Link></p>
      <PageHeader title={project.name} detail={project.key} intro={project.description} />
      {project.archivedAt && <p className="notice">This project is archived, so it is read-only.</p>}
      <dl className="details">
        <dt>Owner</dt><dd>{project.ownerName}</dd>
        <dt>Members</dt><dd>{members.map((member) => member.name).join(', ')}</dd>
      </dl>
      <ProjectTasks project={project} isManager={user?.role === 'manager'} />
      {user?.role === 'manager' && <ManageProject project={project} members={members} onChange={reload} />}
    </>
  );
}

function ProjectTasks({ project, isManager }: { project: Project; isManager: boolean }) {
  const [search] = useSearchParams();
  const deleted = isManager && search.get('tasks') === 'deleted';
  const path = `/projects/${project.id}/tasks`;
  const { data, error, reload } = useLoad<{ tasks: Task[] }>(deleted ? `${path}?deleted=true` : path);

  async function create(values: Record<string, string>) {
    await api('POST', path, taskFromForm(values));
    await reload();
  }

  if (error) return <p className="error">{error}</p>;
  return (
    <section className="panel flush">
      <h2>{deleted ? 'Deleted tasks' : 'Tasks'}</h2>
      {data?.tasks.length === 0 && <p className="empty">{deleted ? 'No tasks have been deleted.' : 'This project has no tasks yet.'}</p>}
      {data && data.tasks.length > 0 && (
        <TaskTable tasks={data.tasks} />
      )}
      <div className="table-note">
        {!project.archivedAt && !deleted && (
          <details>
            <summary>New task</summary>
            <Form button="Create task" onSubmit={create} clearAfter>
              <TaskFields />
            </Form>
          </details>
        )}
        {isManager && (
          <p>
            {deleted
              ? <Link to={`/projects/${project.id}`}>Show current tasks</Link>
              : <Link to={`/projects/${project.id}?tasks=deleted`}>Show deleted tasks</Link>}
          </p>
        )}
      </div>
    </section>
  );
}
