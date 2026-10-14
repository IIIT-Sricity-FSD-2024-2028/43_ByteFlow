import { useCallback, useState } from 'react';
import useAsyncData from '../../hooks/useAsyncData';
import useSocketEvent from '../../hooks/useSocketEvent';
import { createLeave, fetchLeaves } from './api';

const LEAVE_EVENTS = ['leave:change', 'leave:approved', 'leave:rejected'];

export function useLeaves(userId) {
  const loader = useCallback(
    () => (userId ? fetchLeaves(userId) : Promise.resolve([])),
    [userId],
  );
  const { data, loading, error, reload } = useAsyncData(loader, [userId]);

  useSocketEvent(LEAVE_EVENTS, useCallback(() => { reload(); }, [reload]));

  return { leaves: data || [], loading, error, reload };
}

export function useApplyLeave() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const submit = useCallback(async (payload) => {
    setSubmitting(true);
    setError(null);
    try {
      return await createLeave(payload);
    } catch (err) {
      setError(err?.message || 'Could not submit leave request');
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, []);

  return { submit, submitting, error };
}
