import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import useSocketEvent from '../../hooks/useSocketEvent';
import { farmerLeavesRepository } from '../farmerWorkers/repositories';

const LEAVE_EVENTS = ['leave:change', 'leave:approved', 'leave:rejected'];

export function useLeaves(userId) {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector((state) => state.farmerLeaves);
  const reload = useCallback(
    () => (userId ? dispatch(farmerLeavesRepository.readAll({ userId })) : null),
    [dispatch, userId],
  );

  useEffect(() => {
    if (userId) reload();
  }, [userId, reload]);

  useSocketEvent(LEAVE_EVENTS, reload);

  return { leaves: items, loading: status === 'loading', error, reload };
}

export function useApplyLeave() {
  const dispatch = useDispatch();
  const { mutationStatus, mutationError } = useSelector((state) => state.farmerLeaves);

  useEffect(() => {
    dispatch(farmerLeavesRepository.clearMutationState());
  }, [dispatch]);

  const submit = useCallback(
    (payload) => dispatch(farmerLeavesRepository.createOne(payload)).unwrap(),
    [dispatch],
  );

  return {
    submit,
    submitting: mutationStatus === 'saving',
    error: mutationError,
  };
}
