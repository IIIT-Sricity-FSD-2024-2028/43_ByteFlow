import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './OperationsAdminDashboard.css';

export default function OperationsAdminDashboard() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState(() => {
    const hash = window.location.hash.replace('#', '');
    return ['overview', 'incidents', 'errors', 'alerts', 'system-health'].includes(hash) ? hash : 'overview';
  });
  const [userName, setUserName] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const storedRole = localStorage.getItem('userRole');
    if (storedRole !== 'OperationsAdmin' && storedRole !== 'Superuser') {
      alert('Access denied');
      navigate('/admin-role-select');
      return;
    }
    setUserName(localStorage.getItem('userName') || 'Admin');
  }, [navigate]);

  useEffect(() => {
    window.history.replaceState(null, '', `#${activeSection}`);
    window.__opsSetSection = setActiveSection;
    return () => { delete window.__opsSetSection; };
  }, [activeSection]);

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'incidents', label: 'Incidents' },
    { id: 'errors', label: 'Errors' },
    { id: 'alerts', label: 'Alerts' },
    { id: 'system-health', label: 'System Health' },
  ];

  const sectionsById = {
    overview: <OverviewSection refreshKey={refreshKey} />,
    incidents: <IncidentsSection refreshKey={refreshKey} />,
    errors: <ErrorsSection refreshKey={refreshKey} />,
    alerts: <AlertsSection refreshKey={refreshKey} />,
    'system-health': <SystemHealthSection refreshKey={refreshKey} />,
  };

  function logout() {
    localStorage.clear();
    window.location.assign('/select-role'); // full reload so no stale auth context survives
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
          <span id="opsUserName">{userName}</span>
          <span className="ops-role-badge">Operational Admin</span>
          <button className="ops-logout-btn" onClick={logout}>Logout</button>
        </div>
      </header>

      <nav className="ops-nav-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={`ops-nav-tab ${activeSection === t.id ? 'active' : ''}`}
            onClick={() => setActiveSection(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="ops-container">
        {sectionsById[activeSection]}
      </div>

      <div className="ops-toast" id="opsToast" />

      <ErrorDetailModal />
      <AssignModal />
      <ResolveModal />
      <NoteModal />
      <IncidentDetailModal />
      <CreateIncidentModal />
      <IncidentAssignModal />
      <IncidentResolveModal />
      <IncidentNoteModal />
      <AlertModal />
    </div>
  );
}

// The backend derives the caller from the JWT, so send the real session token
// (this used to fall back to a hard-coded OperationsAdmin id without a token).
function useAuthHeaders() {
  const token = localStorage.getItem('accessToken');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchJson(url, headers) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`API returned ${res.status}`);
  return unwrapData(await res.json());
}

function unwrapData(json) {
  if (json && typeof json === 'object' && 'success' in json && 'data' in json) {
    return json.data;
  }
  return json;
}

function toList(data) {
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.items) ? data.items : [];
}

