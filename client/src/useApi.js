import { useCallback, useEffect, useState } from 'react';

// Loads data for a page. `key` says when to load again (for example the incident id or the
// filters). An old request is cancelled when the key changes, so a slow old answer can never
// replace a newer one.
export function useApi(load, key) {
  const [reloadCount, setReloadCount] = useState(0);
  const requestKey = `${key}#${reloadCount}`;
  const [result, setResult] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => setResult({ key: requestKey, data, error: null }),
      (error) => {
        if (error.name !== 'AbortError') setResult({ key: requestKey, data: null, error });
      },
    );
    return () => controller.abort();
    // `load` is a new function on every render; requestKey is what decides when to fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  return { data: result.data, error: result.error, loading: result.key !== requestKey, reload };
}
