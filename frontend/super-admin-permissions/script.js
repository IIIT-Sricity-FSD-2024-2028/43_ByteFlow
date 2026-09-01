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
    contentArea.innerHTML = '<div class="loading">Loading permissions...</div>';
    try {
        const response = await fetch(`${API_BASE}/permissions/matrix`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to load');
        const json = await response.json();
        const matrix = unwrapData(json) || {};
        const roles = [
            { key: 'OperationsAdmin', label: 'Operations Admin' },
            { key: 'TechnicalAdmin', label: 'Technical Admin' },
            { key: 'SupervisorVerificationAdmin', label: 'Verification Admin' },
            { key: 'Superuser', label: 'Super Admin' },
        ];
        const modules = ['user_management', 'task_management', 'crop_management', 'issue_management', 'inspection_management', 'finance_management', 'reports_analytics', 'audit_logs', 'system_settings'];
        contentArea.innerHTML = `
            <div class="card">
                <div class="card-header"><h2 class="card-title">Permission Matrix</h2></div>
                <div style="overflow-x: auto;">
                    <table class="permission-matrix">
                        <thead><tr><th>Module</th>${roles.map(r => `<th>${r.label}</th>`).join('')}</tr></thead>
                        <tbody>
                            ${modules.map(module => `<tr><td>${module.replace(/_/g, ' ')}</td>${roles.map(role => {
                                const roleData = matrix[role.key] || {};
                                const modData = roleData[module] || {};
                                const hasView = modData.VIEW || modData.view;
                                const hasEdit = modData.EDIT || modData.edit;
                                return `<td>${hasView && hasEdit ? '<span class="permission-yes">✓ Full</span>' : hasView ? '<span class="permission-view">◎ View</span>' : '<span class="permission-no">✗</span>'}</td>`;
                            }).join('')}</tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Role Descriptions</h2></div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px;">
                    <div style="padding: 16px; background: #F9FAFB; border-radius: 8px;"><h3 style="margin-bottom: 8px;">Operations Admin</h3><p style="font-size: 13px; color: #6B7280;">Manages day-to-day operations including farms, tasks, requests, inspections, and issues.</p></div>
                    <div style="padding: 16px; background: #F9FAFB; border-radius: 8px;"><h3 style="margin-bottom: 8px;">Technical Admin</h3><p style="font-size: 13px; color: #6B7280;">Manages system health, monitoring, errors, security events, and technical configuration.</p></div>
                    <div style="padding: 16px; background: #F9FAFB; border-radius: 8px;"><h3 style="margin-bottom: 8px;">Verification Admin</h3><p style="font-size: 13px; color: #6B7280;">Handles identity verification, document review, certifications, and approval workflows.</p></div>
                    <div style="padding: 16px; background: #FEF3C7; border-radius: 8px;"><h3 style="margin-bottom: 8px;">Super Admin</h3><p style="font-size: 13px; color: #92400E;">Full platform access including admin management, audit logs, and system configuration.</p></div>
                </div>
            </div>`;
    } catch (error) {
        contentArea.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load permissions</p></div>';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('userRole') !== 'Superuser') { window.location.href = '../global/index.html'; return; }
    loadData();
    document.getElementById('logoutBtn').addEventListener('click', logout);
});
