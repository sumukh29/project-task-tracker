import { useState } from 'react';
import { messageOf } from './api';

/** Runs something started by a button, and keeps its error message to show beside it. */
export function useAction() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return { run, busy, error };
}
