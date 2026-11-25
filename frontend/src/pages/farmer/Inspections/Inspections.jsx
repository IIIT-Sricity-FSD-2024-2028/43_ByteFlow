import { useEffect, useState } from 'react';
import BackButton from '../../../components/BackButton/BackButton';
import InspectionRequestList from '../../../components/InspectionRequestList/InspectionRequestList';
import { api, request } from '../../../services/apiClient';

export default function Inspections({ onBack, onNavigate }) {
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  // Request history (pending/accepted/rejected/completed) lives here too so it
  // survives logout/refresh even before a report exists.
  const [requests, setRequests] = useState([]);
  const [requestsState, setRequestsState] = useState('loading');
  const [requestsError, setRequestsError] = useState(null);
  // The plan's monthly farm-visit allowance, shown above the request history.
  const [quota, setQuota] = useState(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getInspections();
      setInspections(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load inspection reports');
    } finally {
      setLoading(false);
    }
  }

  async function loadRequests() {
    setRequestsState('loading');
    setRequestsError(null);
    try {
      const data = await api.getInspectionRequests();
      setRequests(Array.isArray(data) ? data : []);
      setRequestsState('ready');
    } catch (err) {
      setRequestsError(err.message || 'Failed to load your inspection requests');
      setRequestsState('error');
    }
  }

  function reload() {
    load();
    loadRequests();
    loadQuota();
  }

  async function loadQuota() {
    try {
      setQuota(await request('/inspections/requests/quota'));
    } catch {
      // The allowance is informational here; the request form enforces it.
      setQuota(null);
    }
  }

  useEffect(() => {
    loadRequests();
    load();
    loadQuota();
  }, []);

  const back = onBack || (() => (onNavigate ? onNavigate('dashboard') : window.history.back()));
  const showRequests = requestsState === 'loading' || requestsState === 'error' || requests.length > 0;

  return (
    <div className="main-content" data-testid="farmer-inspections-page">
      <header className="page-header">
        <div className="header-left">
          <BackButton onClick={back} />
          <div className="header-title-group">
            <h1 className="page-title">Inspection Reports</h1>
          </div>
        </div>
        <div className="header-actions">
          <button className="action-btn secondary-btn" onClick={reload}>Refresh</button>
        </div>
      </header>

      {showRequests ? (
        <section
          data-testid="farmer-request-history"
          style={{
            border: '1px solid #e2e8f0',
            borderRadius: 10,
            padding: 16,
            margin: '0 24px 20px',
            background: '#fff',
          }}
        >
          <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>Your requests</h2>
          {quota && quota.limit > 0 ? (
            <p
              data-testid="farmer-visit-quota"
              style={{
                margin: '0 0 12px',
                padding: '8px 12px',
                borderRadius: 8,
                fontSize: 13,
                background: quota.remaining > 0 ? '#f0fdf4' : '#fef2f2',
                border: `1px solid ${quota.remaining > 0 ? '#bbf7d0' : '#fca5a5'}`,
                color: quota.remaining > 0 ? '#166534' : '#b91c1c',
              }}
            >
              {quota.remaining > 0
                ? `${quota.remaining} of ${quota.limit} farm visit${quota.limit === 1 ? '' : 's'} left this month on your ${quota.planTitle || 'plan'}.`
                : `All ${quota.limit} farm visit${quota.limit === 1 ? '' : 's'} on your ${quota.planTitle || 'plan'} are used for ${quota.month}. Your allowance resets on ${quota.resetsOn}.`}
            </p>
          ) : null}
          {requestsState === 'loading' && requests.length === 0 ? (
            <p style={{ margin: 0, color: '#64748b' }}>Loading your inspection requests…</p>
          ) : null}
          {requestsState === 'error' ? (
            <div role="alert" style={{ color: '#b91c1c', marginBottom: 8 }}>
              {requestsError}{' '}
              <button type="button" className="action-btn secondary-btn" onClick={loadRequests}>
                Try again
              </button>
            </div>
          ) : null}
          {requestsState === 'ready' && requests.length === 0 ? (
            <p style={{ margin: 0, color: '#64748b' }}>No inspection requests yet.</p>
          ) : null}
          <InspectionRequestList requests={requests} compact />
        </section>
      ) : null}

      {loading && <p style={{ padding: 24 }}>Loading inspection reports...</p>}
      {error && (
        <div className="error-message" role="alert" style={{ margin: 24 }}>
          {error}
        </div>
      )}

      {!loading && !error && inspections.length === 0 && (
        <div className="empty-state" style={{ padding: 32, textAlign: 'center', color: '#64748b' }}>
          <h3>No inspection reports yet</h3>
          <p>Your supervisor's completed inspections for your farm will appear here.</p>
        </div>
      )}

      {!loading && !error && inspections.length > 0 && (
        <div className="inspections-grid" data-testid="farmer-inspections-list">
          {inspections.map((inspection) => (
            <article
              key={inspection.id}
              className="inspection-card"
              data-testid={`inspection-card-${inspection.id}`}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                padding: 16,
                marginBottom: 12,
                background: '#fff',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <h3 style={{ margin: 0 }}>{inspection.farmName || 'Farm inspection'}</h3>
                  <div style={{ color: '#64748b', fontSize: 13 }}>
                    {String(inspection.inspectionDate || '').slice(0, 10)}
                    {inspection.inspectorName ? ` · ${inspection.inspectorName}` : ''}
                    {inspection.inspectionType ? ` · ${inspection.inspectionType}` : ''}
                  </div>
                </div>
                <span
                  style={{
                    alignSelf: 'flex-start',
                    padding: '2px 10px',
                    borderRadius: 999,
                    background: inspection.status === 'completed' ? '#dcfce7' : '#fef3c7',
                    color: inspection.status === 'completed' ? '#166534' : '#92400e',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {String(inspection.status || 'draft').toUpperCase()}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 24, marginTop: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Score</div>
                  <strong data-testid={`inspection-score-${inspection.id}`}>{inspection.score ?? 0}%</strong>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Priority</div>
                  <strong>{inspection.priority || '—'}</strong>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Follow-up</div>
                  <strong>{inspection.followUpRequired === 'yes' ? inspection.followUpDate || 'Yes' : 'No'}</strong>
                </div>
              </div>

              {inspection.observations && (
                <p style={{ marginTop: 12 }}>
                  <strong>Findings:</strong> {inspection.observations}
                </p>
              )}
              {inspection.recommendations && (
                <p>
                  <strong>Recommendations:</strong> {inspection.recommendations}
                </p>
              )}

              {Array.isArray(inspection.attachments) && inspection.attachments.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  {inspection.attachments.map((attachment, index) => (
                    <a
                      key={index}
                      href={attachment.url}
                      target="_blank"
                      rel="noreferrer"
                      data-testid={`inspection-attachment-${inspection.id}-${index}`}
                    >
                      <img
                        src={attachment.url}
                        alt={attachment.originalName || 'Inspection evidence'}
                        style={{
                          width: 84,
                          height: 84,
                          objectFit: 'cover',
                          borderRadius: 8,
                          border: '1px solid #e2e8f0',
                        }}
                      />
                    </a>
                  ))}
                </div>
              )}

              {Array.isArray(inspection.complianceItems) && inspection.complianceItems.length > 0 && (
                <div style={{ marginTop: 8, fontSize: 13 }}>
                  <strong>Compliance:</strong> {inspection.complianceItems.join(', ')}
                </div>
              )}

              <button
                type="button"
                className="action-btn secondary-btn"
                style={{ marginTop: 8 }}
                onClick={() => setSelected(inspection)}
              >
                View full report
              </button>
            </article>
          ))}
        </div>
      )}

      {selected && (
        <div
          className="modal-overlay"
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}
          onClick={() => setSelected(null)}
        >
          <div
            className="modal"
            style={{ background: '#fff', borderRadius: 12, padding: 20, width: 'min(560px, 92vw)', maxHeight: '85vh', overflow: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>{selected.farmName || 'Inspection report'}</h3>
              <button className="modal-close" onClick={() => setSelected(null)}>&times;</button>
            </div>
            <p style={{ color: '#64748b', marginTop: 0 }}>
              {String(selected.inspectionDate || '').slice(0, 10)}
              {' · '}{selected.inspectorName || 'Supervisor'}
              {' · '}{selected.score ?? 0}%
            </p>
            <p><strong>Weather:</strong> {selected.weather || '—'}</p>
            <p><strong>Findings:</strong> {selected.observations || '—'}</p>
            <p><strong>Recommendations:</strong> {selected.recommendations || '—'}</p>
            <p><strong>Follow-up:</strong> {selected.followUpRequired === 'yes' ? selected.followUpDate || 'Required' : 'Not required'}</p>
          </div>
        </div>
      )}
    </div>
  );
}
