import type { FormEvent } from 'react';
import type { Person } from '../api';
import { PRIORITY_LABELS, STATUS_LABELS } from '../labels';
import { useLoad } from '../useLoad';

interface Props {
  search: URLSearchParams;
  /** Changes some filters and goes back to the first page. An empty value removes a filter. */
  onChange(changes: Record<string, string>): void;
  hideAssignee?: boolean;
}

export function TaskFilters({ search, onChange, hideAssignee }: Props) {
  const { data, error } = useLoad<{ projects: Person[]; people: Person[] }>('/tasks/filter-options');

  function searchText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onChange({ text: String(new FormData(event.currentTarget).get('text')).trim() });
  }

  const select = (name: string, label: string, options: [string, string][]) => (
    <label>
      {label}
      <select value={search.get(name) ?? ''} onChange={(event) => onChange({ [name]: event.target.value })}>
        <option value="">Any</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
  const named = (items: Person[] = []): [string, string][] => items.map(({ id, name }) => [String(id), name]);

  const sort = `${search.get('sort') ?? 'due'}-${search.get('direction') ?? 'asc'}`;
  function changeSort(value: string) {
    const [field = '', direction = ''] = value.split('-');
    onChange({ sort: field, direction });
  }

  return (
    <>
      {error && <p className="error">{error}</p>}
      {/* The key refills the box when the address changes, such as with the Back button. */}
      <form className="filters" role="search" key={search.get('text')} onSubmit={searchText}>
        <label>
          Search titles and descriptions
          <input name="text" type="search" maxLength={200} defaultValue={search.get('text') ?? ''} />
        </label>
        <button>Search</button>
      </form>
      <div className="filters">
        {select('project', 'Project', named(data?.projects))}
        {select('status', 'Status', Object.entries(STATUS_LABELS))}
        {select('priority', 'Priority', Object.entries(PRIORITY_LABELS))}
        {!hideAssignee && select('assignee', 'Assigned to', [['none', 'Nobody'], ...named(data?.people)])}
        <label>
          Sort by
          <select value={sort} onChange={(event) => changeSort(event.target.value)}>
            <option value="due-asc">Due date, soonest first</option>
            <option value="due-desc">Due date, latest first</option>
            <option value="priority-desc">Priority, highest first</option>
            <option value="priority-asc">Priority, lowest first</option>
            <option value="updated-desc">Last update, newest first</option>
            <option value="updated-asc">Last update, oldest first</option>
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={search.get('overdue') === 'true'}
            onChange={(event) => onChange({ overdue: event.target.checked ? 'true' : '' })}
          />
          Overdue only
        </label>
      </div>
    </>
  );
}
