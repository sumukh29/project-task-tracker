import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { FilterOptions, Person, TaskPage } from '../api';
import { BulkActions, BulkReport, type Outcome } from '../task/BulkActions';
import { TaskFilters } from '../task/TaskFilters';
import { TaskTable } from '../task/TaskTable';
import { PageHeader } from '../ui/PageHeader';
import { useLoad } from '../useLoad';

/**
 * Tasks across all projects, or only the viewer's own. The filters live in the page address,
 * so a filtered list can be bookmarked or shared, and the Back button works.
 */
export function TasksPage({ mine }: { mine?: boolean }) {
  const [search, setSearch] = useSearchParams();
  const query = new URLSearchParams(search);
  if (mine) query.set('assignee', 'me');
  const { data, error, reload } = useLoad<TaskPage>(`/tasks?${query}`);
  const options = useLoad<FilterOptions>('/tasks/filter-options');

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
      <PageHeader
        title={mine ? 'My tasks' : 'All tasks'}
        intro={mine ? 'Everything assigned to you, across all projects.' : 'Every task in the active projects you can see.'}
      />
      <TaskFilters options={options.data} search={search} onChange={change} hideAssignee={mine} />
      {(error ?? options.error) && <p className="error">{error ?? options.error}</p>}
      {!data && !error && <p>Loading…</p>}
      {data && (
        // The key clears the selection whenever the filters or the page change, so that
        // nobody changes a task they can no longer see in the list.
        <Results
          key={query.toString()}
          data={data}
          people={options.data?.people ?? []}
          exportPath={`/api/tasks/export.csv?${query}`}
          onPage={(page) => change({ page: String(page) })}
          onChange={reload}
        />
      )}
    </>
  );
}

interface ResultsProps {
  data: TaskPage;
  people: Person[];
  exportPath: string;
  onPage(page: number): void;
  onChange(): Promise<void>;
}

function Results({ data, people, exportPath, onPage, onChange }: ResultsProps) {
  const { tasks, total, page, pageSize } = data;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const [selected, setSelected] = useState(new Set<number>());
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const selectedTasks = tasks.filter((task) => selected.has(task.id));

  async function finish(results: Outcome[]) {
    setOutcomes(results);
    setSelected(new Set());
    await onChange();
  }

  return (
    <>
      <div className="actions list-bar">
        <span role="status">{total === 1 ? '1 task matches' : `${total} tasks match`}</span>
        {total > 0 && <a className="button" href={exportPath} download>Export as CSV</a>}
      </div>
      {outcomes.length > 0 && <BulkReport outcomes={outcomes} />}
      {selectedTasks.length > 0 && <BulkActions selected={selectedTasks} people={people} onDone={finish} />}
      {tasks.length > 0 && (
        <div className="panel flush">
          <TaskTable tasks={tasks} showProject selection={{ selected, onChange: setSelected }} />
        </div>
      )}
      {(pages > 1 || page > 1) && (
        <div className="actions pages">
          <button className="plain" disabled={page <= 1} onClick={() => onPage(Math.min(page - 1, pages))}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button className="plain" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}
