import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './AuditLogs.css';
import { clearSession, getSession } from '../../services/storage';

// ---- static log entries, verbatim from legacy index.html ----
const LOGS = [
  {
    timestamp: '2026-03-25 14:32:01',
    userName: 'Admin User',
    userRole: 'Admin',
    action: 'DELETE_USER',
    actionClass: 'badge-action-delete',
    module: 'User Management',
    details: 'Deleted user ID: USR-098',
    ip: '192.168.1.10',
  },
  {
    timestamp: '2026-03-25 03:00:00',
    userName: 'System',
    userRole: 'System',
    action: 'DB_BACKUP',
    actionClass: 'badge-action-backup',
    module: 'Infrastructure',
    details: 'Automated daily backup completed',
    ip: 'localhost',
  },
  {
    timestamp: '2026-03-24 16:15:22',
    userName: 'Jane Smith',
    userRole: 'Supervisor',
    action: 'APPROVE_TASK',
    actionClass: 'badge-action-approve',
    module: 'Task Assignment',
    details: 'Approved harvest schedule for Zone 4',
    ip: '10.0.0.45',
  },
  {
    timestamp: '2026-03-24 10:45:11',
    userName: 'Mike Johnson',
    userRole: 'Farmer Worker',
    action: 'LOG_INVENTORY',
    actionClass: 'badge-action-login',
    module: 'Inventory',
    details: 'Used 50kg Fertilizer Type A',
    ip: '10.0.0.52',
  },
  {
    timestamp: '2026-03-23 09:20:05',
    userName: 'Admin User',
    userRole: 'Admin',
    action: 'UPDATE_ROLE',
    actionClass: 'badge-action-update',
    module: 'Role Management',
    details: "Modified 'Farmer Worker' permissions",
    ip: '192.168.1.10',
  },
  {
    timestamp: '2026-03-22 23:14:59',
    userName: 'Robert Chen',
    userRole: 'Farmer Worker',
    action: 'FAILED_LOGIN',
    actionClass: 'badge-action-failed',
    module: 'Authentication',
    details: 'Invalid password attempt (3x)',
    ip: '172.16.0.8',
  },
];

const ACTION_OPTIONS = [
  'DELETE_USER',
  'DB_BACKUP',
  'APPROVE_TASK',
  'LOG_INVENTORY',
  'UPDATE_ROLE',
  'FAILED_LOGIN',
  'CREATE_USER',
  'UPDATE_SETTINGS',
];

const MODULE_OPTIONS = [
  'User Management',
  'Infrastructure',
  'Task Assignment',
  'Inventory',
  'Role Management',
  'Authentication',
];

const CLOSE_SVG = (
  <svg viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18"></line>
    <line x1="6" y1="6" x2="18" y2="18"></line>
  </svg>
);

