import type { ReactNode } from 'react';

interface Row {
  id: string;
  label: ReactNode;
  value: number;
  note?: string;
}

/** A table whose numbers are also drawn as bars, so it reads well by eye and by screen reader. */
export function BarTable({ headings, rows }: { headings: [string, string]; rows: Row[] }) {
  const largest = Math.max(1, ...rows.map((row) => row.value));

  return (
    <table className="bars">
      <thead>
        <tr>{headings.map((heading) => <th key={heading}>{heading}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td className="nowrap">{row.label}</td>
            <td>
              <div className="bar-row">
                <span className="bar" style={{ width: `${(row.value / largest) * 60}%` }} />
                <span>{row.value}</span>
                {row.note && <span className="overdue">{row.note}</span>}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
