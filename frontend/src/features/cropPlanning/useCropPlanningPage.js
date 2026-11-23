import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { cropPlanningLifecycle } from './slices';

/** Loads a page's data on open and clears crop-planning state when the page closes. */
export function useCropPlanningPage(load, deps = []) {
  const dispatch = useDispatch();
  useEffect(() => {
    load?.(dispatch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, ...deps]);
  useEffect(() => () => dispatch(cropPlanningLifecycle.dashboardCleared()), [dispatch]);
  return dispatch;
}
