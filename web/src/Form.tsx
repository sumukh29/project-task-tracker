import { useState, type FormEvent, type ReactNode } from 'react';
import { messageOf } from './api';

interface Props {
  /** Receives the fields by name. If it throws, the message is shown in the form. */
  onSubmit(values: Record<string, string>): Promise<unknown>;
  button: string;
  /** Empties the form after it is saved, for forms that add things. */
  clearAfter?: boolean;
  children: ReactNode;
}

export function Form({ onSubmit, button, clearAfter, children }: Props) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    try {
      await onSubmit(Object.fromEntries(new FormData(form)) as Record<string, string>);
      if (clearAfter) form.reset();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy}>{button}</button>
    </form>
  );
}
