import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { onSocket } from '../../services/socket';
import { liveEvents, taskBoardLifecycle } from './slices';

/**
 * Loads the board, follows live socket events, reloads when someone checks in
 * or out (who can take tasks changes), and clears the board when the page closes.
 */
export function useTaskBoard(load) {
  const dispatch = useDispatch();
  useEffect(() => {
    load(dispatch);
    const off = Object.entries(liveEvents).map(([event, toAction]) => onSocket(event, (payload) => dispatch(toAction(payload))));
    off.push(onSocket('attendance:change', () => load(dispatch)));
    return () => {
      off.forEach((stop) => stop());
      dispatch(taskBoardLifecycle.dashboardCleared());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);
  return dispatch;
}
