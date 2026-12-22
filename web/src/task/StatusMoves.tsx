import { api, type Status, type Task } from '../api';
import { STATUS_LABELS } from '../labels';
import { useAction } from '../useAction';

interface Props {
  task: Task;
  moves: Status[];
  onChange(): Promise<void>;
}

function moveLabel(from: Status, to: Status): string {
  if (from === 'blocked') return `Unblock, back to ${STATUS_LABELS[to]}`;
  if (from === 'done') return `Reopen, back to ${STATUS_LABELS[to]}`;
  return `Move to ${STATUS_LABELS[to]}`;
}

/** One button for each move the server says is legal, and no others. */
export function StatusMoves({ task, moves, onChange }: Props) {
  const { run, busy, error } = useAction();

  async function moveTo(status: Status) {
    try {
      await api('POST', `/tasks/${task.id}/status`, { status });
    } finally {
      await onChange(); // even after a refusal, because it means this page was out of date
    }
  }

  return (
    <>
      <div className="actions">
        {moves.map((status) => (
          <button key={status} disabled={busy} onClick={() => run(() => moveTo(status))}>
            {moveLabel(task.status, status)}
          </button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
