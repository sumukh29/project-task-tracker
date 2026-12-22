import { useCallback, useEffect, useState } from 'react';
import { api, messageOf } from './api';

/** Loads data from the API when the page opens or the path changes. Call reload after a change. */
export function useLoad<T>(path: string) {
  const [result, setResult] = useState<{ path: string; data?: T; error?: string }>({ path });

  const load = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      try {
        const data = await api<T>('GET', path);
        if (isCurrent()) setResult({ path, data });
      } catch (err) {
        if (isCurrent()) setResult({ path, error: messageOf(err) });
      }
    },
    [path],
  );

  useEffect(() => {
    // Ignores an answer that arrives after the person has moved to another page.
    let current = true;
    void load(() => current);
    return () => {
      current = false;
    };
  }, [load]);

  // Never show the previous page's data under the new address.
  const { data, error } = result.path === path ? result : {};
  return { data, error, reload: () => load() };
}
