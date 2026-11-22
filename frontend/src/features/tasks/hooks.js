import { useCallback, useEffect, useMemo, useState } from 'react';
import useAsyncData from '../../hooks/useAsyncData';
import useSocketEvent from '../../hooks/useSocketEvent';
import { fetchTask, fetchWorkerTasks } from './api';

export function useWorkerTasks(workerId) {
  const loader = useCallback(
    () => (workerId ? fetchWorkerTasks(workerId) : Promise.resolve([])),
    [workerId],
  );
  const { data, loading, error, reload } = useAsyncData(loader, [workerId]);
  const [now, setNow] = useState(() => Date.now());
  const hasPendingResponse = (data || []).some(
    (task) => task.acceptanceStatus === 'awaiting' && task.acceptanceDeadline,
  );

  useEffect(() => {
    if (!hasPendingResponse) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasPendingResponse]);

  useSocketEvent('tasks:change', useCallback(() => { reload(); }, [reload]));

  const tasks = useMemo(
    () => (data || []).filter((task) => {
      if (task.acceptanceStatus !== 'awaiting' || !task.acceptanceDeadline) return true;
      const deadline = new Date(task.acceptanceDeadline).getTime();
      return !Number.isFinite(deadline) || deadline > now;
    }),
    [data, now],
  );

  return { tasks, loading, error, reload };
}

export function useTask(taskId) {
  const loader = useCallback(
    () => (taskId ? fetchTask(taskId) : Promise.resolve(null)),
    [taskId],
  );
  const { data, loading, error, reload } = useAsyncData(loader, [taskId]);

  useSocketEvent('tasks:change', useCallback(() => { reload(); }, [reload]));

  return { task: data, loading, error, reload };
}
