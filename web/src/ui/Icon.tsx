// Simple line drawings on a 24 by 24 grid, so that the app needs no icon library.
const PATHS = {
  dashboard: 'M4 20V11M10 20V4M16 20v-6M21 20H3',
  mine: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 3.5-6 8-6s8 2 8 6',
  tasks: 'M4 6l1.5 1.5L8 5M4 13l1.5 1.5L8 12M4 20l1.5 1.5L8 19M12 6h8M12 13h8M12 20h8',
  projects: 'M3 6.5V19h18V8h-9l-2-2.5H3Z',
  alerts: 'M6 17V11a6 6 0 0 1 12 0v6l2 1H4l2-1ZM10 21h4',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 15c2 .7 3.5 2.3 3.5 5',
};

/** Decoration only: the words beside it say the same, so screen readers skip it. */
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
