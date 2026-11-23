// Which thunks fill which section.
import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { sectionCleared } from './lifecycle';
import { fetchErrors } from './slices/errorsSlice';
import { fetchSecurityEvents } from './slices/securityEventsSlice';
import { apiMetrics, configuration, health } from './slices/monitorSlices';

const POLL_MS = 10000;

const LOAD = {
  dashboard: [health.fetch, fetchErrors, fetchSecurityEvents, apiMetrics.fetch],
  health: [health.fetch],
  errors: [fetchErrors],
  security: [fetchSecurityEvents],
  api: [apiMetrics.fetch],
  config: [configuration.fetch],
};
const NO_POLLING = ['config'];

const load = (section, arg) => (dispatch) => Promise.all(LOAD[section].map((thunk) => dispatch(thunk(arg))));

/** Mount: load and poll. Unmount: clear that section's state. Returns the Refresh handler. */
export function useSection(section) {
  const dispatch = useDispatch();
  useEffect(() => {
    dispatch(load(section));
    const timer = NO_POLLING.includes(section) ? null : setInterval(() => dispatch(load(section)), POLL_MS);
    return () => {
      if (timer) clearInterval(timer);
      dispatch(sectionCleared(section));
    };
  }, [dispatch, section]);

  return () => dispatch(load(section, { manual: true }));
}
