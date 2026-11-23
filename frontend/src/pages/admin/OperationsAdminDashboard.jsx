import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { dashboardCleared, modalClosed } from '../../features/operationsAdmin/lifecycle';
import { refreshActiveSection, useSection } from '../../features/operationsAdmin/sections';
import {
  selectAlerts,
  selectHealth,
  selectIncidents,
  selectOverview,
  selectSystemErrors,
  selectUi,
} from '../../features/operationsAdmin/selectors';
import {
  addSystemErrorNote,
  assignSystemError,
  fetchSystemError,
  resolveSystemError,
  setSystemErrorStatus,
} from '../../features/operationsAdmin/slices/systemErrorsSlice';
import {
  addIncidentNote,
  assignIncident,
  fetchIncident,
  resolveIncident,
  setIncidentStatus,
  submitNewIncident,
} from '../../features/operationsAdmin/slices/incidentsSlice';
import { fetchAlert, setAlertStatus } from '../../features/operationsAdmin/slices/alertsSlice';
import {
  dashboardOpened,
  hideToast,
  openModal,
  setFilter,
  setFormError,
  setFormField,
  setSection,
  showToast,
} from '../../features/operationsAdmin/slices/uiSlice';
import './OperationsAdminDashboard.css';

// All data on this screen is read with useSelector and changed with dispatch.
export default function OperationsAdminDashboard() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, signOut } = useAuth();
  const { section: activeSection, modal } = useSelector(selectUi);

  useEffect(() => {
    // The address keeps the section (#incidents), so a link can open one directly.
    dispatch(dashboardOpened(window.location.hash.replace('#', '')));
    return () => {
      dispatch(dashboardCleared());
    };
  }, [dispatch]);

  useEffect(() => {
    window.history.replaceState(null, '', `#${activeSection}`);
  }, [activeSection]);

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'incidents', label: 'Incidents' },
    { id: 'errors', label: 'Errors' },
    { id: 'alerts', label: 'Alerts' },
    { id: 'system-health', label: 'System Health' },
  ];

  const sectionsById = {
    overview: <OverviewSection />,
    incidents: <IncidentsSection />,
    errors: <ErrorsSection />,
    alerts: <AlertsSection />,
    'system-health': <SystemHealthSection />,
  };

  function logout() {
    signOut();
    navigate('/login', { replace: true });
  }

  return (
    <div className="ops-root operations-admin-page">
      <header className="ops-header">
        <div className="ops-header-left">
          <svg width="32" height="32" viewBox="0 0 56 56" fill="none">
            <rect width="56" height="56" rx="12" fill="#EEF2FF" />
            <path d="M28 16L36 24L28 32L20 24L28 16Z" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M20 32L28 40L36 32" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h1>Operational Admin</h1>
        </div>
        <div className="ops-header-right">
          <span id="opsUserName">{user?.name || 'Admin'}</span>
          <span className="ops-role-badge">Operational Admin</span>
          <button className="ops-logout-btn" onClick={logout}>Logout</button>
        </div>
      </header>

      <nav className="ops-nav-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={`ops-nav-tab ${activeSection === t.id ? 'active' : ''}`}
            onClick={() => dispatch(setSection(t.id))}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="ops-container">
        {sectionsById[activeSection]}
      </div>

      <Toast />
      {modal && <ModalHost />}
    </div>
  );
}

function Toast() {
  const dispatch = useDispatch();
  const toast = useSelector(selectUi).toast;
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => dispatch(hideToast()), 3000);
    return () => clearTimeout(timer);
  }, [dispatch, toast]);
  return <div className={`ops-toast ${toast ? `${toast.type} show` : ''}`}>{toast?.message}</div>;
}

const isLoading = (slice) => slice.status === 'idle' || slice.status === 'loading';

function LoadError({ message }) {
  if (!message) return null;
  return <div className="ops-alert ops-load-error" role="alert">Could not load the latest data: {message}</div>;
}

function escapeHtml(text) {
  if (!text && text !== 0) return '';
  return String(text);
}

function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function loadingText(text) {
  return <div className="ops-loading">{text}</div>;
}

function emptyState(text) {
  return <div className="ops-empty-state">{text}</div>;
}

// ===================== Overview =====================

