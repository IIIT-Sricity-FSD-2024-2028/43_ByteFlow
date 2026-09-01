const API_BASE = '/api';

function getAuthHeaders() {
    const token = localStorage.getItem('accessToken');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
}

function unwrapData(json) {
    if (json && typeof json === 'object' && 'data' in json) return json.data;
    return json;
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed; bottom: 20px; right: 20px; padding: 12px 24px;
        border-radius: 8px; font-size: 14px; z-index: 1000; animation: slideIn 0.3s ease;
        background: ${type === 'error' ? '#DC2626' : type === 'success' ? '#059669' : '#3B82F6'};
        color: white;
    `;
    document.body.appendChild(toast);
    setTimeout(() => { toast.style.animation = 'slideOut 0.3s ease'; setTimeout(() => toast.remove(), 300); }, 3000);
}

const animStyle = document.createElement('style');
animStyle.textContent = `
    @keyframes slideIn { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
    @keyframes slideOut { from { opacity: 1; transform: translateX(0); } to { opacity: 0; transform: translateX(20px); } }
`;
document.head.appendChild(animStyle);

function formatRole(role) {
    const roleMap = {
        'Superuser': 'Super Admin', 'TechnicalAdmin': 'Technical Admin',
        'SupervisorVerificationAdmin': 'Verification Admin', 'OperationsAdmin': 'Operations Admin',
        'MasterAdmin': 'Master Admin', 'Admin': 'Admin', 'Admin1': 'Admin 1',
        'Admin2': 'Admin 2', 'Admin3': 'Admin 3', 'Supervisor': 'Supervisor',
        'Farmer': 'Farmer', 'Worker': 'Worker',
        'OPERATIONS_ADMIN': 'Operations Admin', 'TECHNICAL_ADMIN': 'Technical Admin',
        'SUPERVISOR_VERIFICATION_ADMIN': 'Verification Admin'
    };
    return roleMap[role] || role;
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString();
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function logout() {
    localStorage.clear();
    window.location.href = '../global/index.html';
}


async function loadData() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="loading">Loading escalations & reports...</div>';
    try {
        const [esRes, overviewRes, usersRes] = await Promise.all([
            fetch(`${API_BASE}/admin/escalations`, { headers: getAuthHeaders() }),
            fetch(`${API_BASE}/admin/overview`, { headers: getAuthHeaders() }),
            fetch(`${API_BASE}/users`, { headers: getAuthHeaders() })
        ]);

        const esJson = esRes.ok ? await esRes.json() : {};
        const esData = unwrapData(esJson) || {};
        const escalations = esData.escalations || [];

        const overview = overviewRes.ok ? unwrapData(await overviewRes.json()) : {};
        const users = usersRes.ok ? (unwrapData(await usersRes.json()) || []) : [];

        const roleCounts = {};
        users.forEach(u => { roleCounts[u.role] = (roleCounts[u.role] || 0) + 1; });
        const activeUsers = users.filter(u => u.status === 'active' || u.status === 'VERIFIED').length;
        const pendingUsers = users.filter(u => u.status === 'pending' || u.status === 'PENDING_VERIFICATION').length;

        let html = `
            <div class="stats-grid">
                <div class="stat-card"><div class="stat-value">${overview.totalUsers || users.length || 0}</div><div class="stat-label">Total Users</div></div>
                <div class="stat-card" style="border-left: 4px solid #059669;"><div class="stat-value" style="color:#059669;">${activeUsers}</div><div class="stat-label">Active Users</div></div>
                <div class="stat-card" style="border-left: 4px solid #D97706;"><div class="stat-value" style="color:#D97706;">${pendingUsers}</div><div class="stat-label">Pending Users</div></div>
                <div class="stat-card"><div class="stat-value">${overview.totalFarms || 0}</div><div class="stat-label">Total Farms</div></div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">User Distribution</h2></div>
                <div style="margin-top: 16px;">
                    ${Object.entries(roleCounts).map(([role, count]) => {
                        const pct = users.length > 0 ? ((count / users.length) * 100).toFixed(1) : 0;
                        return `<div style="margin-bottom: 12px;"><div style="display: flex; justify-content: space-between; margin-bottom: 4px;"><span>${formatRole(role)}</span><span>${count} (${pct}%)</span></div><div style="background: #E5E7EB; border-radius: 4px; height: 8px; width: 100%;"><div style="background: #D97706; height: 100%; border-radius: 4px; width: ${pct}%;"></div></div></div>`;
                    }).join('')}
                </div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">System Status</h2></div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
                    <div style="padding: 16px; background: #D1FAE5; border-radius: 8px;"><div style="font-size: 24px; font-weight: 700; color: #059669;">${overview.openIssues || 0}</div><div style="font-size: 13px; color: #065F46;">Open Issues</div></div>
                    <div style="padding: 16px; background: #DBEAFE; border-radius: 8px;"><div style="font-size: 24px; font-weight: 700; color: #1D4ED8;">${overview.pendingVerifications || 0}</div><div style="font-size: 13px; color: #1E40AF;">Pending Verifications</div></div>
                </div>
            </div>`;

        if (escalations.length > 0) {
            html += `
            <div class="card">
                <div class="card-header"><h2 class="card-title">Escalations</h2></div>
                <div class="table-container">
                    <table>
                        <thead><tr><th>ID</th><th>Type</th><th>Description</th><th>Priority</th><th>Status</th><th>Escalated By</th><th>Actions</th></tr></thead>
                        <tbody>
                            ${escalations.map(e => `<tr><td>#${e.id}</td><td>${escapeHtml(e.type || 'N/A')}</td><td>${escapeHtml(e.description || 'N/A')}</td><td><span class="badge ${(e.priority || 'medium').toLowerCase()}">${e.priority || 'N/A'}</span></td><td><span class="badge ${e.status === 'resolved' ? 'active' : 'pending'}">${e.status || 'N/A'}</span></td><td>${escapeHtml(e.escalatedBy || 'System')}</td><td><button class="btn btn-primary" onclick="resolveEscalation(${e.id})">Resolve</button></td></tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`;
        } else {
            html += '<div class="card"><div class="empty-state"><div class="empty-state-icon">✅</div><p>No escalations</p><p style="font-size: 14px; margin-top: 8px;">All issues have been resolved at their original level</p></div></div>';
        }

        contentArea.innerHTML = html;
    } catch (error) {
        contentArea.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load data</p></div>';
    }
}

async function resolveEscalation(id) {
    if (!confirm('Mark this escalation as resolved?')) return;
    try {
        const response = await fetch(`${API_BASE}/admin/escalations/${id}/resolve`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
            body: JSON.stringify({ resolution: 'Resolved by Super Admin' })
        });
        if (response.ok) { showToast('Escalation resolved', 'success'); loadData(); }
        else { throw new Error('Failed'); }
    } catch (error) { showToast('Failed to resolve escalation', 'error'); }
}

document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('userRole') !== 'Superuser') { window.location.href = '../global/index.html'; return; }
    loadData();
    document.getElementById('logoutBtn').addEventListener('click', logout);
});
