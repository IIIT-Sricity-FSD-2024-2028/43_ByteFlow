import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './SuperAdminEscalations.css';
import './superAdminShared.css';

export default function SuperAdminEscalations() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [escalations, setEscalations] = useState([]);
  const [overview, setOverview] = useState({});
  const [users, setUsers] = useState([]);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const toastOutTimerRef = useRef(null);

  useEffect(() => {
    if (localStorage.getItem('userRole') !== 'Superuser') {
      navigate('/admin-role-select');
      return;
    }
    loadData();
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (toastOutTimerRef.current) clearTimeout(toastOutTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  async function loadData() {
    setLoading(true);
    setError(false);
    try {
      const [esRes, overviewRes, usersRes] = await Promise.all([
        fetch('/api/admin/escalations', { headers: getAuthHeaders() }),
        fetch('/api/admin/overview', { headers: getAuthHeaders() }),
        fetch('/api/users', { headers: getAuthHeaders() }),
      ]);

      const esJson = esRes.ok ? await esRes.json() : {};
      const esData = unwrapData(esJson) || {};
      setEscalations(esData.escalations || []);

      setOverview(overviewRes.ok ? (unwrapData(await overviewRes.json()) || {}) : {});
      setUsers(usersRes.ok ? (unwrapData(await usersRes.json()) || []) : []);
    } catch (err) {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  function showToast(message, type = 'info') {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    if (toastOutTimerRef.current) clearTimeout(toastOutTimerRef.current);
    setToast({ message, type, anim: 'slideIn' });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev ? { ...prev, anim: 'slideOut' } : null));
      toastOutTimerRef.current = setTimeout(() => setToast(null), 300);
    }, 3000);
  }

  async function resolveEscalation(id) {
    if (!window.confirm('Mark this escalation as resolved?')) return;
    try {
      const response = await fetch(`/api/admin/escalations/${id}/resolve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ resolution: 'Resolved by Super Admin' }),
      });
      if (response.ok) {
        showToast('Escalation resolved', 'success');
        loadData();
      } else {
        throw new Error('Failed');
      }
    } catch (err) {
      showToast('Failed to resolve escalation', 'error');
    }
  }

  function logout() {
    localStorage.clear();
    window.location.assign('/select-role');
  }

  const roleCounts = {};
  users.forEach((u) => {
    roleCounts[u.role] = (roleCounts[u.role] || 0) + 1;
  });
  const activeUsers = users.filter((u) => u.status === 'active' || u.status === 'VERIFIED').length;
  const pendingUsers = users.filter((u) => u.status === 'pending' || u.status === 'PENDING_VERIFICATION').length;

  return (
    <div className="super-admin-escalations-page sa-page">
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
              <h1>Escalations & Reports</h1>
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
            {loading ? (
              <div className="loading">Loading escalations & reports...</div>
            ) : error ? (
              <div className="empty-state">
                <div className="empty-state-icon">⚠️</div>
                <p>Failed to load data</p>
              </div>
            ) : (
              <>
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-value">{overview.totalUsers || users.length || 0}</div>
                    <div className="stat-label">Total Users</div>
                  </div>
                  <div className="stat-card" style={{ borderLeft: '4px solid #059669' }}>
                    <div className="stat-value" style={{ color: '#059669' }}>{activeUsers}</div>
                    <div className="stat-label">Active Users</div>
                  </div>
                  <div className="stat-card" style={{ borderLeft: '4px solid #D97706' }}>
                    <div className="stat-value" style={{ color: '#D97706' }}>{pendingUsers}</div>
                    <div className="stat-label">Pending Users</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-value">{overview.totalFarms || 0}</div>
                    <div className="stat-label">Total Farms</div>
                  </div>
                </div>

                <div className="card">
                  <div className="card-header"><h2 className="card-title">User Distribution</h2></div>
                  <div style={{ marginTop: 16 }}>
                    {Object.entries(roleCounts).map(([role, count]) => {
                      const pct = users.length > 0 ? ((count / users.length) * 100).toFixed(1) : 0;
                      return (
                        <div key={role} style={{ marginBottom: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span>{formatRole(role)}</span>
                            <span>{count} ({pct}%)</span>
                          </div>
                          <div style={{ background: '#E5E7EB', borderRadius: 4, height: 8, width: '100%' }}>
                            <div style={{ background: '#D97706', height: '100%', borderRadius: 4, width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="card">
                  <div className="card-header"><h2 className="card-title">System Status</h2></div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
                    <div style={{ padding: 16, background: '#D1FAE5', borderRadius: 8 }}>
                      <div style={{ fontSize: 24, fontWeight: 700, color: '#059669' }}>{overview.openIssues || 0}</div>
                      <div style={{ fontSize: 13, color: '#065F46' }}>Open Issues</div>
                    </div>
                    <div style={{ padding: 16, background: '#DBEAFE', borderRadius: 8 }}>
                      <div style={{ fontSize: 24, fontWeight: 700, color: '#1D4ED8' }}>{overview.pendingVerifications || 0}</div>
                      <div style={{ fontSize: 13, color: '#1E40AF' }}>Pending Verifications</div>
                    </div>
                  </div>
                </div>

                {escalations.length > 0 ? (
                  <div className="card">
                    <div className="card-header"><h2 className="card-title">Escalations</h2></div>
                    <div className="table-container">
                      <table>
                        <thead>
                          <tr><th>ID</th><th>Type</th><th>Description</th><th>Priority</th><th>Status</th><th>Escalated By</th><th>Actions</th></tr>
                        </thead>
                        <tbody>
                          {escalations.map((e) => (
                            <tr key={e.id}>
                              <td>#{e.id}</td>
                              <td>{e.type || 'N/A'}</td>
                              <td>{e.description || 'N/A'}</td>
                              <td><span className={`badge ${(e.priority || 'medium').toLowerCase()}`}>{e.priority || 'N/A'}</span></td>
                              <td><span className={`badge ${e.status === 'resolved' ? 'active' : 'pending'}`}>{e.status || 'N/A'}</span></td>
                              <td>{e.escalatedBy || 'System'}</td>
                              <td><button className="btn btn-primary" onClick={() => resolveEscalation(e.id)}>Resolve</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="card">
                    <div className="empty-state">
                      <div className="empty-state-icon">✅</div>
                      <p>No escalations</p>
                      <p style={{ fontSize: 14, marginTop: 8 }}>All issues have been resolved at their original level</p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div
          className={`toast toast-${toast.type}`}
          style={{
            position: 'fixed',
            bottom: 20,
            right: 20,
            padding: '12px 24px',
            borderRadius: 8,
            fontSize: 14,
            zIndex: 1000,
            animation: `${toast.anim} 0.3s ease`,
            background: toast.type === 'error' ? '#DC2626' : toast.type === 'success' ? '#059669' : '#3B82F6',
            color: 'white',
          }}
        >
          {toast.message}
        </div>
      )}
      <style>{`
        @keyframes slideIn { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes slideOut { from { opacity: 1; transform: translateX(0); } to { opacity: 0; transform: translateX(20px); } }
      `}</style>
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

function formatRole(role) {
  const roleMap = {
    'Superuser': 'Super Admin', 'TechnicalAdmin': 'Technical Admin',
    'SupervisorVerificationAdmin': 'Verification Admin', 'OperationsAdmin': 'Operations Admin',
    'Admin': 'Admin', 'Admin1': 'Admin 1',
    'Admin2': 'Admin 2', 'Admin3': 'Admin 3', 'Supervisor': 'Supervisor',
    'Farmer': 'Farmer', 'Worker': 'Worker',
    'OPERATIONS_ADMIN': 'Operations Admin', 'TECHNICAL_ADMIN': 'Technical Admin',
    'SUPERVISOR_VERIFICATION_ADMIN': 'Verification Admin',
  };
  return roleMap[role] || role;
}

function formatDate(dateString) {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleString();
}
