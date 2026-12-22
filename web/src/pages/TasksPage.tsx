import { useSearchParams } from 'react-router';
import type { TaskPage } from '../api';
import { TaskFilters } from '../task/TaskFilters';
import { TaskTable } from '../task/TaskTable';
import { useLoad } from '../useLoad';

/**
 * Tasks across all projects, or only the viewer's own. The filters live in the page address,
 * so a filtered list can be bookmarked or shared, and the Back button works.
 */
export function TasksPage({ mine }: { mine?: boolean }) {
  const [search, setSearch] = useSearchParams();
  const query = new URLSearchParams(search);
  if (mine) query.set('assignee', 'me');
  const { data, error } = useLoad<TaskPage>(`/tasks?${query}`);

  function change(changes: Record<string, string>) {
    const next = new URLSearchParams(search);
    next.delete('page');
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setSearch(next);
  }

  return (
    <>
      <h1>{mine ? 'My tasks' : 'All tasks'}</h1>
      <TaskFilters search={search} onChange={change} hideAssignee={mine} />
      {error && <p className="error">{error}</p>}
      {!data && !error && <p>Loading…</p>}
      {data && <Results data={data} onPage={(page) => change({ page: String(page) })} />}
    </>
  );
}

function Results({ data, onPage }: { data: TaskPage; onPage(page: number): void }) {
  const { tasks, total, page, pageSize } = data;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
      <p role="status">{total === 1 ? '1 task matches' : `${total} tasks match`}</p>
      {tasks.length > 0 && <TaskTable tasks={tasks} showProject />}
      {(pages > 1 || page > 1) && (
        <div className="actions">
          <button className="plain" disabled={page <= 1} onClick={() => onPage(Math.min(page - 1, pages))}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button className="plain" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}
