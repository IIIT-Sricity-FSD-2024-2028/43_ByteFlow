import { useCallback, useState } from 'react';
import useAsyncData from '../../hooks/useAsyncData';
import useSocketEvent from '../../hooks/useSocketEvent';
import { fetchAttendance, sendCheckIn, sendCheckOut } from './api';
import { getCurrentPositionSafe } from '../../utils/geolocation';

const ATTENDANCE_EVENTS = ['attendance:change', 'checkin:approved', 'checkout:approved', 'attendance:rejected'];

export function useAttendance(userId) {
  const loader = useCallback(
    () => (userId ? fetchAttendance(userId) : Promise.resolve([])),
    [userId],
  );
  const { data, loading, error, reload } = useAsyncData(loader, [userId]);

  useSocketEvent(ATTENDANCE_EVENTS, useCallback(() => { reload(); }, [reload]));

  return { records: data || [], loading, error, reload };
}

export function useCheckInOut(userId, onSuccess) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(
    async (action) => {
      setSubmitting(true);
      setError(null);
      try {
        let payload = {};
        if (action === 'in') {
          const geo = await getCurrentPositionSafe();
          payload = {
            location: geo.location || undefined,
            locationError: geo.location ? undefined : geo.error,
          };
        }
        const result = action === 'in' ? await sendCheckIn(userId, payload) : await sendCheckOut();
        await onSuccess?.(result, action);
        return result;
      } catch (err) {
        setError(err?.message || 'Attendance action failed');
        throw err;
      } finally {
        setSubmitting(false);
      }
    },
    [userId, onSuccess],
  );

  return {
    checkIn: useCallback(() => run('in'), [run]),
    checkOut: useCallback(() => run('out'), [run]),
    submitting,
    error,
  };
}
