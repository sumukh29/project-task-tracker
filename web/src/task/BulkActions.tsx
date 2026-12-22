import { useState } from 'react';
import { api, type BulkChange, type BulkResult, type Person, type Status, type Task } from '../api';
import { Form } from '../Form';
import { STATUS_LABELS } from '../labels';

interface Props {
  selected: Task[];
  people: Person[];
  /** Called with a result for each task, once the server has tried them all. */
  onDone(outcomes: Outcome[]): Promise<void>;
}

export interface Outcome {
  task: Task;
  error: string | null;
}

type Kind = BulkChange['type'];

function readChange(kind: Kind, values: Record<string, string>): BulkChange {
  switch (kind) {
    case 'status':
      return { type: kind, status: values.status as Status };
    case 'assign':
    case 'unassign':
      return { type: kind, userId: Number(values.userId) };
    case 'dueDate':
      return { type: kind, dueDate: values.dueDate || null };
  }
}

export function BulkActions({ selected, people, onDone }: Props) {
  const [kind, setKind] = useState<Kind>('status');

  async function apply(values: Record<string, string>) {
    const { results } = await api<{ results: BulkResult[] }>('POST', '/tasks/bulk', {
      taskIds: selected.map((task) => task.id),
      change: readChange(kind, values),
    });
    const errors = new Map(results.map((result) => [result.taskId, result.error]));
    await onDone(selected.map((task) => ({ task, error: errors.get(task.id) ?? null })));
  }

  return (
    <section className="panel bulk" aria-label="Change selected tasks">
      <strong>{selected.length} selected</strong>
      <Form button={`Apply to ${selected.length}`} onSubmit={apply}>
        <label>
          Change
          <select value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
            <option value="status">Move to a status</option>
            <option value="assign">Assign someone</option>
            <option value="unassign">Unassign someone</option>
            <option value="dueDate">Set the due date</option>
          </select>
        </label>
        {kind === 'status' && (
          <label>
            Status
            <select name="status">
              {Object.entries(STATUS_LABELS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>
        )}
        {(kind === 'assign' || kind === 'unassign') && (
          <label>
            Person
            <select name="userId" required>
              {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          </label>
        )}
        {kind === 'dueDate' && <label>Due date (empty removes it)<input name="dueDate" type="date" /></label>}
      </Form>
    </section>
  );
}

export function BulkReport({ outcomes }: { outcomes: Outcome[] }) {
  const failed = outcomes.filter((outcome) => outcome.error);
  return (
    <section className="notice" role="status">
      <strong>{outcomes.length - failed.length} succeeded, {failed.length} rejected</strong>
      <ul>
        {outcomes.map(({ task, error }) => (
          <li key={task.id}>
            {task.key} {task.title}: {error ? <span className="error">rejected. {error}</span> : 'changed'}
          </li>
        ))}
      </ul>
    </section>
  );
}
