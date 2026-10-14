import { useCallback, useEffect, useRef, useState } from 'react';

export default function useAsyncData(loader, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const load = useCallback(async () => {
    try {
      setError(null);
      const result = await loaderRef.current();
      setData(result);
      return result;
    } catch (err) {
      setError(err?.message || 'Something went wrong');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, deps);

  return { data, loading, error, reload: load, setData };
}
