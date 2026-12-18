import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Minimal data-fetching hook. Repositories call `invalidate(['books'])` after writes;
 * every mounted query that depends on one of those tables reloads.
 */
import { emit, subscribe, type Topic } from './events';

export type { Topic };
export const invalidate = emit;

export function useQuery<T>(deps: Topic[], fn: () => Promise<T>, args: unknown[] = []) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const result = await fnRef.current();
      if (mine === seq.current) {
        setData(result);
        setError(null);
      }
    } catch (e) {
      if (mine === seq.current) setError(e as Error);
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, args);

  useEffect(() => {
    return subscribe((topics) => {
      if (topics.includes('all') || topics.some((t) => deps.includes(t))) load();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, deps.join(',')]);

  return { data, error, loading, reload: load };
}
