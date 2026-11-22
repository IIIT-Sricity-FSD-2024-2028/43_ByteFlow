// Which thunk fills which tab.
import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { sectionCleared } from './lifecycle';
import { fetchVerificationDashboard, fetchVerifications } from './slices/verificationsSlice';
import { fetchSupervisors } from './slices/supervisorsSlice';
import { fetchAuditLogs } from './slices/auditLogsSlice';
import { fetchTickets } from './slices/ticketsSlice';

const POLL_MS = 15000; // faster polling exceeded the API rate limit (100 req/min)

const LOAD = {
  dashboard: fetchVerificationDashboard,
  queue: fetchVerifications,
  supervisors: fetchSupervisors,
  history: fetchAuditLogs,
  support: fetchTickets,
};

/** Re-read the visible tab after a successful write. */
export const refreshActiveSection = () => (dispatch, getState) => {
  const { isOpen, section } = getState().verificationAdmin.ui;
  if (isOpen) dispatch(LOAD[section]());
};

/** Mount: load and poll. Unmount: clear that tab's state. Returns the Refresh handler. */
export function useSection(section) {
  const dispatch = useDispatch();
  useEffect(() => {
    dispatch(LOAD[section]());
    const timer = setInterval(() => dispatch(LOAD[section]()), POLL_MS);
    return () => {
      clearInterval(timer);
      dispatch(sectionCleared(section));
    };
  }, [dispatch, section]);

  return () => dispatch(LOAD[section]({ manual: true }));
}
