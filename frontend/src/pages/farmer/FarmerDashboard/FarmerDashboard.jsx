import React, { useState, useEffect } from 'react';
import api from '../../../services/apiClient';
import { buildFallbackWarnings } from '../../WarningsAlerts/warningFallback';
import { loadCompletedWarningIds } from '../../WarningsAlerts/completedWarnings';
import './FarmerDashboard.css';

export default function FarmerDashboard({ onNavigate }) {
  const [userName, setUserName] = useState('Farmer');
  const [stats, setStats] = useState({ activeTasks: 0, workers: 0, highAlerts: 0, totalAlerts: 0 });
  const [supervisorStatus, setSupervisorStatus] = useState(null);
  const [crops, setCrops] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [lockNotice, setLockNotice] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [inspectionRequests, setInspectionRequests] = useState([]);

  // Form state for inspection modal
  const [requestType, setRequestType] = useState('inspection');
  const [requestMessage, setRequestMessage] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [farmName, setFarmName] = useState('');

  useEffect(() => {
    const storedName = localStorage.getItem('userName') || 'Farmer';
    setUserName(storedName);

    const loadData = async () => {
      try {
        const farmerId = Number(localStorage.getItem('userId')) || 1;
        const [cropsRes, tasksRes, usersRes, statusRes, suggestionsRes, inspectionsRes] = await Promise.allSettled([
          api.getCrops(),
          api.getTasks(),
          api.getUsers(),
          api.getMySupervisionStatus(),
          api.getSuggestionsByFarmer(farmerId),
          api.getInspectionRequests(),
        ]);
        const value = (r) => (r.status === 'fulfilled' ? r.value : null);
        const cropsData = value(cropsRes) || [];
        const tasksData = value(tasksRes) || [];
        const usersData = value(usersRes) || [];
        const statusData = value(statusRes);
        const suggestionsData = value(suggestionsRes) || [];

        setCrops(cropsData);
        setSupervisorStatus(statusData);
        setSuggestions(suggestionsData);
        setInspectionRequests(value(inspectionsRes) || []);

        // Surface the onboarding lock (403 from FarmerOnboardingGuard) instead of
        // letting one rejected call blank the whole dashboard silently.
        // The authoritative signal is /supervisions/my-status (`locked` + message);
        // the 403-message scan stays as a fallback for other error shapes.
        const failures = [cropsRes, tasksRes, usersRes, statusRes, suggestionsRes, inspectionsRes].filter(
          (r) => r.status === 'rejected',
        );
        const statusLocked = !!(statusData && statusData.locked);
        const lockMessage =
          (statusLocked
            ? statusData.message || 'Complete the required onboarding steps to unlock your dashboard.'
            : null) ||
          failures
            .map((r) => r.reason?.message || '')
            .find((m) => /supervisor|profile|payment/i.test(m));
        setLockNotice(lockMessage || null);
        // Exclude expected onboarding lock failures (403 from FarmerOnboardingGuard)
        // so they don't produce a generic "Some dashboard data could not be loaded." error.
        const nonOnboardingFailures = failures.filter(
          (r) => !/supervisor|profile|payment|forbidden/i.test(r.reason?.message || ''),
        );
        setLoadError(lockMessage || nonOnboardingFailures.length === 0 ? null : 'Some dashboard data could not be loaded.');

        const activeTasksCount = (tasksData || []).filter(t => t.status !== 'completed').length;
        const workersCount = (usersData || []).filter(u => u.role === 'Worker').length;

        // Single source of truth for both the summary counters and the Warnings
        // card: the same fallback warnings the Warnings & Alerts page renders,
        // minus any the farmer has completed (persisted in localStorage).
        const completedWarningIds = loadCompletedWarningIds();
        const activeWarnings = buildFallbackWarnings().filter(
          (w) => !completedWarningIds.includes(w.id),
        );
        const highAlertsCount = activeWarnings.filter((w) => w.priority === 'high').length;

        setWarnings(activeWarnings);

        setStats({
          activeTasks: activeTasksCount,
          workers: workersCount,
          highAlerts: highAlertsCount,
          totalAlerts: activeWarnings.length,
        });

        // Set realistic reminders based on crops
        setReminders([
          { id: 1, title: 'Irrigation cycle for Wheat (Field 2)', time: 'Today at 04:00 PM', priority: 'high' },
          { id: 2, title: 'Check mulch moisture in Tomato plot', time: 'Tomorrow morning', priority: 'medium' },
          { id: 3, title: 'Weekly wage settlement verification', time: 'Friday 05:00 PM', priority: 'medium' },
        ]);
      } catch (err) {
        console.error('Error loading dashboard data:', err);
      }
    };

    loadData();
  }, []);

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.requestInspection({
        requestType,
        message: requestMessage,
        preferredDate,
        farmName,
      });
      alert('Inspection request submitted successfully!');
      setShowRequestModal(false);
      setRequestMessage('');
      setPreferredDate('');
      setFarmName('');
      // Refresh the status list so the new request is immediately visible.
      try {
        setInspectionRequests((await api.getInspectionRequests()) || []);
      } catch {
        /* list refreshes on next load */
      }
    } catch (err) {
      alert(err?.message || 'Failed to submit request.');
    }
  };

  // V0 parity: locked farmers get the lock notice instead of the request form.
  const handleRequestInspectionClick = () => {
    if (lockNotice) {
      alert(lockNotice);
      return;
    }
    setShowRequestModal(true);
  };

  return (
    <div className="farmer-dashboard-root">
      <div className="dashboard-wrapper">
        {/* Header */}
        <header className="main-header">
          <div className="header-left">
            <img src="/assets/farmer/logo.png" alt="ByteFlow Logo" className="header-logo" />
            <div className="header-title-group">
              <h1>Farmer Dashboard</h1>
              <p>Welcome back, {userName}!</p>
            </div>
          </div>
          <div className="header-actions">
            <button
              className="action-btn add-crop-btn"
              onClick={() => onNavigate && onNavigate('crop-planning')}
            >
              <img src="/assets/farmer/add.png" alt="Add" className="btn-icon-img" />
              Add Crop
            </button>
            <button
              className="action-btn alert-btn"
              onClick={() => onNavigate && onNavigate('warnings-alerts')}
            >
              Alerts
              <span className="alerts-badge">{stats.totalAlerts}</span>
            </button>
            <button
              className="icon-btn"
              title="Supervisor Chat / Advisory"
              onClick={() => onNavigate && onNavigate('chat-with-supervisor')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </button>
            <button
              className="icon-btn"
              title="Find / Manage Supervisor"
              onClick={() => onNavigate && onNavigate('find-supervisor')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <line x1="20" y1="8" x2="20" y2="14" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
            </button>
            <button
              className="icon-btn"
              title="Profile Settings"
              onClick={() => onNavigate && onNavigate('settings')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="main-content">
          {/* Supervisor Card */}
          <div className="my-supervisor-card">
            {supervisorStatus?.assigned ? (
              <div className="my-supervisor-row">
                <div className="my-supervisor-left">
                  <div className="my-supervisor-avatar green">
                    {(supervisorStatus.assigned.supervisorName || 'S')[0]}
                  </div>
                  <div className="my-supervisor-info">
                    <div className="my-supervisor-title">
                      Assigned Supervisor: {supervisorStatus.assigned.supervisorName}
                    </div>
                    <div className="my-supervisor-sub">
                      Plan: {supervisorStatus.assigned.planName || 'Comprehensive Farm Advisory'} • Verified Expert
                    </div>
                  </div>
                </div>
                <button
                  className="my-supervisor-action"
                  onClick={() => onNavigate && onNavigate('my-supervision-plans')}
                >
                  Supervisor Details &rarr;
                </button>
              </div>
            ) : (
              <div className="my-supervisor-row">
                <div className="my-supervisor-left">
                  <div className="my-supervisor-avatar neutral">?</div>
                  <div className="my-supervisor-info">
                    <div className="my-supervisor-title">No supervisor assigned yet</div>
                    <div className="my-supervisor-sub">
                      Discover certified agricultural experts to guide your crop cycles and maximize yield.
                    </div>
                  </div>
                </div>
                <button
                  className="my-supervisor-action"
                  onClick={() => onNavigate && onNavigate('find-supervisor')}
                >
                  Find a Supervisor &rarr;
                </button>
              </div>
            )}
          </div>

          {lockNotice && (
            <div className="lock-notice" role="alert">
              <span className="lock-notice-text">{lockNotice}</span>
              <button
                className="lock-notice-action"
                onClick={() => {
                  if (supervisorStatus?.state === 'profile_incomplete' || /profile/i.test(lockNotice)) {
                    onNavigate && onNavigate('complete-profile');
                  } else if (supervisorStatus?.state === 'payment_pending' || /payment/i.test(lockNotice)) {
                    onNavigate && onNavigate('payment');
                  } else {
                    onNavigate && onNavigate('find-supervisor');
                  }
                }}
              >
                {supervisorStatus?.state === 'profile_incomplete' || /profile/i.test(lockNotice)
                  ? 'Complete Farmer Profile'
                  : supervisorStatus?.state === 'payment_pending' || /payment/i.test(lockNotice)
                  ? 'Complete Payment'
                  : 'Set up Supervisor & Plan'}
              </button>
            </div>
          )}

          {loadError && (
            <div className="error-banner" role="alert">
              {loadError}
              <button
                type="button"
                className="btn-secondary btn-small"
                style={{ marginLeft: 12 }}
                onClick={() => window.location.reload()}
              >
                Retry
              </button>
            </div>
          )}

          {/* Stats Row */}
          <div className="stats-row">
            <div className="stat-card gradient-green">
              <img src="/assets/farmer/Tasks.png" alt="Tasks" />
              <div className="stat-content">
                <span className="stat-label">Active Tasks</span>
                <span className="stat-value">{stats.activeTasks}</span>
              </div>
            </div>
            <div className="stat-card gradient-blue">
              <img src="/assets/farmer/people.png" alt="Workers" />
              <div className="stat-content">
                <span className="stat-label">Workers</span>
                <span className="stat-value">{stats.workers}</span>
              </div>
            </div>
            <div className="stat-card gradient-red">
              <img src="/assets/farmer/warnings.png" alt="Alerts" />
              <div className="stat-content">
                <span className="stat-label">High Alerts</span>
                <span className="stat-value">{stats.highAlerts}</span>
              </div>
            </div>
          </div>

          {/* Horizontal Cards Row */}
          <div className="cards-row">
            {/* Reminders Card */}
            <div className="card reminders-card">
              <div className="card-header">
                <h3 className="card-title">Reminders</h3>
              </div>
              <div className="reminders-list">
                {reminders.map((r) => (
                  <div key={r.id} className="reminder-item">
                    <div className="reminder-content">
                      <div className="reminder-title">{r.title}</div>
                      <div className="reminder-time">{r.time}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Warnings Card */}
            <div className="card warnings-card">
              <div className="card-header">
                <h3 className="card-title">Warnings</h3>
              </div>
              <div className="warnings-list">
                {warnings.map((w) => (
                  <div
                    key={w.id}
                    className="warning-item"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onNavigate && onNavigate('warnings-alerts')}
                  >
                    <div>
                      <div className="warning-title">{w.title}</div>
                      <div className="warning-desc">{w.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Current Crops Card */}
            <div className="card crops-card">
              <div className="card-header">
                <h3 className="card-title">Current Crops</h3>
              </div>
              <div className="crops-list">
                {crops.length === 0 ? (
                  <p style={{ fontSize: '13px', color: '#6B7280' }}>No active crops found.</p>
                ) : (
                  crops.slice(0, 3).map((crop) => (
                    <div
                      key={crop.id}
                      className="crop-item"
                      onClick={() => onNavigate && onNavigate('crop-timeline')}
                    >
                      <span className="crop-item-icon">
                        {crop.name === 'Wheat' ? '🌾' : crop.name === 'Rice' ? '🍚' : '🌱'}
                      </span>
                      <div>
                        <div className="crop-name">{crop.name}</div>
                        <div className="crop-info">{crop.area} acres • {crop.status}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Suggestions Card */}
            <div className="card suggestions-card">
              <div className="card-header">
                <h3 className="card-title">Supervisor Suggestions</h3>
              </div>
              <div className="suggestions-list">
                {suggestions.length === 0 ? (
                  <p style={{ fontSize: '13px', color: '#6B7280' }}>No pending suggestions.</p>
                ) : (
                  suggestions.map((s) => (
                    <div key={s.id} className="suggestion-item">
                      <strong>{s.title}</strong>
                      <p style={{ margin: 0, color: '#4B5563' }}>{s.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Sticky Action Cards Row 1 */}
          <div className="action-cards-row">
            <div className="action-card">
              <div className="action-header">
                <img src="/assets/farmer/leaf.png" alt="Crop Planning" />
                <div className="action-title-group">
                  <h4>Crop Planning</h4>
                  <p>Plan and manage crop cycles</p>
                </div>
              </div>
              <button
                className="action-button"
                onClick={() => onNavigate && onNavigate('crop-planning')}
              >
                Manage Crops
              </button>
            </div>

            <div className="action-card">
              <div className="action-header">
                <img src="/assets/farmer/worker.png" alt="Worker Management" />
                <div className="action-title-group">
                  <h4>Worker Management</h4>
                  <p>Manage your farm workforce and details</p>
                </div>
              </div>
              <button
                className="action-button"
                onClick={() => onNavigate && onNavigate('worker-management-farmer')}
              >
                Manage Workers
              </button>
            </div>

            <div className="action-card">
              <div className="action-header">
                <img src="/assets/farmer/timeline.png" alt="Activity Timeline" />
                <div className="action-title-group">
                  <h4>Activity Timeline</h4>
                  <p>Track all farm activities</p>
                </div>
              </div>
              <button
                className="action-button"
                onClick={() => onNavigate && onNavigate('crop-timeline')}
              >
                View Timeline
              </button>
            </div>
          </div>

          {/* Sticky Action Cards Row 2 — matches the Vanilla grid's second row */}
          <div className="action-cards-row">
            <div className="action-card">
              <div className="action-header">
                <img src="/assets/farmer/resource.png" alt="Resources" />
                <div className="action-title-group">
                  <h4>Resource Management</h4>
                  <p>Seeds, fertilizers, pesticides and farm stock</p>
                </div>
              </div>
              <button
                className="action-button"
                onClick={() => onNavigate && onNavigate('resource-management')}
              >
                Manage Resources
              </button>
            </div>

            <div className="action-card">
              <div className="action-header">
                <img src="/assets/farmer/rupee.png" alt="Finance" />
                <div className="action-title-group">
                  <h4>Financial Management</h4>
                  <p>Track expenses, wages, and income</p>
                </div>
              </div>
              <button
                className="action-button"
                onClick={() => onNavigate && onNavigate('finance')}
              >
                View Finances
              </button>
            </div>

            <div className="action-card">
              <div className="action-header">
                <img src="/assets/farmer/Reports.png" alt="Reports" />
                <div className="action-title-group">
                  <h4>Reports &amp; Analytics</h4>
                  <p>Review farm performance and activity reports</p>
                </div>
              </div>
              <button
                className="action-button"
                onClick={() => onNavigate && onNavigate('analytics')}
              >
                View Reports
              </button>
            </div>
          </div>

          {/* Inspection requests status — closes the loop with the supervisor's
              response so farmers can see pending/accepted without leaving the page. */}
          {inspectionRequests.length > 0 && (
            <div className="inspection-requests-card">
              <h4>Inspection Requests</h4>
              <ul>
                {inspectionRequests.slice(0, 5).map((r) => (
                  <li key={r.id}>
                    <span className="ir-type">
                      {r.requestType === 'overview' ? 'Seasonal Overview' : 'Field Inspection'}
                    </span>
                    {r.preferredDate && <span className="ir-date">· {String(r.preferredDate).slice(0, 10)}</span>}
                    <span className={`ir-status ir-${r.status || 'pending'}`}>
                      {String(r.status || 'pending').toUpperCase()}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Quick Actions Footer — restored to the Vanilla farmer dashboard's
              bottom navigation. Wages is intentionally omitted: the React app
              merged farmer-wages-management into Financial Management, so a
              Wages entry would duplicate the FM card's target. */}
          <div className="quick-actions">
            <button className="quick-action-btn" onClick={() => onNavigate && onNavigate('tasks')}>
              <img src="/assets/farmer/Tasks.png" alt="Tasks" />
              Tasks
            </button>
            <button className="quick-action-btn" onClick={() => onNavigate && onNavigate('attendance')}>
              <img src="/assets/farmer/Attendance.png" alt="Attendance" />
              Attendance
            </button>
            <button className="quick-action-btn" onClick={() => onNavigate && onNavigate('issues')}>
              <img src="/assets/farmer/issues.png" alt="Issues" />
              Issues
            </button>
            <button className="quick-action-btn" onClick={handleRequestInspectionClick}>
              <img src="/assets/farmer/calendar.png" alt="Inspection" />
              Request Inspection
            </button>
            <button className="quick-action-btn" onClick={() => onNavigate && onNavigate('inspections')}>
              <img src="/assets/farmer/calendar.png" alt="Reports" />
              Inspection Reports
            </button>
          </div>
        </main>
      </div>

      {/* Request Inspection Modal */}
      {showRequestModal && (
        <div className="modal-overlay active" onClick={() => setShowRequestModal(false)}>
          <div className="request-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="request-modal-header">
              <div className="request-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 21V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v16l3.2-2.4a2 2 0 0 1 2.4 0L19 21z" />
                </svg>
              </div>
              <div>
                <h3>Request Farm Inspection</h3>
                <p>Schedule an expert review for your field crops</p>
              </div>
              <button className="modal-close" onClick={() => setShowRequestModal(false)}>
                &times;
              </button>
            </div>

            <form onSubmit={handleRequestSubmit}>
              <div className="form-group">
                <label>Request Type</label>
                <select value={requestType} onChange={(e) => setRequestType(e.target.value)}>
                  <option value="inspection">Field Inspection (Diagnostic)</option>
                  <option value="overview">Seasonal Advisory Overview</option>
                </select>
              </div>

              <div className="form-group">
                <label>Message / Notes</label>
                <textarea
                  rows="3"
                  placeholder="Describe your current field requirement..."
                  value={requestMessage}
                  onChange={(e) => setRequestMessage(e.target.value)}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Preferred Date</label>
                  <input
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Farm Name / Plot</label>
                  <input
                    type="text"
                    placeholder="e.g. Plot B (North)"
                    value={farmName}
                    onChange={(e) => setFarmName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-btn modal-btn-cancel"
                  onClick={() => setShowRequestModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="modal-btn modal-btn-confirm">
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
