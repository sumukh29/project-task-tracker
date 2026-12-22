import type { Task } from './api';

/** The inputs shared by the new task and edit task forms. */
export function TaskFields({ task }: { task?: Task }) {
  return (
    <>
      <label>Title<input name="title" defaultValue={task?.title} maxLength={200} required /></label>
      <label>
        Description
        <textarea name="description" defaultValue={task?.description} maxLength={10000} rows={4} />
      </label>
      <label>
        Priority
        <select name="priority" defaultValue={task?.priority ?? 'medium'}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </label>
      <label>Due date (optional)<input name="dueDate" type="date" defaultValue={task?.dueDate ?? ''} /></label>
    </>
  );
}

/** An empty date box gives '', but the server expects null for "no due date". */
export function taskFromForm(values: Record<string, string>) {
  return { ...values, dueDate: values.dueDate || null };
}
