import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Toast, useLogout, usePage } from '../../features/superAdmin/pages';
import { selectAuditLogs, selectUi } from '../../features/superAdmin/selectors';
import { fetchAuditLogs } from '../../features/superAdmin/slices/auditLogsSlice';
import { resetFilters, setFilter } from '../../features/superAdmin/slices/uiSlice';
import './SuperAdminAudit.css';
import './superAdminShared.css';

const SEARCH_DELAY_MS = 300;

// All data on this page is read with useSelector and loaded by thunks.
export default function SuperAdminAudit() {
  const dispatch = useDispatch();
  const logout = useLogout();
  const { items: logs, total, status, loadingMore } = useSelector(selectAuditLogs);
  const { search, appliedSearch, action: actionFilter, result: resultFilter } = useSelector(selectUi).filters.audit;
  usePage('audit', (d) => d(fetchAuditLogs()));

  // Typing is applied after a short pause; the dropdowns apply at once.
  useEffect(() => {
    const timer = setTimeout(() => dispatch(setFilter({ page: 'audit', name: 'appliedSearch', value: search.trim().toLowerCase() })), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dispatch, search]);

  const loading = status === 'idle' || status === 'loading';
  const loadError = status === 'error';
  const refreshing = loading && logs.length > 0;
  const hasMore = logs.length < total;
  const set = (name) => (e) => dispatch(setFilter({ page: 'audit', name, value: e.target.value }));

  async function handleRefresh() {
    dispatch(resetFilters('audit'));
    await dispatch(fetchAuditLogs());
  }

  const handleLoadMore = () => !loadingMore && hasMore && dispatch(fetchAuditLogs({ more: true }));

  function targetText(log) {
    return `${log.targetType || '-'}${log.targetId ? ' #' + log.targetId : ''}`;
  }

  function formatDate(dateString) {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString();
  }

  function badgeClass(result) {
    if (result === 'SUCCESS') return 'active';
    if (result === 'DENIED') return 'rejected';
    return 'pending';
  }

  const actions = [...new Set(logs.map((log) => log.action).filter(Boolean))].sort();
  const rowText = (log) =>
    `${formatDate(log.timestamp)}${log.action || 'N/A'}${log.actorEmail || 'System'}${log.actorRole || 'N/A'}${targetText(log)}${log.result || 'N/A'}`.toLowerCase();
  const visible = logs.filter((log) =>
    (!appliedSearch || rowText(log).includes(appliedSearch)) &&
    (!actionFilter || (log.action || 'N/A') === actionFilter) &&
    (!resultFilter || (log.result || 'N/A') === resultFilter));
  const filtered = Boolean(appliedSearch || actionFilter || resultFilter);
  const countText =
    loading || loadError
      ? 'Loading...'
      : filtered
        ? `Showing ${visible.length} of ${logs.length} entries`
        : `Showing ${logs.length} entries`;

  return (
    <div className="super-admin-audit-page sa-page">
      <style>{`
        @keyframes slideIn { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes slideOut { from { opacity: 1; transform: translateX(0); } to { opacity: 0; transform: translateX(20px); } }
        @keyframes fadeIn { from { opacity: 0; background-color: #FEF3C7; } to { opacity: 1; background-color: transparent; } }
      `}</style>

      <div className="dashboard-wrapper">
        <header className="main-header">
          <div className="header-left">
            <div className="logo">
              <svg viewBox="0 0 32 32" fill="none" width="40" height="40">
                <rect width="32" height="32" rx="6" fill="#266210" />
                <path d="M16 6L18.5 11L24 12L20 16L21 22L16 19L11 22L12 16L8 12L13.5 11L16 6Z" fill="white" />
              </svg>
            </div>
            <div className="header-title-group">
              <h1>Audit Logs</h1>
              <p>Super Admin</p>
            </div>
          </div>
          <div className="header-actions">
            <button className="sa-logout-btn" onClick={logout}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            Logout
            </button>
          </div>
        </header>

        <main className="main-content">
          <Link to="/admin/super" className="back-btn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>
            Back to Dashboard
          </Link>
          <div className="content-area">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Audit Logs</h2>
              </div>
              <div className="filters-bar">
                <input type="text" className="search-input" placeholder="Search logs..." value={search} onChange={set('search')} />
                <select className="filter-select" value={actionFilter} onChange={set('action')}>
                  <option value="">All Actions</option>
                  {actions.map((action) => (
                    <option key={action} value={action}>{action}</option>
                  ))}
                </select>
                <select className="filter-select" value={resultFilter} onChange={set('result')}>
                  <option value="">All Results</option>
                  <option value="SUCCESS">Success</option>
                  <option value="DENIED">Denied</option>
                  <option value="FAILED">Failed</option>
                </select>
                <button className="btn btn-secondary" onClick={handleRefresh} disabled={refreshing}>
                  {refreshing ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Action</th>
                      <th>Actor</th>
                      <th>Role</th>
                      <th>Target</th>
                      <th>Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && logs.length === 0 ? (
                      <tr><td colSpan={6} className="loading">Loading...</td></tr>
                    ) : loadError ? (
                      <tr><td colSpan={6} className="empty-state">Failed to load audit logs</td></tr>
                    ) : (
                      visible.map((log, index) => (
                        <tr key={log.id !== undefined ? log.id : index} style={{ animation: 'fadeIn 0.5s ease' }}>
                          <td><span className="timestamp">{formatDate(log.timestamp)}</span></td>
                          <td><strong>{log.action || 'N/A'}</strong></td>
                          <td>{log.actorEmail || 'System'}</td>
                          <td>{log.actorRole || 'N/A'}</td>
                          <td>{targetText(log)}</td>
                          <td>
                            <span className={`badge ${badgeClass(log.result)}`}>
                              {log.result || 'N/A'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="table-footer">
                <span className="log-count">{countText}</span>
                <button
                  className="btn btn-secondary"
                  style={{ display: hasMore ? 'inline-block' : 'none' }}
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? 'Loading...' : 'Load More'}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>

      <Toast />
    </div>
  );
}
