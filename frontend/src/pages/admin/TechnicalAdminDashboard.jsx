import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './TechnicalAdminDashboard.css';

export default function TechnicalAdminDashboard() {
  const navigate = useNavigate();
  const [section, setSection] = useState(() => {
    const hash = window.location.hash.replace('#', '');
    return ['dashboard', 'health', 'errors', 'security', 'api', 'config'].includes(hash) ? hash : 'dashboard';
  });
  const [userName, setUserName] = useState('');
  const [userAvatar, setUserAvatar] = useState('TA');

  useEffect(() => {
    const name = localStorage.getItem('userName') || 'Technical Admin';
    const avatar = (localStorage.getItem('userName') || 'TA').slice(0, 2).toUpperCase();
    setUserName(name);
    setUserAvatar(avatar);

    if (!localStorage.getItem('userRole')) {
      navigate('/admin-role-select');
    }

    function onHashChange() {
      const hash = window.location.hash.replace('#', '');
      if (['dashboard', 'health', 'errors', 'security', 'api', 'config'].includes(hash)) {
        setSection(hash);
      }
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [navigate]);

  function switchSection(sec) {
    setSection(sec);
    window.location.hash = `#${sec}`;
  }

  const sections = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'health', label: 'System Health' },
    { id: 'errors', label: 'Error Monitoring' },
    { id: 'security', label: 'Security Events' },
    { id: 'api', label: 'API Monitoring' },
    { id: 'config', label: 'Configuration' },
  ];

  const sectionsById = {
    dashboard: <DashboardSection onNavigate={switchSection} />,
    health: <SystemHealthSection />,
    errors: <ErrorsSection />,
    security: <SecuritySection />,
    api: <ApiMonitoringSection />,
    config: <ConfigurationSection />,
  };

  async function logout() {
    localStorage.clear();
    window.location.assign('/select-role');
  }

  return (
    <div className="technical-admin-page">
      <header className="header">
        <div className="header-container">
          <div className="header-left">
            <div className="header-logo">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4F46E5" strokeWidth="1.5">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <div className="header-title">
              <h1>Technical Admin Dashboard</h1>
              <p>System Health &amp; Monitoring</p>
            </div>
          </div>
          <div className="header-right">
            <div className="header-user">
              <div className="header-user-avatar">{userAvatar}</div>
              <div className="header-user-info">
                <span className="header-user-name">{userName}</span>
                <span className="header-user-role">Technical Admin</span>
              </div>
            </div>
            <div className="header-divider" />
            <button className="btn-icon" title="Logout" onClick={logout}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <div className="layout">
        <aside className="sidebar">
          <div className="sidebar-brand">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span>Technical Admin</span>
          </div>

          <nav className="sidebar-nav">
            {sections.map((s) => (
              <a
                key={s.id}
                href="#"
                className={`sidebar-link ${section === s.id ? 'active' : ''}`}
                onClick={(e) => { e.preventDefault(); switchSection(s.id); }}
              >
                {sidebarIcon(s.id)}
                <span>{s.label}</span>
              </a>
            ))}
          </nav>

          <div className="sidebar-footer">
            <a href="#" className="sidebar-link sidebar-logout" onClick={(e) => { e.preventDefault(); logout(); }}>
              {sidebarIcon('logout')}
              <span>Logout</span>
            </a>
          </div>
        </aside>

        <main className="main-content" id="taMainContent">
          {sectionsById[section]}
        </main>
      </div>
    </div>
  );
}

function sidebarIcon(id) {
  const icons = {
    dashboard: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>,
    health: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>,
    errors: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>,
    security: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>,
    api: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>,
    config: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>,
    logout: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>,
  };
  return icons[id] || null;
}

// The backend derives the caller from the JWT, so send the real session token
// (this used to fall back to a hard-coded TechnicalAdmin id without a token).
function useAuthHeaders() {
  const token = localStorage.getItem('accessToken');
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchJson(url, headers) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`API returned ${res.status}`);
  return res.json();
}

function unwrap(data) {
  if (!data) return null;
  if (Array.isArray(data)) return data;
  if (typeof data === 'object' && 'data' in data) return data.data;
  return data;
}

// The API answers in a few milliseconds and the data rarely changes between
// clicks, so a manual refresh looked like it did nothing. Keep the spinner up
// briefly and show when the data was last updated.
const MIN_REFRESH_MS = 600;
const minRefreshDelay = (isManual) =>
  isManual ? new Promise((resolve) => setTimeout(resolve, MIN_REFRESH_MS)) : Promise.resolve();

function LastUpdated({ at }) {
  if (!at) return null;
  return <span className="last-updated">Updated {at.toLocaleTimeString()}</span>;
}