function downloadCsv(rows, filename) {
  let csvContent = 'Timestamp,User,Role,Action,Module,Details,IP Address\n';
  rows.forEach((log) => {
    csvContent += `"${log.timestamp}","${log.userName}","${log.userRole}","${log.action}","${log.module}","${log.details}","${log.ip}"\n`;
  });
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function AuditLogs() {
  const navigate = useNavigate();
  const searchRef = useRef(null);

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [loadMore, setLoadMore] = useState({ label: 'Load More Records', disabled: false });
  const [modalLog, setModalLog] = useState(null);
  const [copiedIp, setCopiedIp] = useState(null);
  const [copyLabel, setCopyLabel] = useState('Copy Details');
  const [toast, setToast] = useState(null);

  // ---- legacy filterTable() ----
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

  const visibleLogs = LOGS.filter((log) => {
    const term = search.toLowerCase();
    const matchesSearch =
      !term ||
      log.userName.toLowerCase().includes(term) ||
      log.userRole.toLowerCase().includes(term) ||
      log.action.toLowerCase().includes(term) ||
      log.details.toLowerCase().includes(term);
    const matchesAction = !actionFilter || log.action === actionFilter;
    const matchesModule = !moduleFilter || log.module === moduleFilter;
    let matchesDate = true;
    if (dateFilter) {
      const rowDate = new Date(log.timestamp);
      if (dateFilter === 'today') matchesDate = rowDate >= today;
      else if (dateFilter === '7days') matchesDate = rowDate >= sevenDaysAgo;
      else if (dateFilter === '30days') matchesDate = rowDate >= thirtyDaysAgo;
    }
    return matchesSearch && matchesAction && matchesModule && matchesDate;
  });

  const hasActiveFilters = Boolean(search || actionFilter || moduleFilter || dateFilter);
  const tableInfo = `Showing ${visibleLogs.length} of ${LOGS.length} entries`;
  const loadMoreVisible = hasActiveFilters ? visibleLogs.length < LOGS.length : LOGS.length < 20;

  // ---- legacy showToast() ----
  function showToast(message, type = 'success') {
    setToast({ message, type, show: false });
  }

  useEffect(() => {
    if (!toast) return undefined;
    const t1 = setTimeout(() => setToast((t) => (t ? { ...t, show: true } : t)), 10);
    const t2 = setTimeout(() => setToast((t) => (t ? { ...t, show: false } : t)), 3000);
    const t3 = setTimeout(() => setToast(null), 3300);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [toast && toast.message, toast && toast.type]);

  // ---- legacy body overflow + Escape handling ----
  useEffect(() => {
    if (modalLog) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [modalLog]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape' && modalLog) setModalLog(null);
      if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
        const activeEl = document.activeElement;
        if (activeEl.tagName !== 'INPUT' && activeEl.tagName !== 'TEXTAREA' && activeEl.tagName !== 'SELECT') {
          e.preventDefault();
          searchRef.current && searchRef.current.focus();
        }
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalLog]);

  function clearAllFilters() {
    setSearch('');
    setActionFilter('');
    setModuleFilter('');
    setDateFilter('');
    showToast('Filters cleared');
  }

  // ---- legacy Export CSV (visible rows only) ----
  function exportCsv() {
    if (visibleLogs.length === 0) {
      showToast('No data to export', 'error');
      return;
    }
    downloadCsv(visibleLogs, `audit-logs-${new Date().toISOString().split('T')[0]}.csv`);
    showToast(`Exported ${visibleLogs.length} records successfully!`);
  }

  // ---- legacy Load More (additionalLogs is empty in legacy: goes straight to "No More Records") ----
  function handleLoadMore() {
    setLoadMore({ label: 'No More Records', disabled: true });
  }

  // ---- legacy badge click: toggle action filter ----
  function toggleActionFilter(action) {
    if (actionFilter === action) setActionFilter('');
    else setActionFilter(action);
  }

  // ---- legacy IP click: copy to clipboard ----
  function copyIp(ip) {
    navigator.clipboard
      .writeText(ip)
      .then(() => {
        setCopiedIp(ip);
        setTimeout(() => setCopiedIp(null), 1500);
      })
      .catch(() => {
        showToast('Failed to copy IP address', 'error');
      });
  }

  // ---- legacy modal Copy Details ----
  function copyDetails() {
    if (!modalLog) return;
    const text = `Timestamp: ${modalLog.timestamp}
User: ${modalLog.userName} (${modalLog.userRole})
Action: ${modalLog.action}
Module: ${modalLog.module}
Details: ${modalLog.details}
IP Address: ${modalLog.ip}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopyLabel('Copied!');
      setTimeout(() => setCopyLabel('Copy Details'), 1500);
    });
  }

  function handleLogout() {
    if (window.confirm('Logout?')) {
      clearSession();
      window.location.assign('/login'); // full reload so no stale auth context survives
    }
  }

  return (
    <div className="audit-logs-page">
      {/* ==================== HEADER ==================== */}
      <header className="header">
        <div className="header-title">
          <h1>Admin Dashboard</h1>
          <p>System Control &amp; Management</p>
        </div>
        <div className="header-actions">
          <button className="btn-icon" title="Logout" onClick={handleLogout}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </button>
        </div>
      </header>

      {/* ==================== PAGE HEADER ==================== */}
      <div className="page-header">
        <div className="page-header-icon" onClick={() => navigate('/admin/super')} style={{ cursor: 'pointer' }}>
          <svg viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </div>
        <div className="page-header-content">
          <h1>Audit Logs</h1>
          <p>System-wide immutable activity tracking.</p>
        </div>
      </div>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="main-content">
        <div className="filter-bar">
          <div className="filter-left">
            <div className="search-wrapper">
              <svg className="search-icon" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                type="text"
                className="search-input"
                placeholder="Search by user, action, or details..."
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="filter-group">
              <select className="filter-select" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
                <option value="">All Actions</option>
                {ACTION_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <select className="filter-select" value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}>
                <option value="">All Modules</option>
                {MODULE_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select className="filter-select" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)}>
                <option value="">All Time</option>
                <option value="today">Today</option>
                <option value="7days">Last 7 Days</option>
                <option value="30days">Last 30 Days</option>
              </select>
            </div>
            {hasActiveFilters && (
              <button className="btn-clear-filters visible" onClick={clearAllFilters}>
                {CLOSE_SVG}
                Clear Filters
              </button>
            )}
          </div>
          <div className="filter-right">
            <button className="btn-export" onClick={exportCsv}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              Export CSV
            </button>
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th className="col-timestamp">Timestamp</th>
                <th className="col-user">User</th>
                <th className="col-action">Action</th>
                <th className="col-module">Module</th>
                <th className="col-details">Details</th>
                <th className="col-ip">IP Address</th>
              </tr>
            </thead>
            <tbody>
              {visibleLogs.map((log, i) => (
                <tr key={i} onClick={() => setModalLog(log)} style={{ cursor: 'pointer' }}>
                  <td className="col-timestamp">
                    <span className="timestamp">{log.timestamp}</span>
                  </td>
                  <td className="col-user">
                    <div className="user-cell">
                      <span className="user-name">{log.userName}</span>
                      <span className="user-role">{log.userRole}</span>
                    </div>
                  </td>
                  <td className="col-action">
                    <span
                      className={`badge-action ${log.actionClass}${actionFilter === log.action ? ' active-filter' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleActionFilter(log.action);
                      }}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="col-module">
                    <span className="module-text">{log.module}</span>
                  </td>
                  <td className="col-details">
                    <span className="details-text">{log.details}</span>
                  </td>
                  <td className="col-ip">
                    <span
                      className="ip-address"
                      style={copiedIp === log.ip ? { color: 'var(--color-primary)' } : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        copyIp(log.ip);
                      }}
                    >
                      {copiedIp === log.ip ? 'Copied!' : log.ip}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="table-footer">
          <div className="table-info">{tableInfo}</div>
          {loadMoreVisible && (
            <button className="btn-load-more" onClick={handleLoadMore} disabled={loadMore.disabled}>
              {loadMore.label}
            </button>
          )}
        </div>
      </main>

      {/* ==================== LOG DETAIL MODAL ==================== */}
      {modalLog && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setModalLog(null)}>
          <div className="modal">
            <div className="modal-header">
              <h3>Log Details</h3>
              <button className="modal-close" onClick={() => setModalLog(null)}>
                {CLOSE_SVG}
              </button>
            </div>
            <div className="modal-body">
              <div className="modal-detail-row">
                <span className="modal-detail-label">Timestamp</span>
                <span className="modal-detail-value">{modalLog.timestamp}</span>
              </div>
              <div className="modal-detail-row">
                <span className="modal-detail-label">User</span>
                <span className="modal-detail-value">{modalLog.userName}</span>
              </div>
              <div className="modal-detail-row">
                <span className="modal-detail-label">Role</span>
                <span className="modal-detail-value">{modalLog.userRole}</span>
              </div>
              <div className="modal-detail-row">
                <span className="modal-detail-label">Action</span>
                <span className="modal-detail-value">
                  <span className={`badge-action ${modalLog.actionClass}`}>{modalLog.action}</span>
                </span>
              </div>
              <div className="modal-detail-row">
                <span className="modal-detail-label">Module</span>
                <span className="modal-detail-value">{modalLog.module}</span>
              </div>
              <div className="modal-detail-row">
                <span className="modal-detail-label">Details</span>
                <span className="modal-detail-value">{modalLog.details}</span>
              </div>
              <div className="modal-detail-row">
                <span className="modal-detail-label">IP Address</span>
                <span className="modal-detail-value" style={{ fontFamily: 'monospace' }}>
                  {modalLog.ip}
                </span>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-copy" onClick={copyDetails}>
                <svg viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
                <span>{copyLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TOAST ==================== */}
      {toast && (
        <div className={`toast toast-${toast.type}${toast.show ? ' show' : ''}`}>
          <span>{toast.message}</span>
          <button className="toast-close" onClick={() => setToast(null)}>
            &times;
          </button>
        </div>
      )}
    </div>
  );
}
