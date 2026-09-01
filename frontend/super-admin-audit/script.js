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
    contentArea.innerHTML = '<div class="loading">Loading audit logs...</div>';
    try {
        const response = await fetch(`${API_BASE}/admin/audit-logs?limit=100`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to load');
        const json = await response.json();
        const { logs } = unwrapData(json) || {};
        if (!logs || !logs.length) { contentArea.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📋</div><p>No audit logs found</p></div>'; return; }
        contentArea.innerHTML = `
            <div class="card">
                <div class="card-header"><h2 class="card-title">Audit Logs</h2></div>
                <div class="table-container">
                    <table>
                        <thead><tr><th>Timestamp</th><th>Action</th><th>Actor</th><th>Role</th><th>Target</th><th>Result</th></tr></thead>
                        <tbody>
                            ${logs.map(log => `<tr><td>${formatDate(log.timestamp)}</td><td><strong>${log.action || 'N/A'}</strong></td><td>${escapeHtml(log.actorEmail || 'System')}</td><td>${escapeHtml(log.actorRole || 'N/A')}</td><td>${log.targetType || '-'}${log.targetId ? ' #' + log.targetId : ''}</td><td><span class="badge ${log.result === 'SUCCESS' ? 'active' : log.result === 'DENIED' ? 'rejected' : 'pending'}">${log.result || 'N/A'}</span></td></tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`;
    } catch (error) {
        contentArea.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load audit logs</p></div>';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('userRole') !== 'Superuser') { window.location.href = '../global/index.html'; return; }
    loadData();
    document.getElementById('logoutBtn').addEventListener('click', logout);
});