function loadingText(text) {
  return <div className="loading-text">{text}</div>;
}

function emptyState(text) {
  return <div className="empty-state">{text}</div>;
}

function errorState(text) {
  return <div className="error-state">{text}</div>;
}

// ===================== Dashboard =====================

function DashboardSection({ onNavigate }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [systemStatus, setSystemStatus] = useState(null);
  const [errorOverview, setErrorOverview] = useState(null);
  const [securityOverview, setSecurityOverview] = useState(null);
  const [apiPerformance, setApiPerformance] = useState(null);
  const [recentActivity, setRecentActivity] = useState(null);

  const fetchAll = useCallback((isManual = false) => {
    if (isManual) setRefreshing(true);
    const headers = useAuthHeaders();
    return Promise.all([
      Promise.allSettled([
        fetchJson('/api/technical-admin/health', headers),
        fetchJson('/api/technical-errors', headers),
        fetchJson('/api/security-events', headers),
        fetchJson('/api/technical-admin/api-metrics', headers),
      ]),
      minRefreshDelay(isManual),
    ]).then(([[hRes, errRes, secRes, apiRes]]) => {
      const hData = hRes.status === 'fulfilled' ? unwrap(hRes.value) : null;
      const errData = errRes.status === 'fulfilled' ? (unwrap(errRes.value) || []) : [];
      const secData = secRes.status === 'fulfilled' ? (unwrap(secRes.value) || []) : [];
      const apiData = apiRes.status === 'fulfilled' ? (unwrap(apiRes.value) || {}) : {};

      setSystemStatus(renderSystemStatus(hData));
      setErrorOverview(renderErrorOverview(errData, onNavigate));
      setSecurityOverview(renderSecurityOverview(secData, onNavigate));
      setApiPerformance(renderApiPerformance(apiData, onNavigate));
      setRecentActivity(renderRecentActivity(errData, secData, apiData));
      setLastUpdated(new Date());
      setLoading(false);
      setRefreshing(false);
    });
  }, [onNavigate]);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(() => {
      fetchAll();
    }, 10000); // Live poll every 10 seconds safely
    return () => clearInterval(interval);
  }, [fetchAll]);

  if (loading) return <div className="content-section">{loadingText('Loading dashboard...')}</div>;

  return (
    <div className="content-section">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <h2>Dashboard</h2>
          <LastUpdated at={lastUpdated} />
        </div>
        <button className={`btn-refresh ${refreshing ? 'spinning' : ''}`} onClick={() => fetchAll(true)} title="Refresh data">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg>
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {systemStatus}
      <div className="dash-grid-2col">
        {errorOverview}
        {securityOverview}
      </div>
      {apiPerformance}
      {recentActivity}
    </div>
  );
}

