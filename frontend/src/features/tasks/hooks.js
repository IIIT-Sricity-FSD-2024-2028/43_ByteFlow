import { useCallback } from 'react';
import useAsyncData from '../../hooks/useAsyncData';
import useSocketEvent from '../../hooks/useSocketEvent';
import { fetchTask, fetchWorkerTasks } from './api';

export function useWorkerTasks(workerId) {
  const loader = useCallback(
    () => (workerId ? fetchWorkerTasks(workerId) : Promise.resolve([])),
    [workerId],
  );
  const { data, loading, error, reload } = useAsyncData(loader, [workerId]);

  useSocketEvent('tasks:change', useCallback(() => { reload(); }, [reload]));

  return { tasks: data || [], loading, error, reload };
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
