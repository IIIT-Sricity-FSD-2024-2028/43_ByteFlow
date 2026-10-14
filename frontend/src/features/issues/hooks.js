import { useCallback, useState } from 'react';
import useAsyncData from '../../hooks/useAsyncData';
import useSocketEvent from '../../hooks/useSocketEvent';
import { fetchIssues, submitIssue } from './api';

export function useMyIssues(userId) {
  const { data, loading, error, reload } = useAsyncData(fetchIssues, []);

  useSocketEvent('issues:change', useCallback(() => { reload(); }, [reload]));

  const issues = (data || []).filter(
    (issue) => Number(issue.reporterId ?? issue.reportedBy) === Number(userId),
  );

  return { issues, loading, error, reload };
}

export function useReportIssue(onSuccess) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const submit = useCallback(
    async (payload) => {
      setSubmitting(true);
      setError(null);
      try {
        const result = await submitIssue(payload);
        await onSuccess?.(result);
        return result;
      } catch (err) {
        setError(err?.message || 'Could not report the issue');
        throw err;
      } finally {
        setSubmitting(false);
      }
    },
    [onSuccess],
  );

  return { submit, submitting, error };
}
