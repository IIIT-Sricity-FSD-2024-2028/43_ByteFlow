import { useCallback, useEffect, useRef, useState } from 'react';
import useSocketEvent from '../../hooks/useSocketEvent';

/** Loads on mount, then again on an interval and on weather-warning socket events. */
export default function useLiveData(loader, intervalMs) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const call = ++latest.current;
    try {
      const result = await loader();
      if (call !== latest.current) return;
      setData(result);
      setError('');
    } catch (err) {
      if (call === latest.current) setError(err?.message || 'Could not load');
    }
  }, [loader]);

  useEffect(() => {
    reload();
    const timer = setInterval(reload, intervalMs);
    return () => {
      clearInterval(timer);
      latest.current += 1;
    };
  }, [reload, intervalMs]);
  useSocketEvent('weather-warnings:change', reload);

  return { data, error, reload };
}
