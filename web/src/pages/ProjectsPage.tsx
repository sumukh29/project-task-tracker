import { Link, useNavigate, useSearchParams } from 'react-router';
import { api, type Project, type User } from '../api';
import { useAuth } from '../auth';
import { Form } from '../Form';
import { ProjectFields } from '../ProjectFields';
import { useLoad } from '../useLoad';

export function ProjectsPage() {
  const { user } = useAuth();
  const [search] = useSearchParams();
  const archived = search.get('show') === 'archived';
  const { data, error } = useLoad<{ projects: Project[] }>(`/projects?archived=${archived}`);

  if (error) return <p className="error">{error}</p>;
  return (
    <>
      <h1>{archived ? 'Archived projects' : 'Projects'}</h1>
      <p>
        {archived
          ? <Link to="/projects">Show active projects</Link>
          : <Link to="/projects?show=archived">Show archived projects</Link>}
      </p>
      {data?.projects.length === 0 && (
        <p>{archived ? 'No projects are archived.' : 'There are no projects for you yet.'}</p>
      )}
      {data && data.projects.length > 0 && (
        <table>
          <thead>
            <tr><th>Key</th><th>Name</th><th>Owner</th></tr>
          </thead>
          <tbody>
            {data.projects.map((project) => (
              <tr key={project.id}>
                <td>{project.key}</td>
                <td><Link to={`/projects/${project.id}`}>{project.name}</Link></td>
                <td>{project.ownerName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {user?.role === 'manager' && !archived && <NewProject />}
    </>
  );
}

function NewProject() {
  const navigate = useNavigate();
  const { data, error } = useLoad<{ users: User[] }>('/users');

  async function create(values: Record<string, string>) {
    const body = { ...values, ownerId: Number(values.ownerId) };
    const { project } = await api<{ project: Project }>('POST', '/projects', body);
    navigate(`/projects/${project.id}`);
  }

  if (error) return <p className="error">{error}</p>;
  return (
    <>
      <h2>New project</h2>
      <Form button="Create project" onSubmit={create}>
        <ProjectFields people={data?.users ?? []} />
      </Form>
    </>
  );
}
