import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, type Project, type Task } from '../api';
import { Form } from '../Form';
import { PRIORITY_LABELS, STATUS_LABELS } from '../labels';
import { TaskFields, taskFromForm } from '../TaskFields';
import { useLoad } from '../useLoad';

export function TaskPage() {
  const { id } = useParams();
  const { data, error, reload } = useLoad<{ task: Task }>(`/tasks/${id}`);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading…</p>;
  return <TaskDetails key={data.task.id} task={data.task} onChange={reload} />;
}

function TaskDetails({ task, onChange }: { task: Task; onChange(): Promise<void> }) {
  const { data } = useLoad<{ project: Project }>(`/projects/${task.projectId}`);
  const [editing, setEditing] = useState(false);

  async function save(values: Record<string, string>) {
    await api('PATCH', `/tasks/${task.id}`, taskFromForm(values));
    await onChange();
    setEditing(false);
  }

  return (
    <>
      <p><Link to={`/projects/${task.projectId}`}>{data?.project.name ?? 'Project'}</Link></p>
      <h1>{task.title} <span className="muted">{task.key}</span></h1>
      {editing ? (
        <>
          <Form button="Save task" onSubmit={save}><TaskFields task={task} /></Form>
          <button className="plain below" onClick={() => setEditing(false)}>Cancel</button>
        </>
      ) : (
        <>
          <dl>
            <dt>Status</dt><dd>{STATUS_LABELS[task.status]}</dd>
            <dt>Priority</dt><dd>{PRIORITY_LABELS[task.priority]}</dd>
            <dt>Due</dt><dd>{task.dueDate ?? 'No due date'}</dd>
          </dl>
          <p className="prose">{task.description || 'No description.'}</p>
          {data && !data.project.archivedAt && <button onClick={() => setEditing(true)}>Edit task</button>}
        </>
      )}
    </>
  );
}
