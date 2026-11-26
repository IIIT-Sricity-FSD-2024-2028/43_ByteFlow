import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import useSocketEvent from '../../hooks/useSocketEvent';
import { tasksSlice } from '../farmerDashboard/farmerDashboardSlices';

export function useWorkerTasks(workerId) {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector((state) => state.tasks);
  const [now, setNow] = useState(() => Date.now());
  const reload = useCallback(
    () => (workerId ? dispatch(tasksSlice.fetchItems({ workerId })) : null),
    [dispatch, workerId],
  );
  const hasPendingResponse = items.some(
    (task) => task.acceptanceStatus === 'awaiting' && task.acceptanceDeadline,
  );

  useEffect(() => {
    if (workerId) reload();
  }, [workerId, reload]);

  useEffect(() => {
    if (!hasPendingResponse) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasPendingResponse]);

  useSocketEvent('tasks:change', reload);

  const tasks = useMemo(
    () => items.filter((task) => {
      if (task.acceptanceStatus !== 'awaiting' || !task.acceptanceDeadline) return true;
      const deadline = new Date(task.acceptanceDeadline).getTime();
      return !Number.isFinite(deadline) || deadline > now;
    }),
    [items, now],
  );

  return { tasks, loading: status === 'loading', error, reload };
}

export function useTask(taskId, workerId) {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector((state) => state.tasks);
  const reload = useCallback(
    () => (workerId ? dispatch(tasksSlice.fetchItems({ workerId })) : null),
    [dispatch, workerId],
  );

  useEffect(() => {
    if (taskId && workerId) reload();
  }, [taskId, workerId, reload]);

  useSocketEvent('tasks:change', reload);

  const task = items.find((item) => String(item.id) === String(taskId)) || null;
  return { task, loading: status === 'loading', error, reload };
}
