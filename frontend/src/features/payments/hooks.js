import useAsyncData from '../../hooks/useAsyncData';
import { fetchMyWorkerPayments } from './api';

export function useMyWorkerPayments() {
  const { data, loading, error, reload } = useAsyncData(fetchMyWorkerPayments, []);
  return { payments: data || [], loading, error, reload };
}
