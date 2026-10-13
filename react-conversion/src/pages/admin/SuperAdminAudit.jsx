import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './SuperAdminAudit.css';

const API_BASE = '/api';
const PAGE_SIZE = 50;

export default function SuperAdminAudit() {
  const navigate = useNavigate();

  const [entries, setEntries] = useState([]); // [{ log, visible }]
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [countFiltered, setCountFiltered] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [toast, setToast] = useState(null);

  const searchTimer = useRef(null);
  // Mirror of the current filter values so timers always read the latest
  // values (legacy filterLogs always read the live DOM inputs).
  const filtersRef = useRef({ search: '', action: '', result: '' });

  useEffect(() => {
    const userRole = localStorage.getItem('userRole');
    const allowedRoles = ['Superuser', 'Admin', 'MasterAdmin'];

    if (!allowedRoles.includes(userRole)) {
      navigate('/admin-role-select');
      return;
    }

    loadInitialLogs();
  }, [navigate]);

  useEffect(() => {
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, []);

  async function loadInitialLogs() {
    setLoading(true);
    setLoadError(false);
    setEntries([]);
    setHasMore(false);
    setCountFiltered(false);

    try {
      const response = await fetch(`${API_BASE}/admin/audit-logs?limit=${PAGE_SIZE}&offset=0`, { headers: getAuthHeaders() });
      if (!response.ok) throw new Error('Failed to load');
      const json = await response.json();
      const data = unwrapData(json) || {};
      const newLogs = data.logs || [];
      const total = data.total || 0;

      setEntries(newLogs.map((log) => ({ log, visible: true })));
      setOffset(newLogs.length);
      setHasMore(total > newLogs.length);
    } catch (error) {
      console.error('Failed to load audit logs:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setSearch('');
    setActionFilter('');
    setResultFilter('');
    filtersRef.current = { search: '', action: '', result: '' };
    if (searchTimer.current) clearTimeout(searchTimer.current);
    await loadInitialLogs();
    setRefreshing(false);
  }

  async function handleLoadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);

    try {
      const response = await fetch(`${API_BASE}/admin/audit-logs?limit=${PAGE_SIZE}&offset=${offset}`, { headers: getAuthHeaders() });
      if (!response.ok) throw new Error('Failed to load more');
      const json = await response.json();
      const data = unwrapData(json) || {};
      const newLogs = data.logs || [];

      setEntries((prev) => [...prev, ...newLogs.map((log) => ({ log, visible: true }))]);
      const newOffset = offset + newLogs.length;
      setOffset(newOffset);
      setHasMore(newOffset < (data.total || 0));
      // Legacy updateLogCount() resets the footer to the total count after
      // appending a page, even when filters are active.
      setCountFiltered(false);
    } catch (error) {
      console.error('Failed to load more logs:', error);
    } finally {
      setLoadingMore(false);
    }
  }

  function rowTextOf(log) {
    // Mirrors legacy row.textContent (table cells concatenated without separators)
    return (
      formatDate(log.timestamp) +
      (log.action || 'N/A') +
      (log.actorEmail || 'System') +
      (log.actorRole || 'N/A') +
      targetText(log) +
      (log.result || 'N/A')
    );
  }

  function applyFilters() {
    const { search: searchTerm, action: actionValue, result: resultValue } = filtersRef.current;

    setEntries((prev) =>
      prev.map((entry) => {
        const textContent = rowTextOf(entry.log).toLowerCase();
        const action = entry.log.action || 'N/A';
        const badgeText = entry.log.result || 'N/A';

        const matchesSearch = !searchTerm || textContent.includes(searchTerm);
        const matchesAction = !actionValue || action === actionValue;
        const matchesResult = !resultValue || badgeText === resultValue;

        return {
          ...entry,
          visible: matchesSearch && matchesAction && matchesResult,
        };
      })
    );
    setCountFiltered(true);
  }

  function handleSearchChange(e) {
    const value = e.target.value;
    setSearch(value);
    filtersRef.current.search = value;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(applyFilters, 300);
  }

  function handleActionFilterChange(e) {
    const value = e.target.value;
    setActionFilter(value);
    filtersRef.current.action = value;
    applyFilters();
  }

  function handleResultFilterChange(e) {
    const value = e.target.value;
    setResultFilter(value);
    filtersRef.current.result = value;
    applyFilters();
  }

  function showToast(message, type = 'info') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }

  function logout() {
    localStorage.clear();
    navigate('/');
  }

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

  const actions = [...new Set(entries.map((entry) => entry.log.action).filter(Boolean))].sort();
  const visibleCount = entries.filter((entry) => entry.visible).length;
  const countText =
    loading || loadError
      ? 'Loading...'
      : countFiltered
        ? `Showing ${visibleCount} of ${entries.length} entries`
        : `Showing ${entries.length} entries`;

  return (
    <div className="super-admin-audit-page">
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
                <rect width="32" height="32" rx="6" fill="#D97706" />
                <path d="M16 6L18.5 11L24 12L20 16L21 22L16 19L11 22L12 16L8 12L13.5 11L16 6Z" fill="white" />
              </svg>
            </div>
            <div className="header-title-group">
              <h1>Audit Logs</h1>
              <p>Super Admin</p>
            </div>
          </div>
          <div className="header-actions">
            <button className="icon-btn" title="Logout" onClick={logout}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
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
                <div className="live-indicator">
                  <span className="live-dot" />
                  <span>Live</span>
                </div>
              </div>
              <div className="filters-bar">
                <input type="text" className="search-input" placeholder="Search logs..." value={search} onChange={handleSearchChange} />
                <select className="filter-select" value={actionFilter} onChange={handleActionFilterChange}>
                  <option value="">All Actions</option>
                  {actions.map((action) => (
                    <option key={action} value={action}>{action}</option>
                  ))}
                </select>
                <select className="filter-select" value={resultFilter} onChange={handleResultFilterChange}>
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
                    {loading ? (
                      <tr><td colSpan={6} className="loading">Loading...</td></tr>
                    ) : loadError ? (
                      <tr><td colSpan={6} className="empty-state">Failed to load audit logs</td></tr>
                    ) : (
                      entries.map((entry, index) => (
                        <tr
                          key={entry.log.id !== undefined ? entry.log.id : index}
                          style={{ animation: 'fadeIn 0.5s ease', display: entry.visible ? '' : 'none' }}
                        >
                          <td><span className="timestamp">{formatDate(entry.log.timestamp)}</span></td>
                          <td><strong>{entry.log.action || 'N/A'}</strong></td>
                          <td>{entry.log.actorEmail || 'System'}</td>
                          <td>{entry.log.actorRole || 'N/A'}</td>
                          <td>{targetText(entry.log)}</td>
                          <td>
                            <span className={`badge ${badgeClass(entry.log.result)}`}>
                              {entry.log.result || 'N/A'}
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

      {toast && (
        <div
          className={`toast toast-${toast.type}`}
          style={{
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            padding: '12px 24px',
            borderRadius: '8px',
            fontSize: '14px',
            zIndex: '1000',
            animation: 'slideIn 0.3s ease',
            background: toast.type === 'error' ? '#DC2626' : toast.type === 'success' ? '#059669' : '#3B82F6',
            color: 'white',
          }}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

function getAuthHeaders() {
  const token = localStorage.getItem('accessToken');
  const role = localStorage.getItem('userRole') || 'Superuser';
  const userId = localStorage.getItem('userId') || '1';
  const headers = {
    'Content-Type': 'application/json',
    'x-role': role,
    'x-user-id': String(userId),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

function unwrapData(json) {
  if (!json) return null;
  if (Array.isArray(json)) return json;
  if (typeof json === 'object' && 'data' in json) return json.data;
  return json;
}