function renderSystemStatus(d) {
  if (!d) return <div className="dash-unavailable">Unable to load System Health</div>;
  const apiOk = d.apiStatus === 'healthy';
  const dsOk = d.dataStoreStatus === 'healthy';
  const mem = d.memoryUsage;
  return (
    <div className="dash-status-grid">
      <div className={`dash-status-card ${apiOk ? 'dash-status-ok' : 'dash-status-warn'}`}>
        <div className={`dash-status-icon ${apiOk ? 'dash-icon-ok' : 'dash-icon-warn'}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>
        </div>
        <div className="dash-status-info">
          <span className="dash-status-label">API Status</span>
          <span className="dash-status-value">{apiOk ? 'Operational' : 'Degraded'}</span>
        </div>
      </div>
      <div className={`dash-status-card ${dsOk ? 'dash-status-ok' : 'dash-status-warn'}`}>
        <div className={`dash-status-icon ${dsOk ? 'dash-icon-ok' : 'dash-icon-warn'}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></svg>
        </div>
        <div className="dash-status-info">
          <span className="dash-status-label">Data Store</span>
          <span className="dash-status-value">{dsOk ? 'Operational' : 'Degraded'}</span>
        </div>
      </div>
      <div className="dash-status-card dash-status-ok">
        <div className="dash-status-icon dash-icon-ok">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
        </div>
        <div className="dash-status-info">
          <span className="dash-status-label">Uptime</span>
          <span className="dash-status-value">{d.uptime || '-'}</span>
        </div>
      </div>
      <div className="dash-status-card dash-status-ok">
        <div className="dash-status-icon dash-icon-ok">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="4" width="16" height="16" rx="2" ry="2" /><rect x="9" y="9" width="6" height="6" /></svg>
        </div>
        <div className="dash-status-info">
          <span className="dash-status-label">Memory</span>
          <span className="dash-status-value">{mem ? `${mem.heapUsed} MB` : '-'}</span>
        </div>
      </div>
    </div>
  );
}

function renderErrorOverview(arr, onNavigate) {
  const safeArr = Array.isArray(arr) ? arr : [];
  const total = safeArr.length;
  const open = safeArr.filter((e) => (e.status || 'OPEN') === 'OPEN').length;
  const critical = safeArr.filter((e) => (e.severity || '').toUpperCase() === 'CRITICAL').length;
  const resolved = safeArr.filter((e) => (e.status || '').toUpperCase() === 'RESOLVED').length;
  const latest = safeArr.length > 0 ? safeArr[safeArr.length - 1] : null;

  const latestHtml = latest
    ? <div className="dash-overview-latest">
        <span className="dash-latest-label">Latest Error</span>
        <div className="dash-latest-detail">
          <span className="error-endpoint">{escapeHtml(latest.method || '')} {escapeHtml(latest.endpoint || '')}</span>
          <span className="status-code">{latest.statusCode || '-'}</span>
          <span className={`severity-badge severity-${severityClass(latest.severity || 'LOW')}`}>{latest.severity || '-'}</span>
          <span className="timestamp-text">{dashTimeShort(latest.timestamp || latest.createdAt)}</span>
        </div>
      </div>
    : null;

  return (
    <div className="dash-overview-panel">
      <div className="dash-overview-header">
        <h3>Error Overview</h3>
        <a
          href="#errors"
          className="dash-view-link"
          onClick={(e) => {
            e.preventDefault();
            onNavigate?.('errors');
          }}
        >
          View Error Monitoring &rarr;
        </a>
      </div>
      <div className="dash-overview-stats">
        <div className="dash-stat"><span className="dash-stat-value">{total}</span><span className="dash-stat-label">Total</span></div>
        <div className="dash-stat"><span className="dash-stat-value dash-stat-warn">{open}</span><span className="dash-stat-label">Open</span></div>
        <div className="dash-stat"><span className="dash-stat-value dash-stat-danger">{critical}</span><span className="dash-stat-label">Critical</span></div>
        <div className="dash-stat"><span className="dash-stat-value dash-stat-ok">{resolved}</span><span className="dash-stat-label">Resolved</span></div>
      </div>
      {latestHtml}
      {total === 0 ? <div className="dash-overview-empty">No errors recorded.</div> : null}
    </div>
  );
}

function renderSecurityOverview(arr, onNavigate) {
  const safeArr = Array.isArray(arr) ? arr : [];
  const failedLogins = safeArr.filter((e) => (e.eventType || '').toUpperCase() === 'FAILED_LOGIN').length;
  const authFailures = safeArr.filter((e) => (e.eventType || '').toUpperCase() === 'AUTH_FAILURE').length;
  const forbidden = safeArr.filter((e) => (e.eventType || '').toUpperCase() === 'FORBIDDEN_ACCESS' || (e.eventType || '').toUpperCase() === 'UNAUTHORIZED_ACCESS').length;
  const total = safeArr.length;

  return (
    <div className="dash-overview-panel">
      <div className="dash-overview-header">
        <h3>Security Overview</h3>
        <a
          href="#security"
          className="dash-view-link"
          onClick={(e) => {
            e.preventDefault();
            onNavigate?.('security');
          }}
        >
          View Security Events &rarr;
        </a>
      </div>
      <div className="dash-overview-stats">
        <div className="dash-stat"><span className="dash-stat-value">{total}</span><span className="dash-stat-label">Total</span></div>
        <div className="dash-stat"><span className="dash-stat-value dash-stat-warn">{failedLogins}</span><span className="dash-stat-label">Failed Logins</span></div>
        <div className="dash-stat"><span className="dash-stat-value dash-stat-danger">{authFailures}</span><span className="dash-stat-label">Auth Failures</span></div>
        <div className="dash-stat"><span className="dash-stat-value dash-stat-warn">{forbidden}</span><span className="dash-stat-label">Forbidden</span></div>
      </div>
      {total === 0 ? <div className="dash-overview-empty">No security events recorded.</div> : null}
    </div>
  );
}

function renderApiPerformance(d, onNavigate) {
  const safeD = d || {};
  const total = safeD.totalRequests || 0;
  const successful = safeD.successfulRequests || 0;
  const failed = safeD.failedRequests || 0;
  const errorRate = safeD.errorRate || 0;
  const avgTime = safeD.averageResponseTime || 0;
  const recent = safeD.recentRequests || [];

  return (
    <div>
      <div className="api-metrics-grid">
        <div className="api-metric-card">
          <div className="api-metric-card-header">
            <span className="api-metric-label">Total Requests</span>
            <div className="api-metric-icon api-metric-icon-blue">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>
            </div>
          </div>
          <div className="api-metric-value">{total.toLocaleString()}</div>
        </div>
        <div className="api-metric-card">
          <div className="api-metric-card-header">
            <span className="api-metric-label">Successful</span>
            <div className="api-metric-icon api-metric-icon-green">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
            </div>
          </div>
          <div className="api-metric-value api-metric-value-green">{successful.toLocaleString()}</div>
        </div>
        <div className="api-metric-card">
          <div className="api-metric-card-header">
            <span className="api-metric-label">Failed</span>
            <div className="api-metric-icon api-metric-icon-red">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
            </div>
          </div>
          <div className="api-metric-value api-metric-value-red">{failed.toLocaleString()}</div>
        </div>
        <div className="api-metric-card">
          <div className="api-metric-card-header">
            <span className="api-metric-label">Error Rate</span>
            <div className="api-metric-icon api-metric-icon-orange">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
            </div>
          </div>
          <div className="api-metric-value api-metric-value-orange">{errorRate}%</div>
        </div>
        <div className="api-metric-card">
          <div className="api-metric-card-header">
            <span className="api-metric-label">Avg Response Time</span>
            <div className="api-metric-icon api-metric-icon-purple">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
            </div>
          </div>
          <div className="api-metric-value api-metric-value-purple">{avgTime} ms</div>
        </div>
      </div>

      <div className="api-recent-section">
        <div className="api-recent-header">
          <h3>Recent API Requests</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className="api-recent-count">{recent.length} of {total.toLocaleString()} shown</span>
            <a
              href="#api"
              className="dash-view-link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate?.('api');
              }}
            >
              View API Monitoring &rarr;
            </a>
          </div>
        </div>
        {recent.length === 0 ? (
          <div className="empty-state">No API requests recorded yet.</div>
        ) : (
          <div className="table-container">
            <table className="errors-table">
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Method</th>
                  <th>Endpoint</th>
                  <th>Status Code</th>
                  <th>Response Time</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r, i) => {
                  const time = formatTimestamp(r.timestamp);
                  const methodClass = r.method === 'GET' ? 'method-get' : r.method === 'POST' ? 'method-post' : r.method === 'PUT' ? 'method-put' : r.method === 'PATCH' ? 'method-patch' : r.method === 'DELETE' ? 'method-delete' : '';
                  const statusClass = r.statusCode >= 200 && r.statusCode < 300 ? 'status-success' : r.statusCode >= 400 ? 'status-error' : 'status-warn';
                  return (
                    <tr key={i}>
                      <td className="timestamp-text">{escapeHtml(time)}</td>
                      <td><span className={`method-badge ${methodClass}`}>{escapeHtml(r.method)}</span></td>
                      <td className="error-endpoint">{escapeHtml(r.endpoint)}</td>
                      <td><span className={`status-code ${statusClass}`}>{r.statusCode}</span></td>
                      <td className="response-time-cell">{r.responseTime} ms</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function renderRecentActivity(errData, secData, apiData) {
  const items = [];

  if (Array.isArray(errData)) {
    errData.slice(-5).forEach((e) => {
      items.push({
        time: e.timestamp || e.createdAt || '',
        type: 'Error',
        desc: `${e.method || ''} ${e.endpoint || ''}`.trim(),
        status: e.statusCode || '-',
        statusClass: 'dash-activity-status-error',
        sortTime: new Date(e.timestamp || e.createdAt || 0).getTime(),
      });
    });
  }

  if (Array.isArray(secData)) {
    secData.slice(-5).forEach((e) => {
      items.push({
        time: e.timestamp || '',
        type: 'Security',
        desc: (e.eventType || 'Event').replace(/_/g, ' '),
        status: e.statusCode || '-',
        statusClass: 'dash-activity-status-warn',
        sortTime: new Date(e.timestamp || 0).getTime(),
      });
    });
  }

  const safeApi = apiData || {};
  const recentReqs = Array.isArray(safeApi.recentRequests) ? safeApi.recentRequests : [];
  recentReqs.slice(0, 5).forEach((rq) => {
    const sc = rq.statusCode || 0;
    const statusCls =
      sc >= 200 && sc < 300
        ? 'dash-activity-status-ok'
        : sc >= 400
          ? 'dash-activity-status-error'
          : 'dash-activity-status-warn';
    items.push({
      time: rq.timestamp || '',
      type: 'API',
      desc: `${rq.method || ''} ${rq.endpoint || ''}`.trim(),
      status: sc || '-',
      statusClass: statusCls,
      sortTime: new Date(rq.timestamp || 0).getTime(),
    });
  });

  items.sort((a, b) => b.sortTime - a.sortTime);
  const top = items.slice(0, 10);

  if (top.length === 0) {
    return (
      <div className="dash-overview-panel">
        <div className="dash-overview-header">
          <h3>Recent Activity</h3>
        </div>
        <div className="dash-overview-empty">No recent activity.</div>
      </div>
    );
  }
  return (
    <div className="dash-overview-panel">
      <div className="dash-overview-header">
        <h3>Recent Activity</h3>
      </div>
      <div className="table-container">
        <table className="errors-table">
          <thead>
            <tr>
              <th>Date & Time</th>
              <th>Type</th>
              <th>Description</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {top.map((item, i) => (
              <tr key={i}>
                <td className="timestamp-text">{dashTimeShort(item.time)}</td>
                <td>
                  <span
                    className={`dash-activity-type ${
                      item.type === 'Error'
                        ? 'dash-activity-type-error'
                        : item.type === 'Security'
                          ? 'dash-activity-type-security'
                          : 'dash-activity-type-api'
                    }`}
                  >
                    {item.type}
                  </span>
                </td>
                <td className="error-endpoint">{item.desc}</td>
                <td>
                  <span className={item.statusClass}>{item.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function dashTimeShort(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function severityClass(severity) {
  const s = (severity || 'LOW').toLowerCase();
  if (s === 'critical') return 'critical';
  if (s === 'high') return 'high';
  if (s === 'medium') return 'medium';
  return 'low';
}

function escapeHtml(text) {
  if (!text && text !== 0) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ===================== System Health =====================

function SystemHealthSection() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [data, setData] = useState(null);

  const fetchHealth = useCallback((isManual = false) => {
    if (isManual) setRefreshing(true);
    return Promise.all([loadSystemHealth(), minRefreshDelay(isManual)])
      .then(([next]) => {
        setData(next);
        setLastUpdated(new Date());
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(() => {
      fetchHealth();
    }, 10000);
    return () => clearInterval(interval);
  }, [fetchHealth]);

  if (loading) return <div className="content-section">{loadingText('Checking system health...')}</div>;

  if (!data) return <div className="content-section">{errorState('Unable to load System Health')}</div>;

  const {
    apiStatus, dataStoreStatus, uptime, memoryUsage,
    nodeVersion, platform, environment, serverTime,
  } = data;

  const now = new Date().toLocaleTimeString();

  return (
    <div className="content-section">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <h2>System Health</h2>
          <LastUpdated at={lastUpdated} />
        </div>
        <button className={`btn-refresh ${refreshing ? 'spinning' : ''}`} onClick={() => fetchHealth(true)} title="Refresh system health">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg>
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="health-grid">
        <HealthCard
          id="apiStatus"
          icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>}
          label="API Status"
          status={apiStatus === 'healthy' ? 'ok' : 'warning'}
          value={apiStatus === 'healthy' ? 'Operational' : 'Degraded'}
        />
        <HealthCard
          id="dataStore"
          icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></svg>}
          label="Data Store"
          status={dataStoreStatus === 'healthy' ? 'ok' : 'warning'}
          value={dataStoreStatus === 'healthy' ? 'Operational' : 'Degraded'}
        />
        <HealthCard
          id="uptime"
          icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>}
          label="Server Uptime"
          status="ok"
          value={uptime || '-'}
        />
        <HealthCard
          id="memory"
          icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="4" width="16" height="16" rx="2" ry="2" /><rect x="9" y="9" width="6" height="6" /><line x1="9" y1="1" x2="9" y2="4" /><line x1="15" y1="1" x2="15" y2="4" /><line x1="9" y1="20" x2="9" y2="23" /><line x1="15" y1="20" x2="15" y2="23" /><line x1="20" y1="9" x2="23" y2="9" /><line x1="20" y1="14" x2="23" y2="14" /><line x1="1" y1="9" x2="4" y2="9" /><line x1="1" y1="14" x2="4" y2="14" /></svg>}
          label="Memory Usage"
          status="ok"
          value={memoryUsage ? `${memoryUsage.heapUsed} MB / ${memoryUsage.heapTotal} MB` : '-'}
        />
      </div>

      <div className="system-details">
        <div className="system-details-header">
          <h3>System Details</h3>
        </div>
        <div className="system-details-grid">
          <div className="detail-item">
            <span className="detail-label">Node Version</span>
            <span className="detail-value">{nodeVersion || '-'}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Platform</span>
            <span className="detail-value">{platform || '-'}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Environment</span>
            <span className="detail-value">{environment || '-'}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Server Time</span>
            <span className="detail-value">{serverTime ? new Date(serverTime).toLocaleString() : '-'}</span>
          </div>
        </div>
      </div>

      <div className="health-footer">
        <span className="last-checked">Last checked: {now}</span>
      </div>
    </div>
  );
}

function HealthCard({ id, icon, label, status, value }) {
  return (
    <div className={`health-card health-card-${status}`}>
      <div className={`health-card-icon health-card-icon-${status}`}>{icon}</div>
      <div className="health-card-content">
        <span className="health-card-label">{label}</span>
        <span className={`health-card-value health-card-value-${status}`}>{value}</span>
      </div>
    </div>
  );
}

async function loadSystemHealth() {
  const headers = useAuthHeaders();
  try {
    const json = await fetchJson('/api/technical-admin/health', headers);
    return unwrap(json) || {};
  } catch {
    return { apiStatus: 'unhealthy', dataStoreStatus: 'unhealthy', uptime: 'Unavailable', memoryUsage: null };
  }
}

// ===================== Errors =====================

function ErrorsSection() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [data, setData] = useState(null);

  const fetchErrors = useCallback((isManual = false) => {
    if (isManual) setRefreshing(true);
    return Promise.all([loadSectionErrors(), minRefreshDelay(isManual)])
      .then(([next]) => {
        setData(next);
        setLastUpdated(new Date());
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    fetchErrors();
    const interval = setInterval(() => {
      fetchErrors();
    }, 10000); // Live real-time polling every 10 seconds
    return () => clearInterval(interval);
  }, [fetchErrors]);

  if (loading) return <div className="content-section">{loadingText('Loading errors...')}</div>;

  if (!data) return <div className="content-section">{errorState('Failed to load errors.')}</div>;

  if (data.length === 0) return <div className="content-section">{emptyState('No errors recorded.')}</div>;

  return (
    <div className="content-section">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <h2>Error Monitoring</h2>
          <LastUpdated at={lastUpdated} />
        </div>
        <button className={`btn-refresh ${refreshing ? 'spinning' : ''}`} onClick={() => fetchErrors(true)} title="Refresh errors">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg>
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>
      <div className="errors-container">
        <div className="table-container">
          <table className="errors-table">
            <thead>
              <tr>
                <th>Error ID</th>
                <th>Date & Time</th>
                <th>Endpoint</th>
                <th>Status Code</th>
                <th>Severity</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((e, i) => (
                <tr key={i}>
                  <td className="error-id">{`ERR-${String(e.id).padStart(3, '0')}`}</td>
                  <td>{formatTimestamp(e.timestamp || e.createdAt)}</td>
                  <td className="error-endpoint">{escapeHtml(e.method || '') + ' ' + escapeHtml(e.endpoint || '')}</td>
                  <td><span className="status-code">{e.statusCode || '-'}</span></td>
                  <td><span className={`severity-badge severity-${severityClass(e.severity || 'LOW')}`}>{e.severity || '-'}</span></td>
                  <td><span className={`status-badge status-${statusClass(e.status || 'OPEN')}`}>{e.status || '-'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

async function loadSectionErrors() {
  const headers = useAuthHeaders();
  try {
    const json = await fetchJson('/api/technical-errors', headers);
    const arr = Array.isArray(unwrap(json)) ? unwrap(json) : [];
    return arr.slice().reverse();
  } catch {
    return [];
  }
}

function formatTimestamp(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function statusClass(status) {
  const s = (status || 'OPEN').toLowerCase();
  if (s === 'resolved') return 'resolved';
  if (s === 'acknowledged') return 'acknowledged';
  return 'open';
}

// ===================== Security =====================

function SecuritySection() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [data, setData] = useState(null);

  const fetchSecurity = useCallback((isManual = false) => {
    if (isManual) setRefreshing(true);
    return Promise.all([loadSectionSecurity(), minRefreshDelay(isManual)])
      .then(([next]) => {
        setData(next);
        setLastUpdated(new Date());
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    fetchSecurity();
    const interval = setInterval(() => {
      fetchSecurity();
    }, 10000); // Live real-time polling every 10 seconds
    return () => clearInterval(interval);
  }, [fetchSecurity]);

  if (loading) return <div className="content-section">{loadingText('Loading security events...')}</div>;

  if (!data) return <div className="content-section">{errorState('Failed to load security events.')}</div>;

  if (data.length === 0) return <div className="content-section">{emptyState('No security events recorded.')}</div>;

  return (
    <div className="content-section">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <h2>Security Events</h2>
          <LastUpdated at={lastUpdated} />
        </div>
        <button className={`btn-refresh ${refreshing ? 'spinning' : ''}`} onClick={() => fetchSecurity(true)} title="Refresh security events">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg>
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>
      <div className="security-container">
        <div className="table-container">
          <table className="errors-table">
            <thead>
              <tr>
                <th>Event Type</th>
                <th>Date & Time</th>
                <th>Endpoint</th>
                <th>User</th>
                <th>IP Address</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((e, i) => (
                <tr key={i}>
                  <td><span className={`event-type-badge event-${eventTypeClass(e.eventType || 'other')}`}>{(e.eventType || '-').replace('_', ' ')}</span></td>
                  <td>{formatTimestamp(e.timestamp)}</td>
                  <td className="error-endpoint">{escapeHtml(e.method || '') + ' ' + escapeHtml(e.endpoint || '')}</td>
                  <td>{escapeHtml(e.userId || '-')}</td>
                  <td>{escapeHtml(e.ipAddress || '-')}</td>
                  <td><span className="status-code">{e.statusCode || '-'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

async function loadSectionSecurity() {
  const headers = useAuthHeaders();
  try {
    const json = await fetchJson('/api/security-events', headers);
    const arr = Array.isArray(unwrap(json)) ? unwrap(json) : [];
    return arr.slice().reverse();
  } catch {
    return [];
  }
}

function eventTypeClass(eventType) {
  const s = (eventType || 'other').toLowerCase().replace('_', '-');
  return s;
}

// ===================== API Monitoring =====================

function ApiMonitoringSection() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [data, setData] = useState(null);

  const fetchApi = useCallback((isManual = false) => {
    if (isManual) setRefreshing(true);
    return Promise.all([loadSectionApiMetrics(), minRefreshDelay(isManual)])
      .then(([next]) => {
        setData(next);
        setLastUpdated(new Date());
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    fetchApi();
    const interval = setInterval(() => {
      fetchApi();
    }, 10000); // Live real-time polling every 10 seconds
    return () => clearInterval(interval);
  }, [fetchApi]);

  if (loading) return <div className="content-section">{loadingText('Loading API metrics...')}</div>;

  if (!data) return <div className="content-section">{errorState('Failed to load API monitoring data.')}</div>;

  const total = data.totalRequests || 0;
  const successful = data.successfulRequests || 0;
  const failed = data.failedRequests || 0;
  const errorRate = data.errorRate || 0;
  const avgTime = data.averageResponseTime || 0;
  const recent = data.recentRequests || [];

  return (
    <div className="content-section">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <h2>API Monitoring</h2>
          <LastUpdated at={lastUpdated} />
        </div>
        <button className={`btn-refresh ${refreshing ? 'spinning' : ''}`} onClick={() => fetchApi(true)} title="Refresh API metrics">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg>
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>
      <div id="taApiMetricsContent">
        <div className="api-metrics-grid">
          <div className="api-metric-card">
            <div className="api-metric-card-header">
              <span className="api-metric-label">Total Requests</span>
              <div className="api-metric-icon api-metric-icon-blue">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>
              </div>
            </div>
            <div className="api-metric-value">{total.toLocaleString()}</div>
          </div>
          <div className="api-metric-card">
            <div className="api-metric-card-header">
              <span className="api-metric-label">Successful</span>
              <div className="api-metric-icon api-metric-icon-green">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
              </div>
            </div>
            <div className="api-metric-value api-metric-value-green">{successful.toLocaleString()}</div>
          </div>
          <div className="api-metric-card">
            <div className="api-metric-card-header">
              <span className="api-metric-label">Failed</span>
              <div className="api-metric-icon api-metric-icon-red">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
              </div>
            </div>
            <div className="api-metric-value api-metric-value-red">{failed.toLocaleString()}</div>
          </div>
          <div className="api-metric-card">
            <div className="api-metric-card-header">
              <span className="api-metric-label">Error Rate</span>
              <div className="api-metric-icon api-metric-icon-orange">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
              </div>
            </div>
            <div className="api-metric-value api-metric-value-orange">{errorRate}%</div>
          </div>
          <div className="api-metric-card">
            <div className="api-metric-card-header">
              <span className="api-metric-label">Avg Response Time</span>
              <div className="api-metric-icon api-metric-icon-purple">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
              </div>
            </div>
            <div className="api-metric-value api-metric-value-purple">{avgTime} ms</div>
          </div>
        </div>

        <div className="api-recent-section">
          <div className="api-recent-header">
            <h3>Recent API Requests</h3>
            <span className="api-recent-count">{recent.length} of {total.toLocaleString()} shown</span>
          </div>
          {recent.length === 0 ? (
            <div className="empty-state">No API requests recorded yet.</div>
          ) : (
            <div className="table-container">
              <table className="errors-table">
                <thead>
                  <tr>
                    <th>Date & Time</th>
                    <th>Method</th>
                    <th>Endpoint</th>
                    <th>Status Code</th>
                    <th>Response Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r, i) => {
                    const time = formatTimestamp(r.timestamp);
                    const methodClass = r.method === 'GET' ? 'method-get' : r.method === 'POST' ? 'method-post' : r.method === 'PUT' ? 'method-put' : r.method === 'PATCH' ? 'method-patch' : r.method === 'DELETE' ? 'method-delete' : '';
                    const statusClass = r.statusCode >= 200 && r.statusCode < 300 ? 'status-success' : r.statusCode >= 400 ? 'status-error' : 'status-warn';
                    return (
                      <tr key={i}>
                        <td className="timestamp-text">{escapeHtml(time)}</td>
                        <td><span className={`method-badge ${methodClass}`}>{escapeHtml(r.method)}</span></td>
                        <td className="error-endpoint">{escapeHtml(r.endpoint)}</td>
                        <td><span className={`status-code ${statusClass}`}>{r.statusCode}</span></td>
                        <td className="response-time-cell">{r.responseTime} ms</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

async function loadSectionApiMetrics() {
  const headers = useAuthHeaders();
  try {
    const json = await fetchJson('/api/technical-admin/api-metrics', headers);
    return unwrap(json) || {};
  } catch {
    return {};
  }
}

// ===================== Configuration =====================

function ConfigurationSection() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  useEffect(() => {
    loadSectionConfiguration().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="content-section">{loadingText('Loading configuration...')}</div>;

  if (!data) return <div className="content-section">{errorState('Failed to load configuration.')}</div>;

  const app = data.application || {};
  const server = data.server || {};
  const limits = data.limits || {};

  return (
    <div className="content-section" id="taConfigContent">
      <div className="page-header">
        <h2>Configuration</h2>
      </div>

      <div className="config-section">
        <div className="config-section-header">
          <div className="config-section-icon config-section-icon-blue">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
          </div>
          <h3>Application</h3>
        </div>
        <div className="config-grid">
          <div className="config-item">
            <span className="config-label">Environment</span>
            <span className="config-value">
              <span className={`config-badge config-badge-${app.environment === 'production' ? 'green' : 'blue'}`}>
                {escapeHtml(app.environment || 'Not configured')}
              </span>
            </span>
          </div>
          <div className="config-item">
            <span className="config-label">Node.js Version</span>
            <span className="config-value">{escapeHtml(app.nodeVersion || 'Not configured')}</span>
          </div>
          <div className="config-item">
            <span className="config-label">Platform</span>
            <span className="config-value">{escapeHtml(app.platform || 'Not configured')}</span>
          </div>
          <div className="config-item">
            <span className="config-label">Application Version</span>
            <span className="config-value">{escapeHtml(app.version || 'Not configured')}</span>
          </div>
        </div>
      </div>

      <div className="config-section">
        <div className="config-section-header">
          <div className="config-section-icon config-section-icon-green">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="8" rx="2" ry="2" /><rect x="2" y="14" width="20" height="8" rx="2" ry="2" /><line x1="6" y1="6" x2="6.01" y2="6" /><line x1="6" y1="18" x2="6.01" y2="18" /></svg>
          </div>
          <h3>Server</h3>
        </div>
        <div className="config-grid">
          <div className="config-item">
            <span className="config-label">Port</span>
            <span className="config-value">{server.port != null ? escapeHtml(String(server.port)) : 'Not configured'}</span>
          </div>
          <div className="config-item">
            <span className="config-label">API Prefix</span>
            <span className="config-value"><span className="config-code">{escapeHtml(server.apiPrefix || 'Not configured')}</span></span>
          </div>
          <div className="config-item">
            <span className="config-label">Host</span>
            <span className="config-value">{escapeHtml(server.host || 'Not configured')}</span>
          </div>
        </div>
      </div>

      <div className="config-section">
        <div className="config-section-header">
          <div className="config-section-icon config-section-icon-orange">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
          </div>
          <h3>Limits</h3>
        </div>
        <div className="config-grid">
          <div className="config-item">
            <span className="config-label">Maximum File Size</span>
            <span className="config-value">{escapeHtml(limits.maxFileSize || 'Not configured')}</span>
          </div>
          <div className="config-item">
            <span className="config-label">Rate Limit (Max Requests)</span>
            <span className="config-value">{limits.rateLimitMax != null ? escapeHtml(String(limits.rateLimitMax)) : 'Not configured'}</span>
          </div>
          <div className="config-item">
            <span className="config-label">Rate Limit Window</span>
            <span className="config-value">{escapeHtml(limits.rateLimitWindow || 'Not configured')}</span>
          </div>
          <div className="config-item">
            <span className="config-label">Session Timeout</span>
            <span className="config-value">{escapeHtml(limits.sessionTimeout || 'Not configured')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

async function loadSectionConfiguration() {
  const headers = useAuthHeaders();
  try {
    const json = await fetchJson('/api/technical-admin/configuration', headers);
    return unwrap(json) || {};
  } catch {
    return {};
  }
}
