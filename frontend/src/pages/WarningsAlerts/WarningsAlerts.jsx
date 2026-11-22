import { useEffect, useMemo, useCallback, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import useSocketEvent from '../../hooks/useSocketEvent';
import { buildFarmWarnings } from './warningData';
import {
  fetchFarmerAttendanceLocation,
  issuesSlice,
  resourcesSlice,
  warningsPageSlice,
} from '../../features/farmerDashboard/farmerDashboardSlices';
import FarmerWarningBanner from '../../features/farmWeather/FarmerWarningBanner';
import { fetchFarmWeather } from './weatherWarnings';
import './WarningsAlerts.css';

export default function WarningsAlerts({ onNavigate }) {
  const dispatch = useDispatch();

  // All backend data comes from the Redux store via useSelector.
  const issuesState = useSelector((state) => state.farmerIssues);
  const resourcesState = useSelector((state) => state.farmerResources);
  const warningsPageState = useSelector((state) => state.farmerWarningsPage);
  const farmLocationState = useSelector((state) => state.farmerAttendanceLocation);

  const issues = issuesState.items;
  const resources = resourcesState.items;

  const completedWarningIds = warningsPageState.completedWarningIds;
  const activeFilter = warningsPageState.activeFilter;
  const [weatherWarnings, setWeatherWarnings] = useState([]);
  const [weatherStatus, setWeatherStatus] = useState('idle');
  const [weatherError, setWeatherError] = useState(null);
  const [weatherUpdatedAt, setWeatherUpdatedAt] = useState(null);
  const [weatherRefreshKey, setWeatherRefreshKey] = useState(0);

  const loading = issuesState.status === 'loading' || resourcesState.status === 'loading';
  const loadError = issuesState.error || resourcesState.error;

  // Toast is transient UI feedback (not server data), kept in local component state.
  const [toast, setToast] = useState(null);

  const loadWarnings = useCallback(() => {
    dispatch(issuesSlice.fetchItems());
    dispatch(resourcesSlice.fetchItems());
  }, [dispatch]);

  useEffect(() => {
    loadWarnings();
    return () => dispatch(warningsPageSlice.resetView());
  }, [dispatch, loadWarnings]);

  useEffect(() => {
    if (farmLocationState.status === 'idle') {
      dispatch(fetchFarmerAttendanceLocation());
    }
  }, [dispatch, farmLocationState.status]);

  useSocketEvent(['issues:change', 'resources:change'], loadWarnings);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function refreshWeather() {
      if (!farmLocationState.location?.configured || !farmLocationState.location?.location) {
        setWeatherWarnings([]);
        setWeatherStatus(
          farmLocationState.status === 'loading'
            ? 'loading'
            : farmLocationState.status === 'error'
              ? 'location-error'
              : 'unconfigured',
        );
        setWeatherError(null);
        return;
      }
      setWeatherStatus('loading');
      setWeatherError(null);
      try {
        const result = await fetchFarmWeather(
          farmLocationState.location.location,
          controller.signal,
        );
        if (!active) return;
        setWeatherWarnings(result.warnings);
        setWeatherUpdatedAt(result.updatedAt);
        setWeatherStatus('ready');
      } catch (error) {
        if (!active || error.name === 'AbortError') return;
        setWeatherError(error.message || 'Could not load local weather advisories.');
        setWeatherStatus('error');
      }
    }

    refreshWeather();
    const interval = window.setInterval(refreshWeather, 30 * 60 * 1000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(interval);
    };
  }, [farmLocationState.location, farmLocationState.status, weatherRefreshKey]);

  // Build warnings from Redux-backed issues/resources data.
  const warnings = useMemo(
    () => [...buildFarmWarnings({ issues, resources }), ...weatherWarnings]
      .sort((a, b) => ({ high: 0, medium: 1, low: 2 }[a.priority] ?? 3)
        - ({ high: 0, medium: 1, low: 2 }[b.priority] ?? 3)),
    [issues, resources, weatherWarnings],
  );

  // Hide warnings whose stable ID has been completed in Redux.
  const activeWarnings = useMemo(
    () => warnings.filter((w) => !completedWarningIds.includes(w.id)),
    [warnings, completedWarningIds]
  );

  const filteredWarnings = useMemo(() => {
    if (!activeFilter) return activeWarnings;
    return activeWarnings.filter((w) => w.priority === activeFilter);
  }, [activeWarnings, activeFilter]);

  const summaryCounts = useMemo(() => {
    const counts = { high: 0, medium: 0, low: 0 };
    activeWarnings.forEach((w) => {
      if (counts[w.priority] !== undefined) counts[w.priority]++;
    });
    return counts;
  }, [activeWarnings]);

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }

  function handleBack() {
    if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      window.location.href = '/farmer/dashboard';
    }
  }

  function handleSummaryClick(priority) {
    dispatch(warningsPageSlice.setActiveFilter(activeFilter === priority ? null : priority));
  }

  function handleViewDetails(warning) {
    if (onNavigate) {
      onNavigate('warnings-view-details', warning.id);
    } else {
      window.location.href = `/farmer/warnings/view-details/${warning.id}`;
    }
  }

  async function handleDismiss(warning) {
    if (warning.source === 'weather') return;
    if (warning.source === 'issue') {
      try {
        await dispatch(
          issuesSlice.updateItem({
            id: warning.sourceId,
            changes: { status: 'resolved' },
          })
        ).unwrap();
        showToast('Issue marked as resolved.', 'success');
      } catch (error) {
        showToast(error?.message || (typeof error === 'string' ? error : 'Could not resolve this issue.'), 'error');
      }
      return;
    }
    // Resource warnings have no server-side dismissal endpoint, so keep the acknowledgement in Redux.
    dispatch(warningsPageSlice.toggleCompletedWarning(warning.id));
    showToast('Alert dismissed.', 'success');
  }

  function getPriorityIcon(priority) {
    switch (priority) {
      case 'high':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        );
      case 'medium':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        );
      case 'low':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        );
      default:
        return null;
    }
  }

  function WarningCard({ warning }) {
    const isCleared = warning.status === 'resolved';
    const isWeather = warning.source === 'weather';

    return (
      <div className={`warning-card ${isCleared ? 'cleared' : ''}`} data-priority={warning.priority}>
        <div className="warning-card-body">
          <div className="warning-meta">
            <div className="warning-labels">
              <span className={`priority-label ${warning.priority}`}>{warning.priority.toUpperCase()} PRIORITY</span>
              <span className="dot-sep"></span>
              <span className="category-label">{warning.category}</span>
            </div>
            <h3 className="warning-title">{warning.title}</h3>
            <div className="warning-details">
              <div className="detail-row">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>{warning.desc}</span>
              </div>
            </div>
          </div>
          {!isCleared && !isWeather && (
            <div className="warning-actions">
              <button
                className="btn-view-details"
                title="View details of the warning"
                onClick={() => handleViewDetails(warning)}
              >
                View Details
              </button>
              <button
                className="btn-complete"
                title="Mark as completed"
                onClick={() => handleDismiss(warning)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Completed
              </button>
            </div>
          )}
          {isWeather && (
            <div className="weather-advisory-note">
              Forecast-based advisory. Conditions can change; check local official alerts.
            </div>
          )}
          {isCleared && (
            <div className="warning-cleared-label">Cleared</div>
          )}
        </div>
      </div>
    );
  }

  function SummaryCard({ priority, count, label, isActive, onClick }) {
    const cardClass = `summary-card ${priority} ${isActive ? 'active' : ''}`;
    return (
      <div
        className={cardClass}
        data-priority={priority}
        role="button"
        tabIndex={0}
        onClick={() => onClick(priority)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(priority); } }}
      >
        <div className="summary-top">
          <span className="summary-label">{label}</span>
          {getPriorityIcon(priority)}
        </div>
        <span className="summary-count">{count}</span>
      </div>
    );
  }

  return (
    <div className="warnings-page">
      <header className="warnings-header">
        <button className="top-back-button" onClick={handleBack}>
  ← 
</button>
        <div className="header-title-group">
          <h1>Warnings & Alerts</h1>
        </div>
      </header>

      <FarmerWarningBanner />

      <div className="summary-section">
        <SummaryCard
          priority="high"
          count={summaryCounts.high}
          label="High Priority"
          isActive={activeFilter === 'high'}
          onClick={handleSummaryClick}
        />
        <SummaryCard
          priority="medium"
          count={summaryCounts.medium}
          label="Medium Priority"
          isActive={activeFilter === 'medium'}
          onClick={handleSummaryClick}
        />
        <SummaryCard
          priority="low"
          count={summaryCounts.low}
          label="Low Priority"
          isActive={activeFilter === 'low'}
          onClick={handleSummaryClick}
        />
      </div>

      <div className="active-warnings-heading">
        <div className="warnings-title-row">
          <h2>Active Warnings</h2>
          <div className="weather-status">
            <span className="weather-status-text">
              {weatherStatus === 'loading'
                ? 'Loading local weather…'
                : weatherStatus === 'unconfigured'
                  ? 'Set farm location for weather alerts'
                  : weatherStatus === 'location-error'
                    ? 'Could not load farm location'
                  : weatherStatus === 'error'
                    ? 'Weather unavailable'
                    : `Farm-area forecast (approx.)${weatherUpdatedAt ? ` · updated ${new Date(weatherUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}`}
            </span>
            {weatherStatus === 'unconfigured' ? (
              <button
                type="button"
                className="weather-location-button"
                title="Configure farm location"
                onClick={() => window.location.assign('/farmer/settings')}
              >
                Set location
              </button>
            ) : weatherStatus === 'location-error' ? (
              <button
                type="button"
                className="weather-location-button"
                onClick={() => dispatch(fetchFarmerAttendanceLocation())}
              >
                Retry
              </button>
            ) : (
            <button className="weather-refresh" onClick={() => {
              loadWarnings();
              if (farmLocationState.status === 'error') dispatch(fetchFarmerAttendanceLocation());
              else setWeatherRefreshKey((key) => key + 1);
            }} title="Refresh farm alerts" disabled={loading || weatherStatus === 'loading'}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 4v6h-6" />
                <path d="M1 20v-6h6" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
            </button>
            )}
          </div>
        </div>
      </div>

      {(weatherError || (weatherStatus === 'location-error' && farmLocationState.error)) && (
        <div className="weather-error" role="status">
          {weatherError || farmLocationState.error}
        </div>
      )}

      {weatherStatus === 'ready' && weatherWarnings.length === 0 && (
        <div className="weather-clear" role="status">
          No weather risks detected in the next 3 days for the approximate farm area.
        </div>
      )}

      <div className="warnings-grid">
        {loading ? (
          <div className="no-warnings"><p>Loading farm alerts…</p></div>
        ) : loadError && filteredWarnings.length === 0 ? (
          <div className="no-warnings"><p>{loadError}</p><button className="btn-view-details" onClick={loadWarnings}>Retry</button></div>
        ) : filteredWarnings.length === 0 ? (
          <div className="no-warnings">
            <p>
              {weatherStatus === 'ready'
                ? 'No active warnings right now. No forecast risks were detected for the approximate farm area.'
                : 'No active farm issue or resource warnings. Weather advisories are not currently available.'}
            </p>
          </div>
        ) : (
          filteredWarnings.map(warning => (
            <WarningCard key={warning.id} warning={warning} />
          ))
        )}
      </div>

<div className="bottom-back">
  <button className="back-button" onClick={handleBack}>
    ← Back to Dashboard
  </button>
</div>

      {toast && (
        <div className={`notification-toast notification-${toast.type}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
