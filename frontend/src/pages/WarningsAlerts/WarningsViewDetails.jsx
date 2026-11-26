import { useEffect, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import BackButton from '../../components/BackButton/BackButton';
import useSocketEvent from '../../hooks/useSocketEvent';
import { buildFarmWarnings } from './warningData';
import { issuesSlice, resourcesSlice } from '../../features/farmerDashboard/farmerDashboardSlices';
import { selectFarmWeather } from '../../features/farmWeather/weatherSlice';
import './WarningsAlerts.css';
import { goTo } from '../../services/navigation';

function formatDate(isoStr) {
  if (!isoStr) return 'Unknown';
  try {
    return new Date(isoStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Unknown';
  }
}

function formatStatus(status) {
  if (!status) return 'Open';
  const statusMap = {
    'open': 'Open',
    'in-progress': 'In Progress',
    'resolved': 'Resolved',
    'closed': 'Closed',
    'active': 'Active',
  };
  return statusMap[status] || status.charAt(0).toUpperCase() + status.slice(1);
}

function getPriorityIcon(priority) {
  switch (priority) {
    case 'high':
      return (
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
    case 'medium':
      return (
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      );
    default:
      return (
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
  }
}

export default function WarningsViewDetails({ onNavigate, warningId }) {
  const dispatch = useDispatch();
  const issuesState = useSelector((state) => state.farmerIssues);
  const resourcesState = useSelector((state) => state.farmerResources);
  const { localForecast } = useSelector(selectFarmWeather);
  const weatherWarnings = localForecast?.warnings || [];
  const warnings = useMemo(
    () => [...buildFarmWarnings({ issues: issuesState.items, resources: resourcesState.items }), ...weatherWarnings],
    [issuesState.items, resourcesState.items, weatherWarnings],
  );
  const loading = issuesState.status === 'loading' || resourcesState.status === 'loading';
  const loadError = issuesState.error || resourcesState.error;
  const loadWarnings = useCallback(() => {
    dispatch(issuesSlice.fetchItems());
    dispatch(resourcesSlice.fetchItems());
  }, [dispatch]);
  const warning = warnings.find((item) => String(item.id) === String(warningId)) || null;

  useEffect(() => {
    if (issuesState.status === 'idle' || resourcesState.status === 'idle') loadWarnings();
  }, [issuesState.status, loadWarnings, resourcesState.status]);
  useSocketEvent(['issues:change', 'resources:change'], loadWarnings);

  function handleBack() {
    if (onNavigate) {
      onNavigate('warnings-alerts');
    } else {
      goTo('/farmer/warnings');
    }
  }

  function handleTakeAction() {
    if (onNavigate) {
      onNavigate('warnings-take-action', warning?.id);
    } else {
      goTo(`/farmer/warnings/take-action/${warning?.id}`);
    }
  }
  if (!warning) {
    return (
      <div className="warnings-page">
        <header className="warnings-header">
          <BackButton onClick={handleBack} />
          <div className="header-title-group">
            <h1>Warning Details</h1>
          </div>
        </header>
        <div className="details-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <p style={{ color: '#6B7280' }}>
            {loading ? 'Loading warning…' : loadError || 'Warning not found'}
          </p>
          <button className="btn-back-list" onClick={handleBack} style={{ marginTop: '16px' }}>
            Back to Alerts
          </button>
        </div>
      </div>
    );
  }

  const priorityClass = warning.priority;

  // Prefer the real timestamp supplied by the data/API; only fall back to a
  // date calculated relative to today when nothing is available.
  const reportedOn = warning.createdAt;
  const lastUpdated = warning.updatedAt || warning.createdAt;

  return (
    <div className="warnings-page">
      <header className="warnings-header">
        <BackButton onClick={handleBack} />
        <div className="header-title-group">
          {getPriorityIcon(warning.priority)}
          <h1>Warning Details</h1>
        </div>
      </header>

      <div className="details-card" id="detailsCard">
        <div className="details-meta">
          <div className="details-labels">
            <span className={`priority-label ${priorityClass}`}>{warning.priority.toUpperCase()} PRIORITY</span>
            <span className="dot-sep"></span>
            <span className="category-label">{warning.category}</span>
          </div>
          <h2 className="details-title">{warning.title}</h2>
        </div>

        <div className="details-section">
          <h3>Description</h3>
          <p className="details-description">{warning.desc}</p>
        </div>

        <div className="details-section">
          <h3>Issue Information</h3>
          <div className="info-grid">
            <div className="info-item">
              <div className="info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <div className="info-content">
                <span className="info-label">Location</span>
                <span className="info-value">{warning.location || 'Not specified'}</span>
              </div>
            </div>
            <div className="info-item">
              <div className="info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div className="info-content">
                <span className="info-label">Status</span>
                <span className="info-value">{formatStatus(warning.status)}</span>
              </div>
            </div>
            <div className="info-item">
              <div className="info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
              <div className="info-content">
                <span className="info-label">Reported On</span>
                <span className="info-value">{formatDate(reportedOn)}</span>
              </div>
            </div>
            <div className="info-item">
              <div className="info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
              </div>
              <div className="info-content">
                <span className="info-label">Last Updated</span>
                <span className="info-value">{formatDate(lastUpdated)}</span>
              </div>
            </div>
          </div>
        </div>

        {warning.history && warning.history.length > 0 && (
          <div className="details-section" id="historySection">
            <h3>Activity History</h3>
            <div className="history-list" id="detailHistory">
              {warning.history.map((h, index) => (
                <div key={index} className="history-entry">
                  <span className="history-action">{h.action}</span>
                  <span className="history-meta">
                    {h.user ? 'by ' + h.user : ''}
                    {h.date ? ' on ' + new Date(h.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="details-actions">
          <button
            type="button"
            className="btn-take-action"
            id="takeActionBtn"
            onClick={handleTakeAction}
          >
            Take Action
          </button>
          <button className="btn-back-list" id="backToListBtn" onClick={handleBack}>
            Back to Alerts
          </button>
        </div>
      </div>

    </div>
  );
}
