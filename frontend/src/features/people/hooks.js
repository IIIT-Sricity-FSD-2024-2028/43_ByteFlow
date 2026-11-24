import { useCallback, useState } from 'react';
import useAsyncData from '../../hooks/useAsyncData';
import {
  fetchFarmers,
  fetchWorkerInvitations,
  fetchWorkerRequests,
  leaveFarmer,
  respondToInvitation,
  sendFarmerRequest,
} from './api';

export function useFarmers() {
  const { data, loading, error, reload } = useAsyncData(fetchFarmers, []);
  return { farmers: data || [], loading, error, reload };
}

export function useWorkerRequests() {
  const loader = useCallback(async () => {
    const [requests, invitations] = await Promise.all([fetchWorkerRequests(), fetchWorkerInvitations()]);
    return { requests: requests || [], invitations: invitations || [] };
  }, []);
  const { data, loading, error, reload } = useAsyncData(loader, []);

  return {
    requests: data?.requests || [],
    invitations: data?.invitations || [],
    loading,
    error,
    reload,
  };
}

export function useFarmerLinking(onDone) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(
    async (action, ...args) => {
      setSubmitting(true);
      setError(null);
      try {
        const result =
          action === 'request'
            ? await sendFarmerRequest(args[0])
            : action === 'leave'
              ? await leaveFarmer(args[0])
              : await respondToInvitation(...args);
        await onDone?.(result, action);
        return result;
      } catch (err) {
        setError(err?.message || 'Action failed');
        throw err;
      } finally {
        setSubmitting(false);
      }
    },
    [onDone],
  );

  return {
    requestFarmer: useCallback((farmerId) => run('request', farmerId), [run]),
    leaveFarmer: useCallback((farmerId) => run('leave', farmerId), [run]),
    respond: useCallback((requestId, status, reason) => run('respond', requestId, status, reason), [run]),
    submitting,
    error,
  };
}
