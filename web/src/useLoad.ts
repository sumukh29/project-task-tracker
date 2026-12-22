import { useCallback, useEffect, useRef, useState } from 'react';
import { api, messageOf } from './api';

/** Loads data from the API when the page opens or the path changes. Call reload after a change. */
export function useLoad<T>(path: string) {
  const [result, setResult] = useState<{ path: string; data?: T; error?: string }>({ path });

  const currentPath = useRef(path);
  const newest = useRef(0);

  const load = useCallback(async () => {
    // A reload can be asked for after the person has already moved to another address.
    if (currentPath.current !== path) return;
    // Answers can arrive out of order, so only the newest request may show its result.
    const request = ++newest.current;
    const show = (outcome: { data?: T; error?: string }) => {
      if (request === newest.current) setResult({ path, ...outcome });
    };
    try {
      show({ data: await api<T>('GET', path) });
    } catch (err) {
      show({ error: messageOf(err) });
    }
  }, [path]);

  useEffect(() => {
    currentPath.current = path;
    void load();
  }, [path, load]);

  // Never show the previous page's data under the new address.
  const { data, error } = result.path === path ? result : {};
  return { data, error, reload: load };
}
