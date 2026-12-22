import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, changedFields, type Project, type Task, type TaskDetails, type User } from '../api';
import { useAuth } from '../auth';
import { Form } from '../Form';
import { Assignees } from '../task/Assignees';
import { Blockers } from '../task/Blockers';
import { DueDate } from '../task/DueDate';
import { StatusMoves } from '../task/StatusMoves';
import { Timeline } from '../task/Timeline';
import { TaskFields, taskFromForm } from '../TaskFields';
import { PageHeader } from '../ui/PageHeader';
import { PriorityLabel, StatusLabel } from '../ui/TaskLabels';
import { useAction } from '../useAction';
import { useLoad } from '../useLoad';

export function TaskPage() {
  const { id } = useParams();
  const { data, error, reload } = useLoad<TaskDetails>(`/tasks/${id}`);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading…</p>;
  // The key gives each task a fresh page, so a half-finished edit never carries over.
  return <TaskView key={data.task.id} {...data} onChange={reload} />;
}

function TaskView({ task, blockers, moves, timeline, onChange }: TaskDetails & { onChange(): Promise<void> }) {
  const { user } = useAuth();
  const { data } = useLoad<{ project: Project; members: User[] }>(`/projects/${task.projectId}`);
  // The task as it was when editing began, or null when not editing.
  const [editing, setEditing] = useState<Task | null>(null);

  // Until the project has loaded we do not know whether it is archived, so offer nothing yet.
  const readOnly = !data || data.project.archivedAt !== null || task.deletedAt !== null;

  async function save(before: Task, values: Record<string, string>) {
    await api('PATCH', `/tasks/${task.id}`, changedFields(before, taskFromForm(values)));
    await onChange();
    setEditing(null);
  }

  async function comment(values: Record<string, string>) {
    await api('POST', `/tasks/${task.id}/comments`, values);
    await onChange();
  }

  return (
    <>
      <p className="small"><Link to={`/projects/${task.projectId}`}>{data?.project.name ?? 'Project'}</Link></p>
      <PageHeader title={task.title} detail={task.key} />
      {task.deletedAt && <p className="notice">This task was deleted. Its history is kept, and only managers can see it.</p>}
      {data?.project.archivedAt && <p className="notice">This project is archived, so its tasks are read-only.</p>}

      <div className="split">
        <div className="stack">
          <section className="panel">
            {editing ? (
              <>
                <h2>Edit task</h2>
                <Form button="Save task" onSubmit={(values) => save(editing, values)}><TaskFields task={editing} /></Form>
                <button className="plain" onClick={() => setEditing(null)}>Cancel</button>
              </>
            ) : (
              <>
                <h2>Description</h2>
                <p className={task.description ? 'prose' : 'muted'}>{task.description || 'No description.'}</p>
                {!readOnly && (
                  <div className="actions">
                    <button className="plain" onClick={() => setEditing(task)}>Edit task</button>
                    {user?.role === 'manager' && <DeleteTask id={task.id} projectId={task.projectId} />}
                  </div>
                )}
              </>
            )}
          </section>

          <section className="panel">
            <h2>Timeline</h2>
            <Timeline entries={timeline} />
            {!readOnly && (
              <Form button="Add comment" onSubmit={comment} clearAfter>
                <label>
                  Comment (cannot be edited or deleted later)
                  <textarea name="body" rows={3} maxLength={5000} required />
                </label>
              </Form>
            )}
          </section>
        </div>

        <aside className="stack">
          <section className="panel">
            <h2>Details</h2>
            <dl className="details">
              <dt>Status</dt><dd><StatusLabel status={task.status} /></dd>
              <dt>Priority</dt><dd><PriorityLabel priority={task.priority} /></dd>
              <dt>Due</dt><dd><DueDate task={task} /></dd>
            </dl>
            {!readOnly && <StatusMoves task={task} moves={moves} onChange={onChange} />}
          </section>
          <Assignees task={task} members={data?.members ?? []} readOnly={readOnly} onChange={onChange} />
          <Blockers task={task} blockers={blockers} readOnly={readOnly} onChange={onChange} />
        </aside>
      </div>
    </>
  );
}

function DeleteTask({ id, projectId }: { id: number; projectId: number }) {
  const navigate = useNavigate();
  const { run, busy, error } = useAction();
  const [asking, setAsking] = useState(false);

  async function remove() {
    await api('DELETE', `/tasks/${id}`);
    navigate(`/projects/${projectId}`);
  }

  if (!asking) return <button className="plain danger" onClick={() => setAsking(true)}>Delete task</button>;
  return (
    <>
      <span>Delete this task? This cannot be undone.</span>
      <button className="danger" disabled={busy} onClick={() => run(remove)}>Yes, delete</button>
      <button className="plain" onClick={() => setAsking(false)}>Keep it</button>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
