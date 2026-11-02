import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * useSupportQuery — tiny fetch hook for the support screens.
 *
 * Why not the repo's useAsyncData: that hook only clears `loading` after the
 * first render, so a filter change would keep showing stale rows with no busy
 * state. Here every dependency change flips `loading` back on and a late
 * response from a previous request can never overwrite the newest one.
 *
 * @param {() => Promise<any>} loader
 * @param {Array} deps
 * @returns {{ data, loading, error, reload: (opts?: {silent?: boolean}) => Promise<any>, setData }}
 */
export default function useSupportQuery(loader, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const loaderRef = useRef(loader);
  const seqRef = useRef(0);
  loaderRef.current = loader;

  const run = useCallback(async ({ silent = false } = {}) => {
    const seq = ++seqRef.current;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const result = await loaderRef.current();
      if (seq === seqRef.current) {
        setData(result);
        setError(null);
      }
      return result;
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err?.message || 'Something went wrong. Please try again.');
      }
      return null;
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);
    Promise.resolve(loaderRef.current())
      .then((result) => {
        if (!cancelled && seq === seqRef.current) {
          setData(result);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled && seq === seqRef.current) {
          setError(err?.message || 'Something went wrong. Please try again.');
        }
      })
      .finally(() => {
        if (!cancelled && seq === seqRef.current) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, reload: run, setData };
}
