import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Dashboard, Status } from '../api';
import { BarTable } from '../dashboard/BarTable';
import { WeeklyChart } from '../dashboard/WeeklyChart';
import { STATUS_LABELS } from '../labels';
import { PageHeader } from '../ui/PageHeader';
import { useLoad } from '../useLoad';

export function DashboardPage() {
  const { data, error } = useLoad<Dashboard>('/dashboard');

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading…</p>;
  const { totals, byStatus, byAssignee, completions } = data;

  return (
    <>
      <PageHeader title="Dashboard" intro="Everything in the active projects you can see. Weeks start on Monday." />

      <dl className="tiles">
        <Tile label="Open tasks" value={totals.open} link={<Link to="/tasks?status=open">See open tasks</Link>} />
        <Tile
          label="Overdue"
          value={totals.overdue}
          alarming={totals.overdue > 0}
          link={totals.overdue > 0 && <Link to="/tasks?overdue=true">See overdue tasks</Link>}
        />
        <Tile label="Due this week" value={totals.dueThisWeek} />
        <Tile label="Completed this week" value={totals.completedThisWeek} />
      </dl>

      <section className="panel">
        <h2>Tasks completed, last eight weeks</h2>
        <WeeklyChart weeks={completions} />
      </section>

      <div className="columns">
        <section className="panel flush">
          <h2>Tasks by status</h2>
          <BarTable
            headings={['Status', 'Tasks']}
            rows={(Object.keys(STATUS_LABELS) as Status[]).map((status) => ({
              id: status,
              label: <Link to={`/tasks?status=${status}`}>{STATUS_LABELS[status]}</Link>,
              value: byStatus[status],
            }))}
          />
        </section>
        <section className="panel flush">
          <h2>Open tasks by person</h2>
          <BarTable
            headings={['Person', 'Open tasks']}
            rows={byAssignee.map((person) => ({
              id: String(person.id),
              label: <Link to={`/tasks?status=open&assignee=${person.id ?? 'none'}`}>{person.name}</Link>,
              value: person.open,
              note: person.overdue > 0 ? `${person.overdue} overdue` : undefined,
            }))}
          />
          <p className="muted small table-note">A task with two people counts once for each of them.</p>
        </section>
      </div>
    </>
  );
}

function Tile({ label, value, link, alarming }: { label: string; value: number; link?: ReactNode; alarming?: boolean }) {
  return (
    <div className="tile">
      <dt>{label}</dt>
      <dd className={alarming ? 'alarming' : undefined}>{value}</dd>
      {link && <dd className="tile-link">{link}</dd>}
    </div>
  );
}
