// Which thunks fill which section, and refetching when filters change.
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { sectionCleared } from './lifecycle';
import { selectUi } from './selectors';
import { fetchSystemErrors } from './slices/systemErrorsSlice';
import { fetchIncidents } from './slices/incidentsSlice';
import { fetchAlerts } from './slices/alertsSlice';
import { health, overview } from './slices/monitorSlices';
import { showToast } from './slices/uiSlice';

const SEARCH_DELAY_MS = 300; // typing in a search box should not send a request per key

const LOAD = {
  overview: (_, manual) => [
    overview.fetch({ manual }),
    fetchIncidents({ status: 'OPEN', limit: 5 }, manual),
    fetchAlerts({ status: 'OPEN', limit: 5 }, manual),
    fetchSystemErrors({}, manual),
  ],
  incidents: (filters, manual) => [fetchIncidents(filters, manual)],
  errors: (filters, manual) => [fetchSystemErrors(filters, manual)],
  alerts: ({ search, ...rest }, manual) => [fetchAlerts(rest, manual)], // search is applied to loaded rows
  'system-health': (_, manual) => [health.fetch({ manual })],
};

const load = (section, filters, manual) => (dispatch) =>
  Promise.all(LOAD[section](filters || {}, manual).map((thunk) => dispatch(thunk)));

/** The visible section, re-read after a successful change. */
export const refreshActiveSection = () => (dispatch, getState) => {
  const { isOpen, section, filters } = selectUi(getState());
  if (isOpen) dispatch(load(section, filters[section]));
};

/** Load on mount and whenever filters change; clear on unmount. Returns the Refresh handler. */
export function useSection(section) {
  const dispatch = useDispatch();
  const filters = useSelector(selectUi).filters[section];
  const filterKey = JSON.stringify(filters || {});

  useEffect(() => {
    const timer = setTimeout(() => dispatch(load(section, JSON.parse(filterKey))), filters ? SEARCH_DELAY_MS : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, section, filterKey]);

  useEffect(() => () => {
    dispatch(sectionCleared(section));
  }, [dispatch, section]);

  return async () => {
    const results = await dispatch(load(section, filters, true));
    const failed = results.some((result) => result.error);
    dispatch(showToast(failed ? { message: 'Refresh failed', type: 'error' } : { message: 'Data refreshed', type: 'success' }));
  };
}
