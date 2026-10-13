import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './TechnicalAdminDashboard.css';

export default function TechnicalAdminDashboard() {
  const navigate = useNavigate();
  const [section, setSection] = useState('dashboard');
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
  }, [navigate]);

  const sections = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'health', label: 'System Health' },
    { id: 'errors', label: 'Error Monitoring' },
    { id: 'security', label: 'Security Events' },
    { id: 'api', label: 'API Monitoring' },
    { id: 'config', label: 'Configuration' },
  ];

  const sectionsById = {
    dashboard: <DashboardSection />,
    health: <SystemHealthSection />,
    errors: <ErrorsSection />,
    security: <SecuritySection />,
    api: <ApiMonitoringSection />,
    config: <ConfigurationSection />,
  };

  async function logout() {
    localStorage.clear();
    navigate('/');
  }

  return (
    <div className="ta-layout technical-admin-page">
      <header className="ta-header">
        <div className="ta-header-container">
          <div className="ta-header-left">
            <div className="ta-header-logo">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4F46E5" strokeWidth="1.5">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <div className="ta-header-title">
              <h1>Technical Admin Dashboard</h1>
              <p>System Health &amp; Monitoring</p>
            </div>
          </div>
          <div className="ta-header-right">
            <div className="ta-header-user">
              <div className="ta-header-user-avatar">{userAvatar}</div>
              <div className="ta-header-user-info">
                <span className="ta-header-user-name">{userName}</span>
                <span className="ta-header-user-role">Technical Admin</span>
              </div>
            </div>
            <div className="ta-header-divider" />
            <button className="ta-btn-icon" title="Logout" onClick={logout}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <div className="ta-layout-body">
        <aside className="ta-sidebar">
          <div className="ta-sidebar-brand">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span>Technical Admin</span>
          </div>

          <nav className="ta-sidebar-nav">
            {sections.map((s) => (
              <button
                key={s.id}
                className={`ta-sidebar-link ${section === s.id ? 'active' : ''}`}
                onClick={() => setSection(s.id)}
              >
                {sidebarIcon(s.id)}
                <span>{s.label}</span>
              </button>
            ))}
          </nav>

          <div className="ta-sidebar-footer">
            <button className="ta-sidebar-link ta-sidebar-logout" onClick={logout}>
              {sidebarIcon('logout')}
              <span>Logout</span>
            </button>
          </div>
        </aside>

        <main className="ta-main" id="taMainContent">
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

function useAuthHeaders() {
  const token = localStorage.getItem('accessToken');
  return {
    Authorization: token ? `Bearer ${token}` : '',
    'x-role': 'TechnicalAdmin',
    'x-user-id': localStorage.getItem('userId') || '1',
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

function loadingText(text) {
  return <div className="ta-loading-text">{text}</div>;
}

function emptyState(text) {
  return <div className="ta-empty-state">{text}</div>;
}

function errorState(text) {
  return <div className="ta-error-state">{text}</div>;
}

// ===================== Dashboard =====================

function DashboardSection() {
  const [loading, setLoading] = useState(true);
  const [systemStatus, setSystemStatus] = useState(null);
  const [errorOverview, setErrorOverview] = useState(null);
  const [securityOverview, setSecurityOverview] = useState(null);
  const [apiPerformance, setApiPerformance] = useState(null);
  const [recentActivity, setRecentActivity] = useState(null);

  useEffect(() => {
    Promise.all([
      loadDashboardSystemStatus().catch(() => null),
      loadDashboardErrorOverview().catch(() => null),
      loadDashboardSecurityOverview().catch(() => null),
      loadDashboardApiPerformance().catch(() => null),
      loadDashboardRecentActivity().catch(() => null),
    ]).then(([ss, eo, so, ap, ra]) => {
      setSystemStatus(ss);
      setErrorOverview(eo);
      setSecurityOverview(so);
      setApiPerformance(ap);
      setRecentActivity(ra);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="ta-content-section">{loadingText('Loading dashboard...')}</div>;

  return (
    <div className="ta-content-section">
      <div className="ta-page-header">
        <h2>Dashboard</h2>
        <button className="ta-btn-refresh" onClick={() => window.location.reload()}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg>
          Refresh
        </button>
      </div>

      {systemStatus}
      {errorOverview}
      {securityOverview}
      {apiPerformance}
      {recentActivity}
    </div>
  );
}

async function loadDashboardSystemStatus() {
  const headers = useAuthHeaders();
  try {
    const json = await fetchJson('/api/technical-admin/health', headers);
    const d = unwrap(json) || {};
    const apiOk = d.apiStatus === 'healthy';
    const dsOk = d.dataStoreStatus === 'healthy';
    const mem = d.memoryUsage;
    return (
      <div className="ta-dash-status-grid">
        <div className={`ta-dash-status-card ${apiOk ? 'ta-dash-status-ok' : 'ta-dash-status-warn'}`}>
          <div className={`ta-dash-status-icon ${apiOk ? 'ta-dash-icon-ok' : 'ta-dash-icon-warn'}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>
          </div>
          <div className="ta-dash-status-info">
            <span className="ta-dash-status-label">API Status</span>
            <span className="ta-dash-status-value">{apiOk ? 'Operational' : 'Degraded'}</span>
          </div>
        </div>
        <div className={`ta-dash-status-card ${dsOk ? 'ta-dash-status-ok' : 'ta-dash-status-warn'}`}>
          <div className={`ta-dash-status-icon ${dsOk ? 'ta-dash-icon-ok' : 'ta-dash-icon-warn'}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></svg>
          </div>
          <div className="ta-dash-status-info">
            <span className="ta-dash-status-label">Data Store</span>
            <span className="ta-dash-status-value">{dsOk ? 'Operational' : 'Degraded'}</span>
          </div>
        </div>
        <div className="ta-dash-status-card ta-dash-status-ok">
          <div className="ta-dash-status-icon ta-dash-icon-ok">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
          </div>
          <div className="ta-dash-status-info">
            <span className="ta-dash-status-label">Uptime</span>
            <span className="ta-dash-status-value">{d.uptime || '-'}</span>
          </div>
        </div>
        <div className="ta-dash-status-card ta-dash-status-ok">
          <div className="ta-dash-status-icon ta-dash-icon-ok">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="4" width="16" height="16" rx="2" ry="2" /><rect x="9" y="9" width="6" height="6" /></svg>
          </div>
          <div className="ta-dash-status-info">
            <span className="ta-dash-status-label">Memory</span>
            <span className="ta-dash-status-value">{mem ? `${mem.heapUsed} MB` : '-'}</span>
          </div>
        </div>
      </div>
    );
  } catch {
    return <div className="ta-dash-unavailable">Unable to load System Health</div>;
  }
}

async function loadDashboardErrorOverview() {
  const headers = useAuthHeaders();
  try {
    const json = await fetchJson('/api/technical-errors', headers);
    const arr = Array.isArray(unwrap(json)) ? unwrap(json) : [];
    const total = arr.length;
    const open = arr.filter((e) => (e.status || 'OPEN') === 'OPEN').length;
    const critical = arr.filter((e) => (e.severity || '').toUpperCase() === 'CRITICAL').length;
    const resolved = arr.filter((e) => (e.status || '').toUpperCase() === 'RESOLVED').length;
    const latest = arr.length > 0 ? arr[arr.length - 1] : null;

    const latestHtml = latest
      ? <div className="ta-dash-overview-latest">
          <span className="ta-dash-latest-label">Latest Error</span>
          <div className="ta-dash-latest-detail">
            <span className="ta-error-endpoint">{escapeHtml(latest.method || '')} {escapeHtml(latest.endpoint || '')}</span>
            <span className="ta-status-code">{latest.statusCode || '-'}</span>
            <span className={`ta-severity-badge ta-severity-${severityClass(latest.severity || 'LOW')}`}>{latest.severity || '-'}</span>
            <span className="ta-timestamp-text">dashTimeShort(latest.timestamp || latest.createdAt)</span>
          </div>
        </div>
      : null;

    return (
      <div className="ta-dash-overview-panel">
        <div className="ta-dash-overview-header">
          <h3>Error Overview</h3>
          <a href="#" className="ta-dash-view-link" onClick={() => {}}>View Error Monitoring &rarr;</a>
        </div>
        <div className="ta-dash-overview-stats">
          <div className="ta-dash-stat"><span className="ta-dash-stat-value">{total}</span><span className="ta-dash-stat-label">Total</span></div>
          <div className="ta-dash-stat"><span className="ta-dash-stat-value ta-dash-stat-warn">{open}</span><span className="ta-dash-stat-label">Open</span></div>
          <div className="ta-dash-stat"><span className="ta-dash-stat-value ta-dash-stat-danger">{critical}</span><span className="ta-dash-stat-label">Critical</span></div>
          <div className="ta-dash-stat"><span className="ta-dash-stat-value ta-dash-stat-ok">{resolved}</span><span className="ta-dash-stat-label">Resolved</span></div>
        </div>
        {latestHtml}
        {total === 0 ? <div className="ta-dash-overview-empty">No errors recorded.</div> : null}
      </div>
    );
  } catch {
    return <div className="ta-dash-unavailable">Unable to load Error Overview</div>;
  }
}

async function loadDashboardSecurityOverview() {
  const headers = useAuthHeaders();
  try {
    const json = await fetchJson('/api/security-events', headers);
    const arr = Array.isArray(unwrap(json)) ? unwrap(json) : [];
    const failedLogins = arr.filter((e) => (e.eventType || '').toUpperCase() === 'FAILED_LOGIN').length;
    const authFailures = arr.filter((e) => (e.eventType || '').toUpperCase() === 'AUTH_FAILURE').length;
    const forbidden = arr.filter((e) => (e.eventType || '').toUpperCase() === 'FORBIDDEN_ACCESS' || (e.eventType || '').toUpperCase() === 'UNAUTHORIZED_ACCESS').length;
    const total = arr.length;

    return (
      <div className="ta-dash-overview-panel">
        <div className="ta-dash-overview-header">
          <h3>Security Overview</h3>
          <a href="#" className="ta-dash-view-link" onClick={() => {}}>View Security Events &rarr;</a>
        </div>
        <div className="ta-dash-overview-stats">
          <div className="ta-dash-stat"><span className="ta-dash-stat-value">{total}</span><span className="ta-dash-stat-label">Total</span></div>
          <div className="ta-dash-stat"><span className="ta-dash-stat-value ta-dash-stat-warn">{failedLogins}</span><span className="ta-dash-stat-label">Failed Logins</span></div>
          <div className="ta-dash-stat"><span className="ta-dash-stat-value ta-dash-stat-danger">{authFailures}</span><span className="ta-dash-stat-label">Auth Failures</span></div>
          <div className="ta-dash-stat"><span className="ta-dash-stat-value ta-dash-stat-warn">{forbidden}</span><span className="ta-dash-stat-label">Forbidden</span></div>
        </div>
      </div>
    );
  } catch {
    return <div className="ta-dash-unavailable">Unable to load Security Overview</div>;
  }
}

async function loadDashboardApiPerformance() {
  const headers = useAuthHeaders();
  try {
    const json = await fetchJson('/api/technical-admin/api-metrics', headers);
    const d = unwrap(json) || {};
    const total = d.totalRequests || 0;
    const successful = d.successfulRequests || 0;
    const failed = d.failedRequests || 0;
    const errorRate = d.errorRate || 0;
    const avgTime = d.averageResponseTime || 0;
    const recent = d.recentRequests || [];

    return (
      <div>
        <div className="ta-api-metrics-grid">
          <div className="ta-api-metric-card">
            <div className="ta-api-metric-card-header">
              <span className="ta-api-metric-label">Total Requests</span>
              <div className="ta-api-metric-icon ta-api-metric-icon-blue">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>
              </div>
            </div>
            <div className="ta-api-metric-value">{total.toLocaleString()}</div>
          </div>
          <div className="ta-api-metric-card">
            <div className="ta-api-metric-card-header">
              <span className="ta-api-metric-label">Successful</span>
              <div className="ta-api-metric-icon ta-api-metric-icon-green">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
              </div>
            </div>
            <div className="ta-api-metric-value ta-api-metric-value-green">{successful.toLocaleString()}</div>
          </div>
          <div className="ta-api-metric-card">
            <div className="ta-api-metric-card-header">
              <span className="ta-api-metric-label">Failed</span>
              <div className="ta-api-metric-icon ta-api-metric-icon-red">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
              </div>
            </div>
            <div className="ta-api-metric-value ta-api-metric-value-red">{failed.toLocaleString()}</div>
          </div>
          <div className="ta-api-metric-card">
            <div className="ta-api-metric-card-header">
              <span className="ta-api-metric-label">Error Rate</span>
              <div className="ta-api-metric-icon ta-api-metric-icon-orange">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
              </div>
            </div>
            <div className="ta-api-metric-value ta-api-metric-value-orange">{errorRate}%</div>
          </div>
          <div className="ta-api-metric-card">
            <div className="ta-api-metric-card-header">
              <span className="ta-api-metric-label">Avg Response Time</span>
              <div className="ta-api-metric-icon ta-api-metric-icon-purple">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
              </div>
            </div>
            <div className="ta-api-metric-value ta-api-metric-value-purple">{avgTime} ms</div>
          </div>
        </div>

        <div className="ta-api-recent-section">
          <div className="ta-api-recent-header">
            <h3>Recent API Requests</h3>
            <span className="ta-api-recent-count">{recent.length} of {total.toLocaleString()} shown</span>
          </div>
          {recent.length === 0 ? (
            <div className="ta-empty-state">No API requests recorded yet.</div>
          ) : (
            <table className="ta-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Method</th>
                  <th>Endpoint</th>
                  <th>Status Code</th>
                  <th>Response Time</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r, i) => {
                  const time = new Date(r.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                  const methodClass = r.method === 'GET' ? 'method-get' : r.method === 'POST' ? 'method-post' : r.method === 'PUT' ? 'method-put' : r.method === 'PATCH' ? 'method-patch' : r.method === 'DELETE' ? 'method-delete' : '';
                  const statusClass = r.statusCode >= 200 && r.statusCode < 300 ? 'status-success' : r.statusCode >= 400 ? 'status-error' : 'status-warn';
                  return (
                    <tr key={i}>
                      <td className="ta-timestamp-text">{escapeHtml(time)}</td>
                      <td><span className={`ta-method-badge ${methodClass}`}>{escapeHtml(r.method)}</span></td>
                      <td className="ta-error-endpoint">{escapeHtml(r.endpoint)}</td>
                      <td><span className={`ta-status-code ${statusClass}`}>{r.statusCode}</span></td>
                      <td className="ta-response-time-cell">{r.responseTime} ms</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  } catch {
    return <div className="ta-error-state">Failed to load API monitoring data.</div>;
  }
}

async function loadDashboardRecentActivity() {
  const headers = useAuthHeaders();
  try {
    const json = await fetchJson('/api/technical-admin/recent-activity', headers);
    const items = Array.isArray(unwrap(json)) ? unwrap(json) : [];
    if (items.length === 0) return <div className="ta-empty-state">No recent activity.</div>;
    return (
      <div className="ta-recent-activity">
        <div className="ta-recent-header">
          <h3>Recent Activity</h3>
        </div>
        <table className="ta-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Event</th>
              <th>User</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i}>
                <td className="ta-timestamp-text">{escapeHtml(item.time || item.timestamp || '-')}</td>
                <td>{escapeHtml(item.event || item.type || '-')}</td>
                <td>{escapeHtml(item.user || '-')}</td>
                <td>{escapeHtml(item.ip || '-')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  } catch {
    return <div className="ta-empty-state">Unable to load recent activity.</div>;
  }
}

function dashTimeShort(dateStr) {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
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
  const [data, setData] = useState(null);

  useEffect(() => {
    loadSystemHealth().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="ta-content-section">{loadingText('Checking system health...')}</div>;

  if (!data) return <div className="ta-content-section">{errorState('Unable to load System Health')}</div>;

  const {
    apiStatus, dataStoreStatus, uptime, memoryUsage,
    nodeVersion, platform, environment, serverTime,
  } = data;

  const now = new Date().toLocaleTimeString();

  return (
    <div className="ta-content-section">
      <div className="ta-page-header">
        <h2>System Health</h2>
        <button className="ta-btn-refresh" onClick={() => loadSystemHealth().then(setData)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg>
          Refresh
        </button>
      </div>

      <div className="ta-health-grid">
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

      <div className="ta-system-details">
        <div className="ta-system-details-header">
          <h3>System Details</h3>
        </div>
        <div className="ta-system-details-grid">
          <div className="ta-detail-item">
            <span className="ta-detail-label">Node Version</span>
            <span className="ta-detail-value">{nodeVersion || '-'}</span>
          </div>
          <div className="ta-detail-item">
            <span className="ta-detail-label">Platform</span>
            <span className="ta-detail-value">{platform || '-'}</span>
          </div>
          <div className="ta-detail-item">
            <span className="ta-detail-label">Environment</span>
            <span className="ta-detail-value">{environment || '-'}</span>
          </div>
          <div className="ta-detail-item">
            <span className="ta-detail-label">Server Time</span>
            <span className="ta-detail-value">{serverTime ? new Date(serverTime).toLocaleString() : '-'}</span>
          </div>
        </div>
      </div>

      <div className="ta-health-footer">
        <span className="ta-last-checked">Last checked: {now}</span>
      </div>
    </div>
  );
}

function HealthCard({ id, icon, label, status, value }) {
  return (
    <div className={`ta-health-card ta-health-card-${status}`}>
      <div className={`ta-health-card-icon ta-health-card-icon-${status}`}>{icon}</div>
      <div className="ta-health-card-content">
        <span className="ta-health-card-label">{label}</span>
        <span className={`ta-health-card-value ta-health-card-value-${status}`}>{value}</span>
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
  const [data, setData] = useState(null);

  useEffect(() => {
    loadSectionErrors().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="ta-content-section">{loadingText('Loading errors...')}</div>;

  if (!data) return <div className="ta-content-section">{errorState('Failed to load errors.')}</div>;

  if (data.length === 0) return <div className="ta-content-section">{emptyState('No errors recorded.')}</div>;

  return (
    <div className="ta-content-section">
      <div className="ta-page-header">
        <h2>Error Monitoring</h2>
      </div>
      <div className="ta-errors-container">
        <div className="ta-table-container">
          <table className="ta-errors-table">
            <thead>
              <tr>
                <th>Error ID</th>
                <th>Time</th>
                <th>Endpoint</th>
                <th>Status Code</th>
                <th>Severity</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((e, i) => (
                <tr key={i}>
                  <td className="ta-error-id">{`ERR-${String(e.id).padStart(3, '0')}`}</td>
                  <td>{formatTimestamp(e.timestamp || e.createdAt)}</td>
                  <td className="ta-error-endpoint">{escapeHtml(e.method || '') + ' ' + escapeHtml(e.endpoint || '')}</td>
                  <td><span className="ta-status-code">{e.statusCode || '-'}</span></td>
                  <td><span className={`ta-severity-badge ta-severity-${severityClass(e.severity || 'LOW')}`}>{e.severity || '-'}</span></td>
                  <td><span className={`ta-status-badge ta-status-${statusClass(e.status || 'OPEN')}`}>{e.status || '-'}</span></td>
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
    return arr;
  } catch {
    return [];
  }
}

function formatTimestamp(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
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
  const [data, setData] = useState(null);

  useEffect(() => {
    loadSectionSecurity().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="ta-content-section">{loadingText('Loading security events...')}</div>;

  if (!data) return <div className="ta-content-section">{errorState('Failed to load security events.')}</div>;

  if (data.length === 0) return <div className="ta-content-section">{emptyState('No security events recorded.')}</div>;

  return (
    <div className="ta-content-section">
      <div className="ta-page-header">
        <h2>Security Events</h2>
      </div>
      <div className="ta-security-container">
        <div className="ta-table-container">
          <table className="ta-errors-table">
            <thead>
              <tr>
                <th>Event Type</th>
                <th>Time</th>
                <th>Endpoint</th>
                <th>User</th>
                <th>IP Address</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((e, i) => (
                <tr key={i}>
                  <td><span className={`ta-event-type-badge ta-event-${eventTypeClass(e.eventType || 'other')}`}>{(e.eventType || '-').replace('_', ' ')}</span></td>
                  <td>{formatTimestamp(e.timestamp)}</td>
                  <td className="ta-error-endpoint">{escapeHtml(e.method || '') + ' ' + escapeHtml(e.endpoint || '')}</td>
                  <td>{escapeHtml(e.userId || '-')}</td>
                  <td>{escapeHtml(e.ipAddress || '-')}</td>
                  <td><span className="ta-status-code">{e.statusCode || '-'}</span></td>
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
    return arr;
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
  const [data, setData] = useState(null);

  useEffect(() => {
    loadSectionApiMetrics().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="ta-content-section">{loadingText('Loading API metrics...')}</div>;

  if (!data) return <div className="ta-content-section">{errorState('Failed to load API monitoring data.')}</div>;

  const total = data.totalRequests || 0;
  const successful = data.successfulRequests || 0;
  const failed = data.failedRequests || 0;
  const errorRate = data.errorRate || 0;
  const avgTime = data.averageResponseTime || 0;
  const recent = data.recentRequests || [];

  return (
    <div className="ta-content-section">
      <div className="ta-page-header">
        <h2>API Monitoring</h2>
      </div>
      <div id="taApiMetricsContent">
        <div className="ta-api-metrics-grid">
          <div className="ta-api-metric-card">
            <div className="ta-api-metric-card-header">
              <span className="ta-api-metric-label">Total Requests</span>
              <div className="ta-api-metric-icon ta-api-metric-icon-blue">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>
              </div>
            </div>
            <div className="ta-api-metric-value">{total.toLocaleString()}</div>
          </div>
          <div className="ta-api-metric-card">
            <div className="ta-api-metric-card-header">
              <span className="ta-api-metric-label">Successful</span>
              <div className="ta-api-metric-icon ta-api-metric-icon-green">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
              </div>
            </div>
            <div className="ta-api-metric-value ta-api-metric-value-green">{successful.toLocaleString()}</div>
          </div>
          <div className="ta-api-metric-card">
            <div className="ta-api-metric-card-header">
              <span className="ta-api-metric-label">Failed</span>
              <div className="ta-api-metric-icon ta-api-metric-icon-red">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
              </div>
            </div>
            <div className="ta-api-metric-value ta-api-metric-value-red">{failed.toLocaleString()}</div>
          </div>
          <div className="ta-api-metric-card">
            <div className="ta-api-metric-card-header">
              <span className="ta-api-metric-label">Error Rate</span>
              <div className="ta-api-metric-icon ta-api-metric-icon-orange">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
              </div>
            </div>
            <div className="ta-api-metric-value ta-api-metric-value-orange">{errorRate}%</div>
          </div>
          <div className="ta-api-metric-card">
            <div className="ta-api-metric-card-header">
              <span className="ta-api-metric-label">Avg Response Time</span>
              <div className="ta-api-metric-icon ta-api-metric-icon-purple">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
              </div>
            </div>
            <div className="ta-api-metric-value ta-api-metric-value-purple">{avgTime} ms</div>
          </div>
        </div>

        <div className="ta-api-recent-section">
          <div className="ta-api-recent-header">
            <h3>Recent API Requests</h3>
            <span className="ta-api-recent-count">{recent.length} of {total.toLocaleString()} shown</span>
          </div>
          {recent.length === 0 ? (
            <div className="ta-empty-state">No API requests recorded yet.</div>
          ) : (
            <div className="ta-table-container">
              <table className="ta-errors-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Method</th>
                    <th>Endpoint</th>
                    <th>Status Code</th>
                    <th>Response Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r, i) => {
                    const time = new Date(r.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                    const methodClass = r.method === 'GET' ? 'method-get' : r.method === 'POST' ? 'method-post' : r.method === 'PUT' ? 'method-put' : r.method === 'PATCH' ? 'method-patch' : r.method === 'DELETE' ? 'method-delete' : '';
                    const statusClass = r.statusCode >= 200 && r.statusCode < 300 ? 'status-success' : r.statusCode >= 400 ? 'status-error' : 'status-warn';
                    return (
                      <tr key={i}>
                        <td className="ta-timestamp-text">{escapeHtml(time)}</td>
                        <td><span className={`ta-method-badge ${methodClass}`}>{escapeHtml(r.method)}</span></td>
                        <td className="ta-error-endpoint">{escapeHtml(r.endpoint)}</td>
                        <td><span className={`ta-status-code ${statusClass}`}>{r.statusCode}</span></td>
                        <td className="ta-response-time-cell">{r.responseTime} ms</td>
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

  if (loading) return <div className="ta-content-section">{loadingText('Loading configuration...')}</div>;

  if (!data) return <div className="ta-content-section">{errorState('Failed to load configuration.')}</div>;

  const app = data.application || {};
  const server = data.server || {};
  const limits = data.limits || {};

  return (
    <div className="ta-content-section" id="taConfigContent">
      <div className="ta-page-header">
        <h2>Configuration</h2>
      </div>

      <div className="ta-config-section">
        <div className="ta-config-section-header">
          <div className="ta-config-section-icon ta-config-section-icon-blue">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
          </div>
          <h3>Application</h3>
        </div>
        <div className="ta-config-grid">
          <div className="ta-config-item">
            <span className="ta-config-label">Environment</span>
            <span className="ta-config-value">
              <span className={`ta-config-badge ta-config-badge-${app.environment === 'production' ? 'green' : 'blue'}`}>
                {escapeHtml(app.environment || 'Not configured')}
              </span>
            </span>
          </div>
          <div className="ta-config-item">
            <span className="ta-config-label">Node.js Version</span>
            <span className="ta-config-value">{escapeHtml(app.nodeVersion || 'Not configured')}</span>
          </div>
          <div className="ta-config-item">
            <span className="ta-config-label">Platform</span>
            <span className="ta-config-value">{escapeHtml(app.platform || 'Not configured')}</span>
          </div>
          <div className="ta-config-item">
            <span className="ta-config-label">Application Version</span>
            <span className="ta-config-value">{escapeHtml(app.version || 'Not configured')}</span>
          </div>
        </div>
      </div>

      <div className="ta-config-section">
        <div className="ta-config-section-header">
          <div className="ta-config-section-icon ta-config-section-icon-green">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="8" rx="2" ry="2" /><rect x="2" y="14" width="20" height="8" rx="2" ry="2" /><line x1="6" y1="6" x2="6.01" y2="6" /><line x1="6" y1="18" x2="6.01" y2="18" /></svg>
          </div>
          <h3>Server</h3>
        </div>
        <div className="ta-config-grid">
          <div className="ta-config-item">
            <span className="ta-config-label">Port</span>
            <span className="ta-config-value">{server.port != null ? escapeHtml(String(server.port)) : 'Not configured'}</span>
          </div>
          <div className="ta-config-item">
            <span className="ta-config-label">API Prefix</span>
            <span className="ta-config-value"><span className="ta-config-code">{escapeHtml(server.apiPrefix || 'Not configured')}</span></span>
          </div>
          <div className="ta-config-item">
            <span className="ta-config-label">Host</span>
            <span className="ta-config-value">{escapeHtml(server.host || 'Not configured')}</span>
          </div>
        </div>
      </div>

      <div className="ta-config-section">
        <div className="ta-config-section-header">
          <div className="ta-config-section-icon ta-config-section-icon-orange">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
          </div>
          <h3>Limits</h3>
        </div>
        <div className="ta-config-grid">
          <div className="ta-config-item">
            <span className="ta-config-label">Maximum File Size</span>
            <span className="ta-config-value">{escapeHtml(limits.maxFileSize || 'Not configured')}</span>
          </div>
          <div className="ta-config-item">
            <span className="ta-config-label">Rate Limit (Max Requests)</span>
            <span className="ta-config-value">{limits.rateLimitMax != null ? escapeHtml(String(limits.rateLimitMax)) : 'Not configured'}</span>
          </div>
          <div className="ta-config-item">
            <span className="ta-config-label">Rate Limit Window</span>
            <span className="ta-config-value">{escapeHtml(limits.rateLimitWindow || 'Not configured')}</span>
          </div>
          <div className="ta-config-item">
            <span className="ta-config-label">Session Timeout</span>
            <span className="ta-config-value">{escapeHtml(limits.sessionTimeout || 'Not configured')}</span>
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