function OverviewSection() {
  const dispatch = useDispatch();
  const stats = useSelector(selectOverview);
  const incidentState = useSelector(selectIncidents);
  const alertState = useSelector(selectAlerts);
  const errorState = useSelector(selectSystemErrors);
  useSection('overview');
  const setActiveTab = (section) => dispatch(setSection(section));

  const ov = stats.data || {};
  const inc = ov.incidents || {};
  const err = ov.errors || {};
  const alt = ov.alerts || {};
  const incOpen = inc.unresolved || 0;
  const incCritical = inc.critical || 0;
  const errOpen = (err.open || 0) + (err.investigating || 0) + (err.inProgress || 0);
  const errCritical = err.critical || 0;
  const altOpen = alt.open || 0;
  const sysStatus = ov.health?.overall || '-';
  const incidents = incidentState.items;
  const alerts = alertState.items;
  const errors = errorState.items.slice(0, 10); // newest first from the server

  if (isLoading(stats)) return <div className="ops-section active">{loadingText('Loading...')}</div>;

  return (
    <div id="section-overview" className="ops-section active">
      <LoadError message={stats.error || incidentState.error || alertState.error || errorState.error} />
      <div className="ops-stats-grid">
        <div className="ops-stat-card critical" onClick={() => setActiveTab('incidents')}>
          <div className="ops-stat-value">{incOpen}</div>
          <div className="ops-stat-label">Open Incidents</div>
        </div>
        <div className="ops-stat-card warning" onClick={() => setActiveTab('incidents')}>
          <div className="ops-stat-value">{incCritical}</div>
          <div className="ops-stat-label">Critical Incidents</div>
        </div>
        <div className="ops-stat-card danger" onClick={() => setActiveTab('errors')}>
          <div className="ops-stat-value">{errOpen}</div>
          <div className="ops-stat-label">Open Errors</div>
        </div>
        <div className="ops-stat-card critical" onClick={() => setActiveTab('errors')}>
          <div className="ops-stat-value">{errCritical}</div>
          <div className="ops-stat-label">Critical Errors</div>
        </div>
        <div className="ops-stat-card info" onClick={() => setActiveTab('alerts')}>
          <div className="ops-stat-value">{altOpen}</div>
          <div className="ops-stat-label">Open Alerts</div>
        </div>
        <div className="ops-stat-card" onClick={() => setActiveTab('system-health')}>
          <div className="ops-stat-value" style={{ fontSize: 20 }}>{sysStatus}</div>
          <div className="ops-stat-label">System Status</div>
        </div>
      </div>

      <div className="ops-card">
        <div className="ops-card-header">
          <h2>Open Incidents</h2>
          <button className="ops-btn ops-btn-primary ops-btn-sm" onClick={() => setActiveTab('incidents')}>View All</button>
        </div>
        <div className="ops-table-container" id="ovIncidents">
          {incidents.length === 0 ? (
            <div className="ops-empty-state"><p>No open incidents</p></div>
          ) : (
            <table className="ops-table">
              <thead><tr><th>ID</th><th>Title</th><th>Severity</th><th>Status</th><th>Module</th></tr></thead>
              <tbody>
                {incidents.slice(0, 8).map((i) => (
                  <tr key={i.id}>
                    <td><code style={{ fontSize: 12, color: '#4F46E5' }}>{escapeHtml(i.incidentId)}</code></td>
                    <td>{escapeHtml(i.title)}</td>
                    <td><span className={`ops-badge ${i.severity}`}>{i.severity}</span></td>
                    <td><span className={`ops-badge ${i.status}`}>{i.status}</span></td>
                    <td><span className="ops-badge">{escapeHtml(i.module)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="ops-card">
        <div className="ops-card-header">
          <h2>Active Alerts</h2>
          <button className="ops-btn ops-btn-primary ops-btn-sm" onClick={() => setActiveTab('alerts')}>View All</button>
        </div>
        <div className="ops-table-container" id="ovAlerts">
          {alerts.length === 0 ? (
            <div className="ops-empty-state"><p>No active alerts</p></div>
          ) : (
            <table className="ops-table">
              <thead><tr><th>ID</th><th>Title</th><th>Severity</th><th>Source</th><th>Occurrences</th></tr></thead>
              <tbody>
                {alerts.slice(0, 8).map((a) => (
                  <tr key={a.id}>
                    <td><code style={{ fontSize: 12, color: '#4F46E5' }}>{escapeHtml(a.alertId)}</code></td>
                    <td>{escapeHtml(a.title)}</td>
                    <td><span className={`ops-badge ${a.severity}`}>{a.severity}</span></td>
                    <td><span className="ops-badge">{escapeHtml(a.source)}</span></td>
                    <td>{a.occurrenceCount || 1}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="ops-card">
        <div className="ops-card-header">
          <h2>Recent Errors</h2>
          <button className="ops-btn ops-btn-primary ops-btn-sm" onClick={() => setActiveTab('errors')}>View All</button>
        </div>
        <div className="ops-table-container" id="recentErrors">
          {errors.length === 0 ? (
            <div className="ops-empty-state"><p>No system errors recorded yet</p></div>
          ) : (
            <table className="ops-table">
              <thead><tr><th>Error ID</th><th>Title</th><th>Module</th><th>Severity</th><th>Status</th><th>Created</th></tr></thead>
              <tbody>
                {errors.slice(0, 10).map((e) => (
                  <tr key={e.id} className={e.severity === 'Critical' ? 'ops-error-row-critical' : ''}>
                    <td><code style={{ fontSize: 12, color: '#4F46E5' }}>{escapeHtml(e.errorId)}</code></td>
                    <td>{escapeHtml(e.title)}</td>
                    <td><span className="ops-badge">{escapeHtml(e.module)}</span></td>
                    <td><span className={`ops-badge ${e.severity}`}>{e.severity}</span></td>
                    <td><span className={`ops-badge ${e.status}`}>{e.status}</span></td>
                    <td>{formatDateTime(e.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ===================== Incidents =====================

function RefreshButton({ refreshing, onClick }) {
  return (
    <button className="ops-btn ops-btn-secondary ops-btn-sm" onClick={onClick} disabled={refreshing}>
      {refreshing ? 'Refreshing...' : 'Refresh'}
    </button>
  );
}

function IncidentsSection() {
  const dispatch = useDispatch();
  const listState = useSelector(selectIncidents);
  const { search, severity, status, category, page } = useSelector(selectUi).filters.incidents;
  const refresh = useSection('incidents');
  const incidents = listState.items;
  const totalPages = listState.totalPages || 1;
  const loading = isLoading(listState);
  const refreshing = listState.refreshing;
  const filterSetter = (name) => (e) => dispatch(setFilter({ section: 'incidents', name, value: e.target.value }));
  const setPage = (value) => dispatch(setFilter({ section: 'incidents', name: 'page', value }));
  const openCreateIncidentModal = () => dispatch(openModal({ type: 'incidentCreate' }));
  const openIncidentModal = (id) => {
    dispatch(openModal({ type: 'incident', id }));
    dispatch(fetchIncident(id));
  };

  return (
    <div id="section-incidents" className="ops-section active">
      <div className="ops-card">
        <div className="ops-card-header">
          <h2>Operational Incidents</h2>
          <div className="ops-btn-group">
            <RefreshButton refreshing={refreshing} onClick={refresh} />
            <button className="ops-btn ops-btn-primary ops-btn-sm" onClick={openCreateIncidentModal}>New Incident</button>
          </div>
        </div>
        <div className="ops-filters">
          <input type="text" className="ops-search-input" placeholder="Search by ID or title..." value={search} onChange={filterSetter('search')} />
          <select className="ops-filter-select" value={severity} onChange={filterSetter('severity')}>
            <option value="">All Severity</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
          <select className="ops-filter-select" value={status} onChange={filterSetter('status')}>
            <option value="">All Status</option>
            <option value="OPEN">OPEN</option>
            <option value="INVESTIGATING">INVESTIGATING</option>
            <option value="RESOLVED">RESOLVED</option>
            <option value="IGNORED">IGNORED</option>
          </select>
          <select className="ops-filter-select" value={category} onChange={filterSetter('category')}>
            <option value="">All Categories</option>
            <option value="API">API</option>
            <option value="DATABASE">DATABASE</option>
            <option value="AUTHENTICATION">AUTHENTICATION</option>
            <option value="AUTHORIZATION">AUTHORIZATION</option>
            <option value="NETWORK">NETWORK</option>
            <option value="SERVICE">SERVICE</option>
            <option value="THIRD_PARTY">THIRD_PARTY</option>
            <option value="UNKNOWN">UNKNOWN</option>
          </select>
        </div>
        <LoadError message={listState.error} />
        <div className="ops-table-container-large" id="incidentsList">
          {loading ? loadingText('Loading...') : incidents.length === 0 ? emptyState('No incidents found') : (
            <table className="ops-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Description</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Category</th>
                  <th>Module</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((i) => (
                  <tr key={i.id} className={i.severity === 'CRITICAL' ? 'ops-error-row-critical' : ''}>
                    <td><code style={{ fontSize: 12, color: '#4F46E5' }}>{escapeHtml(i.incidentId)}</code></td>
                    <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={i.title}>{escapeHtml(i.title)}</td>
                    <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={i.description}>{escapeHtml(i.description)}</td>
                    <td><span className={`ops-badge ${i.severity}`}>{i.severity}</span></td>
                    <td><span className={`ops-badge ${i.status}`}>{i.status}</span></td>
                    <td><span className="ops-badge">{escapeHtml(i.category)}</span></td>
                    <td><span className="ops-badge">{escapeHtml(i.module)}</span></td>
                    <td style={{ fontSize: 12 }}>{formatDateTime(i.createdAt)}</td>
                    <td>
                      <button className="ops-btn ops-btn-primary ops-btn-sm" onClick={() => openIncidentModal(i.id)}>Manage</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {totalPages > 1 && (
          <div className="ops-pagination">
            {page > 1 && <button className="ops-btn ops-btn-secondary ops-btn-sm" onClick={() => setPage(page - 1)}>Previous</button>}
            <span>Page {page} of {totalPages}</span>
            {page < totalPages && <button className="ops-btn ops-btn-secondary ops-btn-sm" onClick={() => setPage(page + 1)}>Next</button>}
          </div>
        )}
      </div>
    </div>
  );
}

// ===================== Errors =====================

function ErrorsSection() {
  const dispatch = useDispatch();
  const listState = useSelector(selectSystemErrors);
  const { filters, errorModules: modules } = useSelector(selectUi);
  const { search, severity, status, module } = filters.errors;
  const refresh = useSection('errors');
  const loading = isLoading(listState);
  const refreshing = listState.refreshing;
  const set = (name) => (e) => dispatch(setFilter({ section: 'errors', name, value: e.target.value }));
  // The API matches modules by substring ("admin" also returns "technical-admin");
  // the dropdown picks one module, so narrow to an exact match.
  const errors = listState.items.filter((e) => !module || e.module === module);
  const openErrorModal = (id) => {
    dispatch(openModal({ type: 'error', id }));
    dispatch(fetchSystemError(id));
  };

  return (
    <div id="section-errors" className="ops-section active">
      <div className="ops-card">
        <div className="ops-card-header">
          <h2>Error Monitoring</h2>
          <RefreshButton refreshing={refreshing} onClick={refresh} />
        </div>
        <div className="ops-filters">
          <input type="text" className="ops-search-input" placeholder="Search by Error ID or Title..." value={search} onChange={set('search')} />
          <select className="ops-filter-select" value={severity} onChange={set('severity')}>
            <option value="">All Severity</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <select className="ops-filter-select" value={status} onChange={set('status')}>
            <option value="">All Status</option>
            <option value="Open">Open</option>
            <option value="Investigating">Investigating</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </select>
          <select className="ops-filter-select" value={module} onChange={set('module')}>
            <option value="">All Modules</option>
            {modules.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <LoadError message={listState.error} />
        <div className="ops-table-container-large" id="systemErrorsList">
          {loading ? loadingText('Loading...') : errors.length === 0 ? emptyState('No system errors match these filters') : (
            <table className="ops-table">
              <thead>
                <tr>
                  <th>Error ID</th>
                  <th>Title</th>
                  <th>Module</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {errors.map((e) => (
                  <tr key={e.id} className={e.severity === 'Critical' ? 'ops-error-row-critical' : ''}>
                    <td><code style={{ fontSize: 12, color: '#4F46E5' }}>{escapeHtml(e.errorId)}</code></td>
                    <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={e.title}>{escapeHtml(e.title)}</td>
                    <td><span className="ops-badge">{escapeHtml(e.module)}</span></td>
                    <td><span className={`ops-badge ${e.severity}`}>{e.severity}</span></td>
                    <td><span className={`ops-badge ${e.status}`}>{e.status}</span></td>
                    <td>{formatDateTime(e.createdAt)}</td>
                    <td>
                      <button className="ops-btn ops-btn-primary ops-btn-sm" onClick={() => openErrorModal(e.id)}>Manage</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ===================== Alerts =====================

function AlertsSection() {
  const dispatch = useDispatch();
  const listState = useSelector(selectAlerts);
  const { search, severity, status, source } = useSelector(selectUi).filters.alerts;
  const refresh = useSection('alerts');
  const loading = isLoading(listState);
  const refreshing = listState.refreshing;
  const set = (name) => (e) => dispatch(setFilter({ section: 'alerts', name, value: e.target.value }));

  // The alerts API has no search parameter, so search filters the loaded rows.
  const term = search.trim().toLowerCase();
  const alerts = listState.items.filter((a) => !term
    || [a.alertId, a.title, a.message, a.module].some((v) => String(v || '').toLowerCase().includes(term)));
  const openAlertModal = (id) => {
    dispatch(openModal({ type: 'alert', id }));
    dispatch(fetchAlert(id));
  };

  return (
    <div id="section-alerts" className="ops-section active">
      <div className="ops-card">
        <div className="ops-card-header">
          <h2>Operational Alerts</h2>
          <RefreshButton refreshing={refreshing} onClick={refresh} />
        </div>
        <div className="ops-filters">
          <input type="text" className="ops-search-input" placeholder="Search by ID or title..." value={search} onChange={set('search')} />
          <select className="ops-filter-select" value={severity} onChange={set('severity')}>
            <option value="">All Severity</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
          <select className="ops-filter-select" value={status} onChange={set('status')}>
            <option value="">All Status</option>
            <option value="OPEN">OPEN</option>
            <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
            <option value="RESOLVED">RESOLVED</option>
          </select>
          <select className="ops-filter-select" value={source} onChange={set('source')}>
            <option value="">All Sources</option>
            <option value="SYSTEM_ERROR">System Error</option>
            <option value="REPEATED_FAILURE">Repeated Failure</option>
            <option value="CRITICAL_ERROR">Critical Error</option>
          </select>
        </div>
        <LoadError message={listState.error} />
        <div className="ops-table-container-large" id="alertsList">
          {loading ? loadingText('Loading...') : alerts.length === 0 ? emptyState('No alerts found') : (
            <table className="ops-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Message</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Source</th>
                  <th>Module</th>
                  <th>Occurrences</th>
                  <th>Last Seen</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((a) => (
                  <tr key={a.id} className={a.severity === 'CRITICAL' ? 'ops-error-row-critical' : ''}>
                    <td><code style={{ fontSize: 12, color: '#4F46E5' }}>{escapeHtml(a.alertId)}</code></td>
                    <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={a.title}>{escapeHtml(a.title)}</td>
                    <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={a.message}>{escapeHtml(a.message)}</td>
                    <td><span className={`ops-badge ${a.severity}`}>{a.severity}</span></td>
                    <td><span className={`ops-badge ${a.status}`}>{a.status}</span></td>
                    <td><span className="ops-badge">{escapeHtml(a.source)}</span></td>
                    <td><span className="ops-badge">{escapeHtml(a.module)}</span></td>
                    <td>{a.occurrenceCount || 1}</td>
                    <td style={{ fontSize: 12 }}>{formatDateTime(a.lastSeenAt)}</td>
                    <td>
                      <button className="ops-btn ops-btn-primary ops-btn-sm" onClick={() => openAlertModal(a.id)}>Manage</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ===================== System Health =====================

function SystemHealthSection() {
  const healthState = useSelector(selectHealth);
  const refresh = useSection('system-health');
  const { data, refreshing } = healthState;

  if (isLoading(healthState)) return <div className="ops-section active">{loadingText('Loading...')}</div>;

  if (!data) return <div className="ops-section active">{emptyState(`Failed to load system health. ${healthState.error || ''}`)}</div>;

  const mem = data?.memory ? `${data.memory.heapUsedMb} MB` : 'N/A';
  const statusBadge = data?.overall === 'OPERATIONAL' ? (
    <span className="ops-badge operational">OPERATIONAL</span>
  ) : (
    <span className="ops-badge degraded">DEGRADED</span>
  );

  return (
    <div id="section-system-health" className="ops-section active">
      <div className="ops-card">
        <div className="ops-card-header">
          <h2>System Health</h2>
          <RefreshButton refreshing={refreshing} onClick={refresh} />
        </div>
        <LoadError message={healthState.error} />
        <div className="ops-alert" style={{ background: data?.overall === 'OPERATIONAL' ? '#D1FAE5' : '#FEF3C7', color: data?.overall === 'OPERATIONAL' ? '#059669' : '#92400E' }}>
          Overall Status: {statusBadge}
        </div>

        <div className="ops-health-grid">
          <div className="ops-health-cell">
            <div className="h-label">Uptime</div>
            <div className="h-value">{escapeHtml(data?.uptimeHuman || 'N/A')}</div>
            <div className="h-sub">Since {escapeHtml(data?.startedAt ? formatDateTime(data.startedAt) : 'N/A')}</div>
          </div>
          <div className="ops-health-cell">
            <div className="h-label">Heap Used</div>
            <div className="h-value">{escapeHtml(mem)}</div>
            <div className="h-sub">Node {escapeHtml(data?.nodeVersion || '')} on {escapeHtml(data?.platform || '')}</div>
          </div>
          <div className="ops-health-cell">
            <div className="h-label">Total Data Records</div>
            <div className="h-value">{(data?.dataVolumes?.users || 0) + (data?.dataVolumes?.tasks || 0)}</div>
            <div className="h-sub">users + tasks</div>
          </div>
          <div className="ops-health-cell">
            <div className="h-label">Error Pressure</div>
            <div className="h-value">{data?.errorPressure?.criticalErrors || 0}</div>
            <div className="h-sub">critical errors</div>
          </div>
          <div className="ops-health-cell">
            <div className="h-label">Open Incidents</div>
            <div className="h-value">{data?.openWork?.openIncidents || 0}</div>
            <div className="h-sub">still under work</div>
          </div>
          <div className="ops-health-cell">
            <div className="h-label">Open Alerts</div>
            <div className="h-value">{data?.openWork?.openAlerts || 0}</div>
            <div className="h-sub">active alerts</div>
          </div>
        </div>

        <div style={{ marginTop: 20 }}>
          <div className="ops-detail-label" style={{ marginBottom: 12 }}>Services</div>
          <div className="ops-service-list">
            {(data?.services || []).map((s) => (
              <div className="ops-service-item" key={s.name}>
                <div>
                  <div className="ops-service-name">{escapeHtml(s.name)}</div>
                  <div className="ops-service-detail">{escapeHtml(s.detail)}</div>
                </div>
                <span className={`ops-badge ${s.status === 'OPERATIONAL' ? 'operational' : 'degraded'}`}>{s.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ===================== Forms and detail panels =====================
// Every panel reads its record from the store (fetched by a thunk) and every
// button dispatches a thunk. No page reload: a reload would sign the admin out.

function ModalHost() {
  const { type } = useSelector(selectUi).modal;
  const Modal = {
    error: ErrorDetailModal,
    errorAssign: AssignModal,
    errorResolve: ResolveModal,
    errorNote: NoteModal,
    incident: IncidentDetailModal,
    incidentCreate: CreateIncidentModal,
    incidentAssign: IncidentAssignModal,
    incidentResolve: IncidentResolveModal,
    incidentNote: IncidentNoteModal,
    alert: AlertModal,
  }[type];
  return Modal ? <Modal /> : null;
}

/** Run a write thunk; on success close, show a toast and re-read the visible section. */
function useSubmit() {
  const dispatch = useDispatch();
  return async (thunk, message) => {
    const result = await dispatch(thunk);
    if (result.error) return false;
    dispatch(modalClosed());
    dispatch(showToast({ message, type: 'success' }));
    dispatch(refreshActiveSection());
    return true;
  };
}

function ModalFrame({ title, maxWidth, children, footer }) {
  const dispatch = useDispatch();
  const { formError } = useSelector(selectUi);
  return (
    <div className="ops-modal-overlay active">
      <div className="ops-modal" style={maxWidth ? { maxWidth } : undefined}>
        <div className="ops-modal-header">
          <h2>{title}</h2>
          <button className="ops-modal-close" onClick={() => dispatch(modalClosed())}>&times;</button>
        </div>
        <div className="ops-modal-body">
          {formError && <div className="ops-alert ops-load-error" role="alert">{formError}</div>}
          {children}
        </div>
        <div className="ops-modal-footer">{footer}</div>
      </div>
    </div>
  );
}

function Field({ label, name, multiline, placeholder, type = 'text' }) {
  const dispatch = useDispatch();
  const value = useSelector(selectUi).form[name];
  const onChange = (e) => dispatch(setFormField({ name, value: e.target.value }));
  return (
    <div className="ops-form-group">
      <label>{label}</label>
      {multiline
        ? <textarea placeholder={placeholder} value={value} onChange={onChange} />
        : <input type={type} placeholder={placeholder} value={value} onChange={onChange} />}
    </div>
  );
}

function Choice({ label, name, options }) {
  const dispatch = useDispatch();
  const value = useSelector(selectUi).form[name];
  return (
    <div className="ops-form-group">
      <label>{label}</label>
      <select value={value} onChange={(e) => dispatch(setFormField({ name, value: e.target.value }))}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
}

function CancelButton({ text = 'Cancel' }) {
  const dispatch = useDispatch();
  return <button className="ops-btn ops-btn-secondary" onClick={() => dispatch(modalClosed())}>{text}</button>;
}

function Detail({ label, children, style }) {
  return (
    <div style={{ marginBottom: 16, ...style }}>
      <div className="ops-detail-label">{label}</div>
      <div className="ops-detail-value">{children}</div>
    </div>
  );
}

function NotesList({ notes }) {
  if (!notes?.length) return null;
  return (
    <div style={{ marginBottom: 20 }}>
      <div className="ops-detail-label" style={{ marginBottom: 8 }}>Notes</div>
      {notes.map((n, i) => (
        <div key={i} className="ops-note-item">
          <div className="ops-note-text">{n.text}</div>
          <div className="ops-note-meta">{n.author || 'Unknown'} &middot; {formatDateTime(n.createdAt)}</div>
        </div>
      ))}
    </div>
  );
}

function LoadingPanel({ title, state }) {
  return (
    <ModalFrame title={title} footer={<CancelButton text="Close" />}>
      {state.error && !state.current ? emptyState(`Failed to load details. ${state.error}`) : loadingText('Loading...')}
    </ModalFrame>
  );
}

// ----- System errors -----

function ErrorDetailModal() {
  const dispatch = useDispatch();
  const errorState = useSelector(selectSystemErrors);
  const { form, saving } = useSelector(selectUi);
  const submit = useSubmit();
  const error = errorState.current;
  if (!error) return <LoadingPanel title="Error Details" state={errorState} />;

  const open = error.status !== 'Resolved' && error.status !== 'Closed';
  const go = (type) => dispatch(openModal({ type, id: error.id }));
  const updateStatus = () => {
    if (!form.status) {
      dispatch(setFormError('Select a status'));
      return;
    }
    submit(setSystemErrorStatus({ id: error.id, status: form.status }), 'Status updated');
  };

  return (
    <ModalFrame
      title="Error Details"
      footer={(
        <>
          <CancelButton text="Close" />
          <button className="ops-btn ops-btn-primary" onClick={() => go('errorNote')}>Add Note</button>
          {open && (
            <>
              <button className="ops-btn ops-btn-secondary" onClick={() => go('errorAssign')}>Assign</button>
              <select
                className="ops-filter-select"
                style={{ marginRight: 8 }}
                value={form.status}
                onChange={(e) => dispatch(setFormField({ name: 'status', value: e.target.value }))}
              >
                <option value="">Change Status</option>
                <option value="Open">Open</option>
                <option value="Investigating">Investigating</option>
                <option value="In Progress">In Progress</option>
                <option value="Closed">Close</option>
              </select>
              <button className="ops-btn ops-btn-primary" onClick={updateStatus} disabled={saving}>Update Status</button>
              <button className="ops-btn ops-btn-success" onClick={() => go('errorResolve')}>Mark Resolved</button>
            </>
          )}
        </>
      )}
    >
      <Detail label="Error ID"><code style={{ color: '#4F46E5' }}>{error.errorId}</code></Detail>
      <Detail label="Title">{error.title}</Detail>
      <Detail label="Type">{error.type}</Detail>
      <Detail label="Module">{error.module}</Detail>
      <Detail label="Status"><span className={`ops-badge ${error.status}`}>{error.status}</span></Detail>
      <Detail label="Status Code">{error.statusCode || 'N/A'}</Detail>
      <Detail label="Endpoint"><code style={{ fontSize: 12 }}>{error.endpoint || 'N/A'}</code></Detail>
      <Detail label="Method">{error.method || 'N/A'}</Detail>
      <Detail label="Affected User">
        {error.affectedUser || 'N/A'} {error.affectedUserRole && <span className="ops-badge">{error.affectedUserRole}</span>}
      </Detail>
      <Detail label="Assigned To">{error.assignedTo || 'Unassigned'}</Detail>
      <Detail label="Created At">{formatDateTime(error.createdAt)}</Detail>
      <Detail label="Updated At">{formatDateTime(error.updatedAt)}</Detail>
      <Detail label="Error Message" style={{ marginBottom: 20 }}>
        <div className="ops-message-box">{error.message}</div>
      </Detail>
      {error.stack && (
        <Detail label="Stack Trace" style={{ marginBottom: 20 }}>
          <div className="ops-stack-box">{error.stack}</div>
        </Detail>
      )}
      {error.resolutionNotes && <Detail label="Resolution Notes">{error.resolutionNotes}</Detail>}
      <NotesList notes={error.notes} />
      {error.statusHistory?.length > 0 && (
        <div>
          <div className="ops-detail-label" style={{ marginBottom: 8 }}>Status History</div>
          {error.statusHistory.map((h, i) => (
            <div className="ops-history-item" key={i}>
              <div className="ops-history-action">{h.from ? `${h.from} → ` : ''}{h.to}</div>
              <div className="ops-history-meta">
                {h.changedBy} &middot; {formatDateTime(h.changedAt)}{h.note ? ` · ${h.note}` : ''}
              </div>
            </div>
          ))}
        </div>
      )}
    </ModalFrame>
  );
}

function AssignModal() {
  const dispatch = useDispatch();
  const { modal, form, saving } = useSelector(selectUi);
  const submit = useSubmit();
  const save = () => {
    const assignedTo = form.assignedTo.trim();
    if (!assignedTo) return dispatch(setFormError('Enter assignee'));
    return submit(assignSystemError({ id: modal.id, assignedTo, note: form.note.trim() }), 'Error assigned');
  };
  return (
    <ModalFrame
      title="Assign Error"
      maxWidth={440}
      footer={<><CancelButton /><button className="ops-btn ops-btn-primary" onClick={save} disabled={saving}>Assign</button></>}
    >
      <Field label="Assign To" name="assignedTo" placeholder="Enter admin name or role" />
      <Field label="Note (optional)" name="note" multiline placeholder="Add a note about this assignment" />
    </ModalFrame>
  );
}

function ResolveModal() {
  const dispatch = useDispatch();
  const { modal, form, saving } = useSelector(selectUi);
  const submit = useSubmit();
  const save = () => {
    const resolutionNotes = form.resolutionNotes.trim();
    if (!resolutionNotes) return dispatch(setFormError('Enter resolution notes'));
    return submit(resolveSystemError({ id: modal.id, resolutionNotes }), 'Error resolved');
  };
  return (
    <ModalFrame
      title="Mark as Resolved"
      maxWidth={440}
      footer={<><CancelButton /><button className="ops-btn ops-btn-success" onClick={save} disabled={saving}>Mark Resolved</button></>}
    >
      <Field label="Resolution Notes *" name="resolutionNotes" multiline placeholder="Describe how this error was resolved..." />
    </ModalFrame>
  );
}

function NoteModal() {
  const dispatch = useDispatch();
  const { modal, form, saving } = useSelector(selectUi);
  const submit = useSubmit();
  const save = () => {
    const note = form.note.trim();
    if (!note) return dispatch(setFormError('Enter a note'));
    return submit(addSystemErrorNote({ id: modal.id, note }), 'Note added');
  };
  return (
    <ModalFrame
      title="Add Note"
      maxWidth={440}
      footer={<><CancelButton /><button className="ops-btn ops-btn-primary" onClick={save} disabled={saving}>Add Note</button></>}
    >
      <Field label="Note *" name="note" multiline placeholder="Enter your note..." />
    </ModalFrame>
  );
}

// ----- Incidents -----

const INCIDENT_STATUSES = ['OPEN', 'INVESTIGATING', 'RESOLVED', 'IGNORED'];

function IncidentDetailModal() {
  const dispatch = useDispatch();
  const incidentState = useSelector(selectIncidents);
  const { form, saving } = useSelector(selectUi);
  const submit = useSubmit();
  const incident = incidentState.current;
  if (!incident) return <LoadingPanel title="Incident Details" state={incidentState} />;

  const open = incident.status !== 'RESOLVED' && incident.status !== 'IGNORED';
  const go = (type) => dispatch(openModal({ type, id: incident.id }));
  const updateStatus = () => {
    if (!form.status) return dispatch(setFormError('Select a status'));
    return submit(setIncidentStatus({ id: incident.id, status: form.status }), 'Status updated');
  };

  return (
    <ModalFrame
      title="Incident Details"
      footer={(
        <>
          <CancelButton text="Close" />
          {open && (
            <>
              <button className="ops-btn ops-btn-primary" onClick={() => go('incidentNote')}>Add Note</button>
              <button className="ops-btn ops-btn-secondary" onClick={() => go('incidentAssign')}>Assign</button>
              <select
                className="ops-filter-select"
                style={{ marginRight: 8 }}
                value={form.status}
                onChange={(e) => dispatch(setFormField({ name: 'status', value: e.target.value }))}
              >
                <option value="">Change Status</option>
                {INCIDENT_STATUSES.filter((s) => s !== 'RESOLVED').map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button className="ops-btn ops-btn-primary" onClick={updateStatus} disabled={saving}>Update Status</button>
              <button className="ops-btn ops-btn-success" onClick={() => go('incidentResolve')}>Mark Resolved</button>
            </>
          )}
        </>
      )}
    >
      <Detail label="Incident ID"><code style={{ color: '#4F46E5' }}>{incident.incidentId}</code></Detail>
      <Detail label="Title">{incident.title}</Detail>
      <Detail label="Description">{incident.description}</Detail>
      <div className="ops-detail-grid">
        <div className="ops-detail-item"><div className="ops-detail-label">Severity</div><div className="ops-detail-value"><span className={`ops-badge ${incident.severity}`}>{incident.severity}</span></div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">Status</div><div className="ops-detail-value"><span className={`ops-badge ${incident.status}`}>{incident.status}</span></div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">Category</div><div className="ops-detail-value">{incident.category}</div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">Module</div><div className="ops-detail-value">{incident.module}</div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">Owner</div><div className="ops-detail-value">{incident.owner || 'Unassigned'}</div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">Affected Users</div><div className="ops-detail-value">{incident.affectedUserCount || 0}</div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">First Seen</div><div className="ops-detail-value">{formatDateTime(incident.firstSeenAt)}</div></div>
      </div>
      {incident.resolutionNotes && <Detail label="Resolution Notes" style={{ marginTop: 16 }}>{incident.resolutionNotes}</Detail>}
      <div style={{ marginTop: 16 }}><NotesList notes={incident.notes} /></div>
    </ModalFrame>
  );
}

function CreateIncidentModal() {
  const dispatch = useDispatch();
  const { form, saving } = useSelector(selectUi);
  const submit = useSubmit();
  const save = () => {
    const title = form.title.trim();
    if (!title) return dispatch(setFormError('Enter a title'));
    return submit(submitNewIncident({
      title,
      description: form.description.trim() || undefined,
      category: form.category,
      severity: form.severity,
      module: form.module.trim() || undefined,
    }), 'Incident created');
  };
  const categories = ['SERVICE', 'API', 'DATABASE', 'AUTHENTICATION', 'AUTHORIZATION', 'NETWORK', 'THIRD_PARTY', 'UNKNOWN'];
  const severities = ['MEDIUM', 'LOW', 'HIGH', 'CRITICAL'];
  return (
    <ModalFrame
      title="New Operational Incident"
      maxWidth={520}
      footer={<><CancelButton /><button className="ops-btn ops-btn-primary" onClick={save} disabled={saving}>Create Incident</button></>}
    >
      <Field label="Title *" name="title" placeholder="e.g. Task assignment service is failing" />
      <Field label="Description" name="description" multiline placeholder="Describe the operational issue..." />
      <Choice label="Category" name="category" options={categories.map((c) => [c, c])} />
      <Choice label="Severity" name="severity" options={severities.map((c) => [c, c])} />
      <Field label="Module" name="module" placeholder="e.g. tasks" />
    </ModalFrame>
  );
}

function IncidentAssignModal() {
  const dispatch = useDispatch();
  const { modal, form, saving } = useSelector(selectUi);
  const submit = useSubmit();
  const save = () => {
    const owner = form.assignedTo.trim();
    if (!owner) return dispatch(setFormError('Enter assignee'));
    return submit(assignIncident({ id: modal.id, owner, note: form.note.trim() }), 'Incident assigned');
  };
  return (
    <ModalFrame
      title="Assign Incident"
      maxWidth={440}
      footer={<><CancelButton /><button className="ops-btn ops-btn-primary" onClick={save} disabled={saving}>Assign</button></>}
    >
      <Field label="Assign To (Operational Owner)" name="assignedTo" placeholder="e.g. On-call Ops Engineer" />
      <Field label="Note (optional)" name="note" multiline placeholder="Add a note..." />
    </ModalFrame>
  );
}

function IncidentResolveModal() {
  const dispatch = useDispatch();
  const { modal, form, saving } = useSelector(selectUi);
  const submit = useSubmit();
  const save = () => {
    const resolutionNotes = form.resolutionNotes.trim();
    if (!resolutionNotes) return dispatch(setFormError('Enter resolution notes'));
    return submit(resolveIncident({ id: modal.id, resolutionNotes }), 'Incident resolved');
  };
  return (
    <ModalFrame
      title="Resolve Incident"
      maxWidth={440}
      footer={<><CancelButton /><button className="ops-btn ops-btn-success" onClick={save} disabled={saving}>Mark Resolved</button></>}
    >
      <Field label="Resolution Notes *" name="resolutionNotes" multiline placeholder="Describe how this incident was resolved..." />
    </ModalFrame>
  );
}

function IncidentNoteModal() {
  const dispatch = useDispatch();
  const { modal, form, saving } = useSelector(selectUi);
  const submit = useSubmit();
  const save = () => {
    const note = form.note.trim();
    if (!note) return dispatch(setFormError('Enter a note'));
    return submit(addIncidentNote({ id: modal.id, note }), 'Note added');
  };
  return (
    <ModalFrame
      title="Add Note"
      maxWidth={440}
      footer={<><CancelButton /><button className="ops-btn ops-btn-primary" onClick={save} disabled={saving}>Add Note</button></>}
    >
      <Field label="Note *" name="note" multiline placeholder="Enter your note..." />
    </ModalFrame>
  );
}

// ----- Alerts -----

function AlertModal() {
  const dispatch = useDispatch();
  const alertState = useSelector(selectAlerts);
  const { form, saving } = useSelector(selectUi);
  const submit = useSubmit();
  const a = alertState.current;

  // The status picker starts at the alert's current status once it has loaded.
  useEffect(() => {
    if (a?.status) dispatch(setFormField({ name: 'status', value: a.status }));
  }, [dispatch, a?.id, a?.status]);

  if (!a) return <LoadingPanel title="Alert Status" state={alertState} />;

  const save = () => submit(setAlertStatus({ id: a.id, status: form.status || a.status, note: form.note.trim() }), 'Alert updated');
  return (
    <ModalFrame
      title="Alert Status"
      maxWidth={440}
      footer={<><CancelButton text="Close" /><button className="ops-btn ops-btn-primary" onClick={save} disabled={saving}>Update Status</button></>}
    >
      <Detail label="Alert ID"><code style={{ color: '#4F46E5' }}>{a.alertId}</code></Detail>
      <Detail label="Title">{a.title}</Detail>
      <Detail label="Message">{a.message}</Detail>
      <div className="ops-detail-grid">
        <div className="ops-detail-item"><div className="ops-detail-label">Severity</div><div className="ops-detail-value"><span className={`ops-badge ${a.severity}`}>{a.severity}</span></div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">Status</div><div className="ops-detail-value"><span className={`ops-badge ${a.status}`}>{a.status}</span></div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">Source</div><div className="ops-detail-value">{a.source}</div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">Module</div><div className="ops-detail-value">{a.module}</div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">Occurrences</div><div className="ops-detail-value">{a.occurrenceCount || 1}</div></div>
        <div className="ops-detail-item"><div className="ops-detail-label">First Seen</div><div className="ops-detail-value">{formatDateTime(a.firstSeenAt)}</div></div>
      </div>
      <Choice label="Set Status" name="status" options={['OPEN', 'ACKNOWLEDGED', 'RESOLVED'].map((s) => [s, s])} />
      <Field label="Note (optional)" name="note" multiline placeholder="Add a resolution note..." />
    </ModalFrame>
  );
}
