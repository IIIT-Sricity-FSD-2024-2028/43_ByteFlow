import DashboardCard from '../../../components/DashboardCard/DashboardCard';
import InspectionRequestList from '../../../components/InspectionRequestList/InspectionRequestList';

/**
 * Farmer dashboard "Inspection Requests" card. Status survives a refresh
 * because it is always read back from the API, never kept only in component
 * state after submit.
 */
export default function InspectionRequestsCard({ requests = [], state = 'loading', error = null, onRetry }) {
  const rows = Array.isArray(requests) ? requests : [];

  return (
    <div data-testid="farmer-inspection-requests">
      <DashboardCard
        title="Inspection Requests"
        className="inspection-requests-card"
        headerRight={
          <button
            type="button"
            className="inspection-requests-refresh"
            onClick={onRetry}
            disabled={state === 'loading'}
            aria-label="Refresh inspection requests"
          >
            {state === 'loading' ? 'Loading…' : 'Refresh'}
          </button>
        }
      >
        {state === 'loading' && rows.length === 0 ? (
          <p className="inspection-requests-status">Loading inspection requests…</p>
        ) : null}

        {state === 'error' ? (
          <div className="inspection-requests-error" role="alert">
            <p>{error || 'Could not load inspection requests.'}</p>
            <button type="button" onClick={onRetry} disabled={state === 'loading'}>
              Try again
            </button>
          </div>
        ) : null}

        {state !== 'error' && rows.length === 0 && state !== 'loading' ? (
          <p className="inspection-requests-status">No inspection requests yet.</p>
        ) : null}

        <InspectionRequestList requests={rows} compact />
      </DashboardCard>
    </div>
  );
}
