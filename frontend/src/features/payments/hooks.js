import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import useSocketEvent from '../../hooks/useSocketEvent';
import { workerPaymentsRepository } from '../farmerWorkers/repositories';

export function useMyWorkerPayments() {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector((state) => state.farmerWorkerPayments);
  const reload = useCallback(
    () => dispatch(workerPaymentsRepository.readAll()),
    [dispatch],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  useSocketEvent('worker-payment:confirmed', reload);
  useSocketEvent('worker-payments:change', reload);

  return { payments: items, loading: status === 'loading', error, reload };
}