function escapeHtml(text) {
  if (!text && text !== 0) return '';
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function showToast(message, type = 'info') {
  const toast = document.getElementById('opsToast');
  if (!toast) return;
  toast.textContent = message;
  toast.className = `ops-toast ${type} show`;
  setTimeout(() => { toast.className = 'ops-toast'; }, 3000);
}

function loadingText(text) {
  return <div className="ops-loading">{text}</div>;
}

function emptyState(text) {
  return <div className="ops-empty-state">{text}</div>;
}

// ===================== Overview =====================

function OverviewSection({ refreshKey }) {
  const [incidents, setIncidents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [errors, setErrors] = useState([]);
  const [incOpen, setIncOpen] = useState(0);
  const [incCritical, setIncCritical] = useState(0);
  const [errOpen, setErrOpen] = useState(0);
  const [errCritical, setErrCritical] = useState(0);
  const [altOpen, setAltOpen] = useState(0);
  const [sysStatus, setSysStatus] = useState('-');

  useEffect(() => {
    loadOverview().then((overview) => {
      if (overview) {
        const inc = overview.incidents || {};
        const err = overview.errors || {};
        const alt = overview.alerts || {};
        const health = overview.health || {};

        setIncOpen(inc.unresolved || 0);
        setIncCritical(inc.critical || 0);
        setErrOpen((err.open || 0) + (err.investigating || 0) + (err.inProgress || 0));
        setErrCritical(err.critical || 0);
        setAltOpen(alt.open || 0);
        setSysStatus(health.overall || '-');
      }
      loadOvIncidents().then(setIncidents);
      loadOvAlerts().then(setAlerts);
      loadRecentErrors().then(setErrors);
    });
  }, [refreshKey]);

  return (
    <div id="section-overview" className="ops-section active">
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

function setActiveTab(section) {
  if (window.__opsSetSection) window.__opsSetSection(section);
}

async function loadOverview() {
  try {
    const res = await fetch('/api/operations/dashboard', { headers: useAuthHeaders() });
    if (!res.ok) throw new Error();
    const json = await res.json();
    const data = unwrapData(json);
    return data;
  } catch (e) {
    console.error('loadOverview failed', e);
    return null;
  }
}

async function loadOvIncidents() {
  try {
    const res = await fetch('/api/operations/incidents?status=OPEN&limit=5', { headers: useAuthHeaders() });
    if (!res.ok) throw new Error();
    const json = await res.json();
    const data = unwrapData(json);
    const items = (data && (data.items || data)) || [];
    return items;
  } catch (e) {
    console.error('loadOvIncidents failed', e);
    return [];
  }
}

async function loadOvAlerts() {
  try {
    const res = await fetch('/api/operations/alerts?status=OPEN&limit=5', { headers: useAuthHeaders() });
    if (!res.ok) throw new Error();
    const json = await res.json();
    const data = unwrapData(json);
    const items = (data && (data.items || data)) || [];
    return items;
  } catch (e) {
    console.error('loadOvAlerts failed', e);
    return [];
  }
}

async function loadRecentErrors() {
  try {
    const res = await fetch('/api/operations/system-errors', { headers: useAuthHeaders() });
    if (!res.ok) throw new Error();
    const json = await res.json();
    const errors = Array.isArray(json) ? json : (json.data || []);
    return errors.slice(0, 10);
  } catch (e) {
    console.error('loadRecentErrors failed', e);
    return [];
  }
}

// ===================== Incidents =====================

// Shared list loader for the filterable sections: refetches whenever the
// filters change (debounced so typing in a search box doesn't spam the API)
// and exposes a manual refresh that reports back to the user.
function useFilteredList(load, filters, refreshKey) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tick, setTick] = useState(0);
  const manualRef = useRef(false);
  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    let cancelled = false;
    const debounce = setTimeout(() => {
      load(filters).then((data) => {
        if (cancelled) return;
        setResult(data);
        setLoading(false);
        setRefreshing(false);
        if (manualRef.current) {
          manualRef.current = false;
          showToast(data.failed ? 'Refresh failed' : 'Data refreshed', data.failed ? 'error' : 'success');
        }
      });
    }, manualRef.current ? 0 : 300);
    return () => { cancelled = true; clearTimeout(debounce); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, refreshKey, tick]);

  const refresh = () => {
    manualRef.current = true;
    setRefreshing(true);
    setTick((t) => t + 1);
  };

  return { result, loading, refreshing, refresh };
}

function RefreshButton({ refreshing, onClick }) {
  return (
    <button className="ops-btn ops-btn-secondary ops-btn-sm" onClick={onClick} disabled={refreshing}>
      {refreshing ? 'Refreshing...' : 'Refresh'}
    </button>
  );
}

function IncidentsSection({ refreshKey }) {
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const { result, loading, refreshing, refresh } = useFilteredList(
    loadIncidents, { search, severity, status, category, page }, refreshKey,
  );
  const incidents = result?.items || [];
  const totalPages = result?.totalPages || 1;

  // Any filter change starts again from the first page.
  const filterSetter = (setter) => (e) => { setter(e.target.value); setPage(1); };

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
          <input type="text" className="ops-search-input" placeholder="Search by ID or title..." value={search} onChange={filterSetter(setSearch)} />
          <select className="ops-filter-select" value={severity} onChange={filterSetter(setSeverity)}>
            <option value="">All Severity</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
          <select className="ops-filter-select" value={status} onChange={filterSetter(setStatus)}>
            <option value="">All Status</option>
            <option value="OPEN">OPEN</option>
            <option value="INVESTIGATING">INVESTIGATING</option>
            <option value="RESOLVED">RESOLVED</option>
            <option value="IGNORED">IGNORED</option>
          </select>
          <select className="ops-filter-select" value={category} onChange={filterSetter(setCategory)}>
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

async function loadIncidents({ search, severity, status, category, page = 1 }) {
  try {
    const params = new URLSearchParams({ page, limit: 10 });
    if (severity) params.set('severity', severity);
    if (status) params.set('status', status);
    if (category) params.set('category', category);
    if (search) params.set('search', search);

    const res = await fetch(`/api/operations/incidents?${params.toString()}`, { headers: useAuthHeaders() });
    if (!res.ok) throw new Error();
    const json = await res.json();
    const data = unwrapData(json);
    return { items: toList(data), totalPages: data?.totalPages || 1 };
  } catch (e) {
    console.error('loadIncidents failed', e);
    return { items: [], totalPages: 1, failed: true };
  }
}

// ===================== Errors =====================

function ErrorsSection({ refreshKey }) {
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [module, setModule] = useState('');
  const [modules, setModules] = useState([]);
  const { result, loading, refreshing, refresh } = useFilteredList(
    loadSystemErrors, { search, severity, status, module }, refreshKey,
  );
  // The API matches modules by substring ("admin" also returns "technical-admin");
  // the dropdown picks one module, so narrow to an exact match.
  const errors = (result?.items || []).filter((e) => !module || e.module === module);

  // Module options come from the data itself; keep every module seen so the
  // dropdown doesn't shrink to the current selection once a filter is applied.
  useEffect(() => {
    const seen = errors.map((e) => e.module).filter(Boolean);
    setModules((prev) => {
      const next = Array.from(new Set([...prev, ...seen])).sort();
      return next.length === prev.length ? prev : next;
    });
  }, [errors]);

  return (
    <div id="section-errors" className="ops-section active">
      <div className="ops-card">
        <div className="ops-card-header">
          <h2>Error Monitoring</h2>
          <RefreshButton refreshing={refreshing} onClick={refresh} />
        </div>
        <div className="ops-filters">
          <input type="text" className="ops-search-input" placeholder="Search by Error ID or Title..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="ops-filter-select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="">All Severity</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <select className="ops-filter-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Status</option>
            <option value="Open">Open</option>
            <option value="Investigating">Investigating</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </select>
          <select className="ops-filter-select" value={module} onChange={(e) => setModule(e.target.value)}>
            <option value="">All Modules</option>
            {modules.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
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

async function loadSystemErrors({ search, severity, status, module }) {
  try {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (severity) params.set('severity', severity);
    if (status) params.set('status', status);
    if (module) params.set('module', module);

    const res = await fetch(`/api/operations/system-errors?${params.toString()}`, { headers: useAuthHeaders() });
    if (!res.ok) throw new Error();
    return { items: toList(unwrapData(await res.json())) };
  } catch (e) {
    console.error('loadSystemErrors failed', e);
    return { items: [], failed: true };
  }
}

// ===================== Alerts =====================

function AlertsSection({ refreshKey }) {
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const { result, loading, refreshing, refresh } = useFilteredList(
    loadAlerts, { severity, status, source }, refreshKey,
  );

  // The alerts API has no search parameter, so search filters the loaded rows.
  const term = search.trim().toLowerCase();
  const alerts = (result?.items || []).filter((a) => !term
    || [a.alertId, a.title, a.message, a.module].some((v) => String(v || '').toLowerCase().includes(term)));

  return (
    <div id="section-alerts" className="ops-section active">
      <div className="ops-card">
        <div className="ops-card-header">
          <h2>Operational Alerts</h2>
          <RefreshButton refreshing={refreshing} onClick={refresh} />
        </div>
        <div className="ops-filters">
          <input type="text" className="ops-search-input" placeholder="Search by ID or title..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="ops-filter-select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="">All Severity</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
          <select className="ops-filter-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Status</option>
            <option value="OPEN">OPEN</option>
            <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
            <option value="RESOLVED">RESOLVED</option>
          </select>
          <select className="ops-filter-select" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">All Sources</option>
            <option value="SYSTEM_ERROR">System Error</option>
            <option value="REPEATED_FAILURE">Repeated Failure</option>
            <option value="CRITICAL_ERROR">Critical Error</option>
          </select>
        </div>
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

async function loadAlerts({ severity, status, source }) {
  try {
    const params = new URLSearchParams({ limit: 100 });
    if (severity) params.set('severity', severity);
    if (status) params.set('status', status);
    if (source) params.set('source', source);

    const res = await fetch(`/api/operations/alerts?${params.toString()}`, { headers: useAuthHeaders() });
    if (!res.ok) throw new Error();
    return { items: toList(unwrapData(await res.json())) };
  } catch (e) {
    console.error('loadAlerts failed', e);
    return { items: [], failed: true };
  }
}

// ===================== System Health =====================

function SystemHealthSection({ refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = () => {
    setRefreshing(true);
    loadSystemHealth().then((next) => {
      if (next) setData(next);
      setRefreshing(false);
      showToast(next ? 'Data refreshed' : 'Refresh failed', next ? 'success' : 'error');
    });
  };

  useEffect(() => {
    loadSystemHealth().then(setData).finally(() => setLoading(false));
  }, [refreshKey]);

  if (loading) return <div className="ops-section active">{loadingText('Loading...')}</div>;

  if (!data) return <div className="ops-section active">{emptyState('Failed to load system health')}</div>;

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

async function loadSystemHealth() {
  try {
    const res = await fetch('/api/operations/system-health', { headers: useAuthHeaders() });
    if (!res.ok) throw new Error();
    const json = await res.json();
    return unwrapData(json);
  } catch (e) {
    console.error('loadSystemHealth failed', e);
    return null;
  }
}

// ===================== Modals =====================

function ErrorDetailModal() {
  return (
    <div id="opsErrorDetailModal" className="ops-modal-overlay">
      <div className="ops-modal">
        <div className="ops-modal-header">
          <h2>Error Details</h2>
          <button className="ops-modal-close" onClick={closeModal}>&times;</button>
        </div>
        <div className="ops-modal-body" id="opsModalErrorBody">
          <div className="ops-loading">Loading...</div>
        </div>
        <div className="ops-modal-footer" id="opsModalErrorFooter"></div>
      </div>
    </div>
  );
}

function closeModal() {
  document.getElementById('opsErrorDetailModal')?.classList.remove('active');
}

function openErrorModal(id) {
  document.getElementById('opsErrorDetailModal').classList.add('active');
  document.getElementById('opsModalErrorBody').innerHTML = '<div class="ops-loading">Loading...</div>';
  document.getElementById('opsModalErrorFooter').innerHTML = '';

  fetchJson(`/api/operations/system-errors/${id}`, useAuthHeaders())
    .then((json) => {
      const error = json;
      const body = document.getElementById('opsModalErrorBody');
      const footer = document.getElementById('opsModalErrorFooter');

      body.innerHTML = `
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Error ID</div><div class="ops-detail-value"><code style="color:#4F46E5;">${escapeHtml(error.errorId)}</code></div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Title</div><div class="ops-detail-value">${escapeHtml(error.title)}</div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Type</div><div class="ops-detail-value">${escapeHtml(error.type)}</div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Module</div><div class="ops-detail-value">${escapeHtml(error.module)}</div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Status Code</div><div class="ops-detail-value">${error.statusCode || 'N/A'}</div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Endpoint</div><div class="ops-detail-value"><code style="font-size:12px;">${escapeHtml(error.endpoint) || 'N/A'}</code></div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Method</div><div class="ops-detail-value">${escapeHtml(error.method) || 'N/A'}</div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Affected User</div><div class="ops-detail-value">${escapeHtml(error.affectedUser) || 'N/A'} ${error.affectedUserRole ? `<span class="ops-badge">${escapeHtml(error.affectedUserRole)}</span>` : ''}</div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Assigned To</div><div class="ops-detail-value">${escapeHtml(error.assignedTo) || 'Unassigned'}</div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Created At</div><div class="ops-detail-value">${formatDateTime(error.createdAt)}</div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Updated At</div><div class="ops-detail-value">${formatDateTime(error.updatedAt)}</div></div>
        <div style="margin-bottom:20px;"><div class="ops-detail-label">Error Message</div><div style="background:#F9FAFB;border:1px solid #E5E7EB;border-radius:8px;padding:12px;font-size:13px;color:#111827;white-space:pre-wrap;word-break:break-all;">${escapeHtml(error.message)}</div></div>
        ${error.stack ? `<div style="margin-bottom:20px;"><div class="ops-detail-label">Stack Trace</div><div style="background:#1F2937;color:#D1D5DB;border-radius:8px;padding:12px;font-size:12px;font-family:monospace;white-space:pre-wrap;word-break:break-all;max-height:200px;overflow-y:auto;">${escapeHtml(error.stack)}</div></div>` : ''}
        ${(error.notes && error.notes.length) || error.resolutionNotes ? `<div style="margin-bottom:20px;"><div class="ops-detail-label" style="margin-bottom:8px;">Notes Timeline</div><div style="border:1px solid #E5E7EB;border-radius:8px;overflow:hidden;">${(error.notes && error.notes.length) ? error.notes.map(n => `<div style="padding:10px 12px;border-bottom:1px solid #E5E7EB;background:#F9FAFB;"><div style="font-size:13px;color:#111827;white-space:pre-wrap;word-break:break-word;">${escapeHtml(n.text)}</div><div style="font-size:11px;color:#6B7280;margin-top:4px;">${escapeHtml(n.author || 'Unknown')} &middot; ${formatDateTime(n.createdAt || error.createdAt)}</div></div>`).join('') : `<div style="padding:10px 12px;border-bottom:1px solid #E5E7EB;background:#D1FAE5;"><div style="font-size:13px;color:#065F46;white-space:pre-wrap;">${escapeHtml(error.resolutionNotes)}</div><div style="font-size:11px;color:#6B7280;margin-top:4px;">Resolution notes</div></div>`}</div></div>` : ''}
        ${error.statusHistory && error.statusHistory.length > 0 ? `<div><div class="ops-detail-label" style="margin-bottom:8px;">Status History</div>${error.statusHistory.map(h => `<div class="ops-history-item"><div class="ops-history-action">${h.from ? escapeHtml(h.from) + ' &rarr; ' : ''}${escapeHtml(h.to)}</div><div class="ops-history-meta">${escapeHtml(h.changedBy)} &middot; ${formatDateTime(h.changedAt)}${h.note ? ' &middot; ' + escapeHtml(h.note) : ''}</div></div>`).join('')}</div>` : ''}
      `;

      if (error.status !== 'Resolved' && error.status !== 'Closed') {
        footer.innerHTML = `
          <button class="ops-btn ops-btn-secondary" onclick="document.getElementById('opsErrorDetailModal').classList.remove('active')">Close</button>
          <button class="ops-btn ops-btn-primary" onclick="document.getElementById('opsErrorDetailModal').classList.remove('active'); window.__ops.openNoteModal(${error.id})">Add Note</button>
          <button class="ops-btn ops-btn-secondary" onclick="document.getElementById('opsErrorDetailModal').classList.remove('active'); window.__ops.openAssignModal(${error.id})">Assign</button>
          <select class="ops-filter-select" id="quickStatusSelect" style="margin-right:8px;">
            <option value="">Change Status</option>
            <option value="Open">Open</option>
            <option value="Investigating">Investigating</option>
            <option value="In Progress">In Progress</option>
            <option value="Closed">Close</option>
          </select>
          <button class="ops-btn ops-btn-primary" onclick="window.__ops.quickStatusUpdate(${error.id})">Update Status</button>
          <button class="ops-btn ops-btn-success" onclick="document.getElementById('opsErrorDetailModal').classList.remove('active'); window.__ops.openResolveModal(${error.id})">Mark Resolved</button>
        `;
      } else {
        footer.innerHTML = `
          <button class="ops-btn ops-btn-secondary" onclick="document.getElementById('opsErrorDetailModal').classList.remove('active')">Close</button>
          <button class="ops-btn ops-btn-primary" onclick="document.getElementById('opsErrorDetailModal').classList.remove('active'); window.__ops.openNoteModal(${error.id})">Add Note</button>
        `;
      }
    })
    .catch(() => {
      document.getElementById('opsModalErrorBody').innerHTML = '<div class="ops-empty-state">Failed to load error details</div>';
    });
}

async function quickStatusUpdate(id) {
  const status = document.getElementById('quickStatusSelect')?.value;
  if (!status) { showToast('Select a status', 'error'); return; }
  try {
    const res = await fetch(`/api/operations/system-errors/${id}/status`, {
      method: 'PATCH',
      headers: useAuthHeaders(),
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error();
    showToast('Status updated', 'success');
    document.getElementById('opsErrorDetailModal')?.classList.remove('active');
    window.location.reload();
  } catch (e) {
    showToast('Failed to update status', 'error');
  }
}

function openAssignModal(id) {
  currentErrorId = id;
  document.getElementById('opsAssignModal').classList.add('active');
  document.getElementById('assignToInput').value = '';
  document.getElementById('assignNoteInput').value = '';
}
function closeAssignModal() {
  document.getElementById('opsAssignModal').classList.remove('active');
}
async function submitAssign() {
  const assignedTo = document.getElementById('assignToInput')?.value.trim();
  const note = document.getElementById('assignNoteInput')?.value.trim();
  if (!assignedTo) { showToast('Enter assignee', 'error'); return; }
  try {
    const res = await fetch(`/api/operations/system-errors/${currentErrorId}/assign`, {
      method: 'PATCH',
      headers: useAuthHeaders(),
      body: JSON.stringify({ assignedTo, note }),
    });
    if (!res.ok) throw new Error();
    showToast('Error assigned', 'success');
    closeAssignModal();
    window.location.reload();
  } catch (e) {
    showToast('Failed to assign', 'error');
  }
}

function openResolveModal(id) {
  currentErrorId = id;
  document.getElementById('opsResolveModal').classList.add('active');
  document.getElementById('resolveNotesInput').value = '';
}
function closeResolveModal() {
  document.getElementById('opsResolveModal').classList.remove('active');
}
async function submitResolve() {
  const resolutionNotes = document.getElementById('resolveNotesInput')?.value.trim();
  if (!resolutionNotes) { showToast('Enter resolution notes', 'error'); return; }
  try {
    const res = await fetch(`/api/operations/system-errors/${currentErrorId}/resolve`, {
      method: 'PATCH',
      headers: useAuthHeaders(),
      body: JSON.stringify({ resolutionNotes }),
    });
    if (!res.ok) throw new Error();
    showToast('Error resolved', 'success');
    closeResolveModal();
    window.location.reload();
  } catch (e) {
    showToast('Failed to resolve', 'error');
  }
}
function openNoteModal(id) {
  currentErrorId = id;
  document.getElementById('opsNoteModal').classList.add('active');
  document.getElementById('noteInput').value = '';
}
function closeNoteModal() {
  document.getElementById('opsNoteModal').classList.remove('active');
}
async function submitNote() {
  const note = document.getElementById('noteInput')?.value.trim();
  if (!note) { showToast('Enter a note', 'error'); return; }
  try {
    const res = await fetch(`/api/operations/system-errors/${currentErrorId}/notes`, {
      method: 'POST',
      headers: useAuthHeaders(),
      body: JSON.stringify({ note }),
    });
    if (!res.ok) throw new Error();
    showToast('Note added', 'success');
    closeNoteModal();
    window.location.reload();
  } catch (e) {
    showToast('Failed to add note', 'error');
  }
}

let currentErrorId = null;

function AssignModal() {
  return (
    <div id="opsAssignModal" className="ops-modal-overlay">
      <div className="ops-modal" style={{ maxWidth: 440 }}>
        <div className="ops-modal-header">
          <h2>Assign Error</h2>
          <button className="ops-modal-close" onClick={closeAssignModal}>&times;</button>
        </div>
        <div className="ops-modal-body">
          <div className="ops-form-group">
            <label>Assign To</label>
            <input type="text" id="assignToInput" placeholder="Enter admin name or role" />
          </div>
          <div className="ops-form-group">
            <label>Note (optional)</label>
            <textarea id="assignNoteInput" placeholder="Add a note about this assignment"></textarea>
          </div>
        </div>
        <div className="ops-modal-footer">
          <button className="ops-btn ops-btn-secondary" onClick={closeAssignModal}>Cancel</button>
          <button className="ops-btn ops-btn-primary" onClick={submitAssign}>Assign</button>
        </div>
      </div>
    </div>
  );
}

function ResolveModal() {
  return (
    <div id="opsResolveModal" className="ops-modal-overlay">
      <div className="ops-modal" style={{ maxWidth: 440 }}>
        <div className="ops-modal-header">
          <h2>Mark as Resolved</h2>
          <button className="ops-modal-close" onClick={closeResolveModal}>&times;</button>
        </div>
        <div className="ops-modal-body">
          <div className="ops-form-group">
            <label>Resolution Notes *</label>
            <textarea id="resolveNotesInput" placeholder="Describe how this error was resolved..."></textarea>
          </div>
        </div>
        <div className="ops-modal-footer">
          <button className="ops-btn ops-btn-secondary" onClick={closeResolveModal}>Cancel</button>
          <button className="ops-btn ops-btn-success" onClick={submitResolve}>Mark Resolved</button>
        </div>
      </div>
    </div>
  );
}

function NoteModal() {
  return (
    <div id="opsNoteModal" className="ops-modal-overlay">
      <div className="ops-modal" style={{ maxWidth: 440 }}>
        <div className="ops-modal-header">
          <h2>Add Note</h2>
          <button className="ops-modal-close" onClick={closeNoteModal}>&times;</button>
        </div>
        <div className="ops-modal-body">
          <div className="ops-form-group">
            <label>Note *</label>
            <textarea id="noteInput" placeholder="Enter your note..."></textarea>
          </div>
        </div>
        <div className="ops-modal-footer">
          <button className="ops-btn ops-btn-secondary" onClick={closeNoteModal}>Cancel</button>
          <button className="ops-btn ops-btn-primary" onClick={submitNote}>Add Note</button>
        </div>
      </div>
    </div>
  );
}

// ===================== Incident Modals =====================

function IncidentDetailModal() {
  return (
    <div id="opsIncidentDetailModal" className="ops-modal-overlay">
      <div className="ops-modal">
        <div className="ops-modal-header">
          <h2 id="opsModalIncidentTitle">Incident Details</h2>
          <button className="ops-modal-close" onClick={closeIncidentModal}>&times;</button>
        </div>
        <div className="ops-modal-body" id="opsModalIncidentBody">
          <div className="ops-loading">Loading...</div>
        </div>
        <div className="ops-modal-footer" id="opsModalIncidentFooter"></div>
      </div>
    </div>
  );
}

function closeIncidentModal() {
  document.getElementById('opsIncidentDetailModal')?.classList.remove('active');
}

function openIncidentModal(id) {
  currentIncidentId = id;
  document.getElementById('opsIncidentDetailModal').classList.add('active');
  document.getElementById('opsModalIncidentBody').innerHTML = '<div class="ops-loading">Loading...</div>';
  document.getElementById('opsModalIncidentFooter').innerHTML = '';

  fetchJson(`/api/operations/incidents/${id}`, useAuthHeaders())
    .then((json) => {
      const incident = json;
      const body = document.getElementById('opsModalIncidentBody');
      const footer = document.getElementById('opsModalIncidentFooter');

      body.innerHTML = `
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Incident ID</div><div class="ops-detail-value"><code style="color:#4F46E5;">${escapeHtml(incident.incidentId)}</code></div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Title</div><div class="ops-detail-value">${escapeHtml(incident.title)}</div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Description</div><div class="ops-detail-value">${escapeHtml(incident.description)}</div></div>
        <div class="ops-detail-grid">
          <div class="ops-detail-item"><div class="ops-detail-label">Severity</div><div class="ops-detail-value"><span class="ops-badge ${incident.severity}">${incident.severity}</span></div></div>
          <div class="ops-detail-item"><div class="ops-detail-label">Status</div><div class="ops-detail-value"><span class="ops-badge ${incident.status}">${incident.status}</span></div></div>
          <div class="ops-detail-item"><div class="ops-detail-label">Category</div><div class="ops-detail-value">${escapeHtml(incident.category)}</div></div>
          <div class="ops-detail-item"><div class="ops-detail-label">Module</div><div class="ops-detail-value">${escapeHtml(incident.module)}</div></div>
          <div class="ops-detail-item"><div class="ops-detail-label">Affected Users</div><div class="ops-detail-value">${incident.affectedUserCount || 0}</div></div>
          <div class="ops-detail-item"><div class="ops-detail-label">First Seen</div><div class="ops-detail-value">${formatDateTime(incident.firstSeenAt)}</div></div>
        </div>
        ${incident.notes && incident.notes.length > 0 ? `<div style="margin-top:16px;"><div class="ops-detail-label">Notes</div>${incident.notes.map(n => `<div style="padding:8px 12px;border-bottom:1px solid #E5E7EB;background:#F9FAFB;margin-bottom:8px;"><div style="font-size:13px;color:#111827;white-space:pre-wrap;">${escapeHtml(n.text)}</div><div style="font-size:11px;color:#6B7280;margin-top:4px;">${escapeHtml(n.author)} &middot; ${formatDateTime(n.createdAt)}</div></div>`).join('')}</div>` : ''}
      `;

      if (incident.status !== 'RESOLVED' && incident.status !== 'IGNORED') {
        footer.innerHTML = `
          <button class="ops-btn ops-btn-secondary" onclick="document.getElementById('opsIncidentDetailModal').classList.remove('active')">Close</button>
          <button class="ops-btn ops-btn-primary" onclick="document.getElementById('opsIncidentDetailModal').classList.remove('active'); window.__ops.openIncidentNoteModal(${incident.id})">Add Note</button>
          <button class="ops-btn ops-btn-secondary" onclick="document.getElementById('opsIncidentDetailModal').classList.remove('active'); window.__ops.openIncidentAssignModal(${incident.id})">Assign</button>
          <button class="ops-btn ops-btn-success" onclick="document.getElementById('opsIncidentDetailModal').classList.remove('active'); window.__ops.openIncidentResolveModal(${incident.id})">Mark Resolved</button>
        `;
      } else {
        footer.innerHTML = `
          <button class="ops-btn ops-btn-secondary" onclick="document.getElementById('opsIncidentDetailModal').classList.remove('active')">Close</button>
        `;
      }
    })
    .catch(() => {
      document.getElementById('opsModalIncidentBody').innerHTML = '<div class="ops-empty-state">Failed to load incident details</div>';
    });
}

let currentIncidentId = null;

function CreateIncidentModal() {
  return (
    <div id="opsCreateIncidentModal" className="ops-modal-overlay">
      <div className="ops-modal" style={{ maxWidth: 520 }}>
        <div className="ops-modal-header">
          <h2>New Operational Incident</h2>
          <button className="ops-modal-close" onClick={closeCreateIncidentModal}>&times;</button>
        </div>
        <div className="ops-modal-body">
          <div className="ops-form-group">
            <label>Title *</label>
            <input type="text" id="incTitleInput" placeholder="e.g. Task assignment service is failing" />
          </div>
          <div className="ops-form-group">
            <label>Description</label>
            <textarea id="incDescInput" placeholder="Describe the operational issue..."></textarea>
          </div>
          <div className="ops-form-group">
            <label>Category</label>
            <select id="incCatInput">
              <option value="SERVICE">SERVICE</option>
              <option value="API">API</option>
              <option value="DATABASE">DATABASE</option>
              <option value="AUTHENTICATION">AUTHENTICATION</option>
              <option value="AUTHORIZATION">AUTHORIZATION</option>
              <option value="NETWORK">NETWORK</option>
              <option value="THIRD_PARTY">THIRD_PARTY</option>
              <option value="UNKNOWN">UNKNOWN</option>
            </select>
          </div>
          <div className="ops-form-group">
            <label>Severity</label>
            <select id="incSevInput">
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          <div className="ops-form-group">
            <label>Module</label>
            <input type="text" id="incModuleInput" placeholder="e.g. tasks" />
          </div>
        </div>
        <div className="ops-modal-footer">
          <button className="ops-btn ops-btn-secondary" onClick={closeCreateIncidentModal}>Cancel</button>
          <button className="ops-btn ops-btn-primary" onClick={submitCreateIncident}>Create Incident</button>
        </div>
      </div>
    </div>
  );
}

function closeCreateIncidentModal() {
  document.getElementById('opsCreateIncidentModal')?.classList.remove('active');
}

async function submitCreateIncident() {
  const title = document.getElementById('incTitleInput')?.value.trim();
  const description = document.getElementById('incDescInput')?.value.trim();
  const category = document.getElementById('incCatInput')?.value;
  const severity = document.getElementById('incSevInput')?.value;
  const module = document.getElementById('incModuleInput')?.value.trim();
  if (!title) { showToast('Enter a title', 'error'); return; }
  try {
    const res = await fetch('/api/operations/incidents', {
      method: 'POST',
      headers: useAuthHeaders(),
      body: JSON.stringify({ title, description, category, severity, module }),
    });
    if (!res.ok) throw new Error();
    showToast('Incident created', 'success');
    closeCreateIncidentModal();
    window.location.reload();
  } catch (e) {
    showToast('Failed to create incident', 'error');
  }
}

function openCreateIncidentModal() {
  document.getElementById('opsCreateIncidentModal').classList.add('active');
}

function IncidentAssignModal() {
  return (
    <div id="opsIncidentAssignModal" className="ops-modal-overlay">
      <div className="ops-modal" style={{ maxWidth: 440 }}>
        <div className="ops-modal-header">
          <h2>Assign Incident</h2>
          <button className="ops-modal-close" onClick={closeIncidentAssignModal}>&times;</button>
        </div>
        <div className="ops-modal-body">
          <div className="ops-form-group">
            <label>Assign To (Operational Owner)</label>
            <input type="text" id="incAssignInput" placeholder="e.g. On-call Ops Engineer" />
          </div>
          <div className="ops-form-group">
            <label>Note (optional)</label>
            <textarea id="incAssignNoteInput" placeholder="Add a note..."></textarea>
          </div>
        </div>
        <div className="ops-modal-footer">
          <button className="ops-btn ops-btn-secondary" onClick={closeIncidentAssignModal}>Cancel</button>
          <button className="ops-btn ops-btn-primary" onClick={submitIncidentAssign}>Assign</button>
        </div>
      </div>
    </div>
  );
}

function closeIncidentAssignModal() {
  document.getElementById('opsIncidentAssignModal')?.classList.remove('active');
}

async function submitIncidentAssign() {
  const assignTo = document.getElementById('incAssignInput')?.value.trim();
  const note = document.getElementById('incAssignNoteInput')?.value.trim();
  if (!assignTo) { showToast('Enter assignee', 'error'); return; }
  try {
    const res = await fetch(`/api/operations/incidents/${currentIncidentId}/assign`, {
      method: 'PATCH',
      headers: useAuthHeaders(),
      body: JSON.stringify({ assignTo, note }),
    });
    if (!res.ok) throw new Error();
    showToast('Incident assigned', 'success');
    closeIncidentAssignModal();
    window.location.reload();
  } catch (e) {
    showToast('Failed to assign', 'error');
  }
}

function openIncidentAssignModal(id) {
  currentIncidentId = id;
  document.getElementById('opsIncidentAssignModal').classList.add('active');
  document.getElementById('incAssignInput').value = '';
  document.getElementById('incAssignNoteInput').value = '';
}

function IncidentResolveModal() {
  return (
    <div id="opsIncidentResolveModal" className="ops-modal-overlay">
      <div className="ops-modal" style={{ maxWidth: 440 }}>
        <div className="ops-modal-header">
          <h2>Resolve Incident</h2>
          <button className="ops-modal-close" onClick={closeIncidentResolveModal}>&times;</button>
        </div>
        <div className="ops-modal-body">
          <div className="ops-form-group">
            <label>Resolution Notes *</label>
            <textarea id="incResolveInput" placeholder="Describe how this incident was resolved..."></textarea>
          </div>
        </div>
        <div className="ops-modal-footer">
          <button className="ops-btn ops-btn-secondary" onClick={closeIncidentResolveModal}>Cancel</button>
          <button className="ops-btn ops-btn-success" onClick={submitIncidentResolve}>Mark Resolved</button>
        </div>
      </div>
    </div>
  );
}

function closeIncidentResolveModal() {
  document.getElementById('opsIncidentResolveModal')?.classList.remove('active');
}

async function submitIncidentResolve() {
  const resolutionNotes = document.getElementById('incResolveInput')?.value.trim();
  if (!resolutionNotes) { showToast('Enter resolution notes', 'error'); return; }
  try {
    const res = await fetch(`/api/operations/incidents/${currentIncidentId}/resolve`, {
      method: 'PATCH',
      headers: useAuthHeaders(),
      body: JSON.stringify({ resolutionNotes }),
    });
    if (!res.ok) throw new Error();
    showToast('Incident resolved', 'success');
    closeIncidentResolveModal();
    window.location.reload();
  } catch (e) {
    showToast('Failed to resolve', 'error');
  }
}

function openIncidentResolveModal(id) {
  currentIncidentId = id;
  document.getElementById('opsIncidentResolveModal').classList.add('active');
  document.getElementById('incResolveInput').value = '';
}

function IncidentNoteModal() {
  return (
    <div id="opsIncidentNoteModal" className="ops-modal-overlay">
      <div className="ops-modal" style={{ maxWidth: 440 }}>
        <div className="ops-modal-header">
          <h2>Add Note</h2>
          <button className="ops-modal-close" onClick={closeIncidentNoteModal}>&times;</button>
        </div>
        <div className="ops-modal-body">
          <div className="ops-form-group">
            <label>Note *</label>
            <textarea id="incNoteInput" placeholder="Enter your note..."></textarea>
          </div>
        </div>
        <div className="ops-modal-footer">
          <button className="ops-btn ops-btn-secondary" onClick={closeIncidentNoteModal}>Cancel</button>
          <button className="ops-btn ops-btn-primary" onClick={submitIncidentNote}>Add Note</button>
        </div>
      </div>
    </div>
  );
}

function closeIncidentNoteModal() {
  document.getElementById('opsIncidentNoteModal')?.classList.remove('active');
}

async function submitIncidentNote() {
  const note = document.getElementById('incNoteInput')?.value.trim();
  if (!note) { showToast('Enter a note', 'error'); return; }
  try {
    const res = await fetch(`/api/operations/incidents/${currentIncidentId}/notes`, {
      method: 'POST',
      headers: useAuthHeaders(),
      body: JSON.stringify({ note }),
    });
    if (!res.ok) throw new Error();
    showToast('Note added', 'success');
    closeIncidentNoteModal();
    window.location.reload();
  } catch (e) {
    showToast('Failed to add note', 'error');
  }
}

function openIncidentNoteModal(id) {
  currentIncidentId = id;
  document.getElementById('opsIncidentNoteModal').classList.add('active');
  document.getElementById('incNoteInput').value = '';
}

// ===================== Alert Modal =====================

function AlertModal() {
  return (
    <div id="opsAlertModal" className="ops-modal-overlay">
      <div className="ops-modal" style={{ maxWidth: 440 }}>
        <div className="ops-modal-header">
          <h2>Alert Status</h2>
          <button className="ops-modal-close" onClick={closeAlertModal}>&times;</button>
        </div>
        <div className="ops-modal-body" id="opsAlertModalBody">
          <div className="ops-loading">Loading...</div>
        </div>
        <div className="ops-modal-footer" id="opsAlertModalFooter"></div>
      </div>
    </div>
  );
}

function closeAlertModal() {
  document.getElementById('opsAlertModal')?.classList.remove('active');
}

function openAlertModal(id) {
  currentAlertId = id;
  document.getElementById('opsAlertModal').classList.add('active');
  document.getElementById('opsAlertModalBody').innerHTML = '<div class="ops-loading">Loading...</div>';
  document.getElementById('opsAlertModalFooter').innerHTML = '';

  fetchJson(`/api/operations/alerts/${id}`, useAuthHeaders())
    .then((json) => {
      const a = json;
      const body = document.getElementById('opsAlertModalBody');
      const footer = document.getElementById('opsAlertModalFooter');

      body.innerHTML = `
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Alert ID</div><div class="ops-detail-value"><code style="color:#4F46E5;">${escapeHtml(a.alertId)}</code></div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Title</div><div class="ops-detail-value">${escapeHtml(a.title)}</div></div>
        <div style="margin-bottom:16px;"><div class="ops-detail-label">Message</div><div class="ops-detail-value">${escapeHtml(a.message)}</div></div>
        <div class="ops-detail-grid">
          <div class="ops-detail-item"><div class="ops-detail-label">Severity</div><div class="ops-detail-value"><span class="ops-badge ${a.severity}">${a.severity}</span></div></div>
          <div class="ops-detail-item"><div class="ops-detail-label">Status</div><div class="ops-detail-value"><span class="ops-badge ${a.status}">${a.status}</span></div></div>
          <div class="ops-detail-item"><div class="ops-detail-label">Source</div><div class="ops-detail-value">${escapeHtml(a.source)}</div></div>
          <div class="ops-detail-item"><div class="ops-detail-label">Module</div><div class="ops-detail-value">${escapeHtml(a.module)}</div></div>
          <div class="ops-detail-item"><div class="ops-detail-label">Occurrences</div><div class="ops-detail-value">${a.occurrenceCount || 1}</div></div>
          <div class="ops-detail-item"><div class="ops-detail-label">First Seen</div><div class="ops-detail-value">${formatDateTime(a.firstSeenAt)}</div></div>
        </div>
        <div class="ops-form-group">
          <label>Set Status</label>
          <select id="alertStatusSelect">
            <option value="OPEN" ${a.status === 'OPEN' ? 'selected' : ''}>OPEN</option>
            <option value="ACKNOWLEDGED" ${a.status === 'ACKNOWLEDGED' ? 'selected' : ''}>ACKNOWLEDGED</option>
            <option value="RESOLVED" ${a.status === 'RESOLVED' ? 'selected' : ''}>RESOLVED</option>
          </select>
        </div>
        <div class="ops-form-group">
          <label>Note (optional)</label>
          <textarea id="alertNoteInput" placeholder="Add a resolution note..."></textarea>
        </div>
      `;

      footer.innerHTML = `
        <button class="ops-btn ops-btn-secondary" onclick="document.getElementById('opsAlertModal').classList.remove('active')">Close</button>
        <button class="ops-btn ops-btn-primary" onclick="window.__ops.submitAlertStatus()">Update Status</button>
      `;
    })
    .catch(() => {
      document.getElementById('opsAlertModalBody').innerHTML = '<div class="ops-empty-state">Failed to load alert</div>';
    });
}

let currentAlertId = null;

async function submitAlertStatus() {
  const status = document.getElementById('alertStatusSelect')?.value;
  const note = document.getElementById('alertNoteInput')?.value.trim() || undefined;
  try {
    const res = await fetch(`/api/operations/alerts/${currentAlertId}/status`, {
      method: 'PATCH',
      headers: useAuthHeaders(),
      body: JSON.stringify({ status, note }),
    });
    if (!res.ok) throw new Error();
    showToast('Alert updated', 'success');
    closeAlertModal();
    window.location.reload();
  } catch (e) {
    showToast('Failed to update alert', 'error');
  }
}

// Detail-modal footers are built as HTML strings, so their onclick handlers
// resolve against window rather than this module's scope.
window.__ops = {
  openNoteModal,
  openAssignModal,
  quickStatusUpdate,
  openResolveModal,
  openIncidentNoteModal,
  openIncidentAssignModal,
  openIncidentResolveModal,
  submitAlertStatus,
};
