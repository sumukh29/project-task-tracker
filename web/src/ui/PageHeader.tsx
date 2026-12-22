import type { ReactNode } from 'react';

interface Props {
  title: string;
  /** Shown in grey after the title, such as a task's key. */
  detail?: string;
  intro?: ReactNode;
  /** Buttons and links on the right. */
  children?: ReactNode;
}

/** The top of every page. It also names the browser tab. */
export function PageHeader({ title, detail, intro, children }: Props) {
  return (
    <div className="page-header">
      <title>{`${detail ? `${detail} ` : ''}${title} | Task Tracker`}</title>
      <div>
        <h1>{title}{detail && <span className="muted"> {detail}</span>}</h1>
        {intro && <p className="muted prose">{intro}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}
