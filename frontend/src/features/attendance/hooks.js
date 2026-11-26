import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import useSocketEvent from '../../hooks/useSocketEvent';
import { farmerAttendanceRepository } from '../farmerWorkers/repositories';
import { getCurrentPositionSafe } from '../../utils/geolocation';

const ATTENDANCE_EVENTS = ['attendance:change', 'checkin:approved', 'checkout:approved', 'attendance:rejected'];

export function useAttendance(userId) {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector((state) => state.farmerAttendance);
  const reload = useCallback(
    () => (userId ? dispatch(farmerAttendanceRepository.readAll({ userId })) : null),
    [dispatch, userId],
  );

  useEffect(() => {
    if (userId) reload();
  }, [userId, reload]);

  useSocketEvent(ATTENDANCE_EVENTS, reload);

  return { records: items, loading: status === 'loading', error, reload };
}

export function useCheckInOut(userId, onSuccess) {
  const dispatch = useDispatch();
  const { mutationStatus, mutationError } = useSelector((state) => state.farmerAttendance);
  const run = useCallback(
    async (action) => {
      try {
        let payload = {};
        if (action === 'in') {
          const geo = await getCurrentPositionSafe();
          payload = {
            location: geo.location || undefined,
            locationError: geo.location ? undefined : geo.error,
          };
        }
        const result = action === 'in'
          ? await dispatch(farmerAttendanceRepository.createOne({ userId, payload })).unwrap()
          : await dispatch(farmerAttendanceRepository.updateOne({ userId })).unwrap();
        await onSuccess?.(result, action);
        return result;
      } catch (error) {
        throw new Error(typeof error === 'string' ? error : error?.message || 'Attendance action failed');
      }
    },
    [dispatch, onSuccess, userId],
  );

  return {
    checkIn: useCallback(() => run('in'), [run]),
    checkOut: useCallback(() => run('out'), [run]),
    submitting: mutationStatus === 'saving',
    error: mutationError,
  };
}
