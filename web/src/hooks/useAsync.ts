import { useEffect, useState, type DependencyList } from 'react';

interface AsyncState<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
  reload: () => void;
  setData: (data: T) => void;   // replace the data without a request, e.g. with what a save answered
}

// Runs `load` whenever `deps` change, and tracks loading, error and data.
// The previous data stays on screen while the next request runs (no flicker between pages).
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList): AsyncState<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let ignore = false; // a slow, stale response must not overwrite a newer one
    setLoading(true);
    setError(null);

    load()
      .then(result => { if (!ignore) setData(result); })
      .catch(e => { if (!ignore) setError(e instanceof Error ? e : new Error(String(e))); })
      .finally(() => { if (!ignore) setLoading(false); });

    return () => { ignore = true; };
    // `load` is a new function on every render, so the caller's deps decide when to rerun.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  return { data, error, loading, reload: () => setVersion(v => v + 1), setData };
}
