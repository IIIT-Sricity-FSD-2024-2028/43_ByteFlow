export default function SupervisorCard({ status, error, onFindSupervisor, onPayment, onChat, onRetry }) {
  if (error) {
    return (
      <div className="my-supervisor-card" id="mySupervisorCard">
        <div className="my-supervisor-error">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '22px' }}>⚠️</span>
            <div>
              <div style={{ fontWeight: 700, color: '#991B1B', fontSize: '15px' }}>Unable to load supervisor status</div>
              <div style={{ fontSize: '13px', color: '#7F1D1D', marginTop: '2px' }}>
                {error.message || 'Please check your connection and try again.'}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {onRetry ? (
              <button
                className="action-btn"
                type="button"
                onClick={onRetry}
                style={{
                  padding: '8px 16px',
                  fontSize: '13px',
                  background: '#fff',
                  border: '1px solid #CBD5E1',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                ↺ Retry
              </button>
            ) : null}
            <button
              className="my-supervisor-action"
              type="button"
              onClick={onFindSupervisor}
              style={{ padding: '8px 16px', fontSize: '13px' }}
            >
              Find a Supervisor &rarr;
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="my-supervisor-card" id="mySupervisorCard">
        <div className="my-supervisor-loading" id="mySupervisorLoading">
          <div className="my-supervisor-loading-content">
            <div className="spinner" />
            <span>Loading supervisor information…</span>
          </div>
        </div>
      </div>
    );
  }

  const assigned = status.assigned || status.assignedSupervisor;
  const supervisorName = assigned?.supervisorName || assigned?.name || 'Supervisor';
  const initial = (supervisorName || 'S').charAt(0).toUpperCase();

  // State 1: No supervisor requested / assigned
  if (status.state === 'no_supervisor' || (!status.hasRequest && !assigned)) {
    return (
      <div className="my-supervisor-card" id="mySupervisorCard">
        <div className="my-supervisor-row">
          <div className="my-supervisor-avatar neutral">?</div>
          <div className="my-supervisor-info">
            <div className="my-supervisor-title">No supervisor selected yet</div>
            <div className="my-supervisor-sub">Choose a verified supervisor and plan to activate FarmOps features.</div>
          </div>
          <button className="my-supervisor-action" type="button" onClick={onFindSupervisor}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: '6px' }}>
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            Find a Supervisor &rarr;
          </button>
        </div>
      </div>
    );
  }

  // State 2: Request pending
  if (status.state === 'request_pending' || (!assigned && status.hasRequest)) {
    return (
      <div className="my-supervisor-card" id="mySupervisorCard">
        <div className="my-supervisor-row">
          <div className="my-supervisor-avatar amber">⏳</div>
          <div className="my-supervisor-info">
            <div className="my-supervisor-title">
              Supervisor Request Pending <span className="badge badge-pending">Pending Approval</span>
            </div>
            <div className="my-supervisor-sub">Your supervisor request is under review. You'll be notified once approved.</div>
          </div>
          <button className="my-supervisor-action-secondary" type="button" onClick={onFindSupervisor}>
            View Other Supervisors
          </button>
        </div>
      </div>
    );
  }

  // State 3: Payment pending
  if (status.state === 'payment_pending' || (assigned && status.paymentStatus !== 'paid')) {
    return (
      <div className="my-supervisor-card" id="mySupervisorCard">
        <div className="my-supervisor-row">
          <div className="my-supervisor-avatar amber">{initial}</div>
          <div className="my-supervisor-info">
            <div className="my-supervisor-title">
              Supervisor: {supervisorName} <span className="badge badge-pending">Payment Required</span>
            </div>
            <div className="my-supervisor-sub">
              Plan: {assigned?.planTitle || 'Supervision Plan'} — approved. Complete payment to unlock features.
            </div>
          </div>
          <button
            className="my-supervisor-action"
            type="button"
            onClick={onPayment}
            style={{ background: '#00A955', color: '#fff', fontWeight: 600 }}
          >
            💳 Complete Payment
          </button>
        </div>
      </div>
    );
  }

  // State 4: Active / Unlocked
  return (
    <div className="my-supervisor-card" id="mySupervisorCard">
      <div className="my-supervisor-row">
        <div className="my-supervisor-avatar">{initial}</div>
        <div className="my-supervisor-info">
          <div className="my-supervisor-title">
            Supervisor: {supervisorName} <span className="badge badge-active">Active</span>
          </div>
          <div className="my-supervisor-sub">Plan: {assigned?.planTitle || 'Supervision Plan'}</div>
        </div>
        <button className="my-supervisor-action" type="button" onClick={onChat}>
          💬 Chat
        </button>
      </div>
    </div>
  );
}
