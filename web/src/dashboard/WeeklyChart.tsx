import type { Dashboard } from '../api';

const CHART_HEIGHT = 140;

/** "2026-12-21" becomes "21 Dec". It is already the right day, so no time zone may shift it. */
function shortDate(day: string): string {
  return new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/**
 * One column per week. Drawn with plain HTML because one simple chart does not justify a
 * charting library. It is a list, so a screen reader hears each week and its number.
 */
export function WeeklyChart({ weeks }: { weeks: Dashboard['completions'] }) {
  const largest = Math.max(1, ...weeks.map((week) => week.count));

  return (
    <ol className="weekly">
      {weeks.map((week, index) => {
        const label = index === weeks.length - 1 ? 'This week' : shortDate(week.weekStart);
        return (
          <li key={week.weekStart} title={`Week of ${shortDate(week.weekStart)}: ${week.count} completed`}>
            <span className="weekly-value">{week.count}</span>
            <span className="weekly-column" style={{ height: (week.count / largest) * CHART_HEIGHT }} />
            <span className="weekly-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
