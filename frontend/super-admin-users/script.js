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


function renderUserRows(users) {
    return (users || []).map(user => `
        <tr>
            <td>${user.id}</td>
            <td>${escapeHtml(user.name || '-')}</td>
            <td>${escapeHtml(user.email || user.phone || '-')}</td>
            <td>${formatRole(user.role)}</td>
            <td><span class="badge ${user.status === 'active' ? 'active' : user.status === 'pending' ? 'pending' : 'disabled'}">${user.status || 'N/A'}</span></td>
        </tr>
    `).join('');
}

function filterUsers() {
    const search = document.getElementById('userSearch').value.toLowerCase();
    const roleFilter = document.getElementById('userRoleFilter').value;
    const statusFilter = document.getElementById('userStatusFilter').value;
    const allUsers = window.allUsers || [];
    const filtered = allUsers.filter(u => {
        const matchSearch = !search || (u.name && u.name.toLowerCase().includes(search)) || (u.email && u.email.toLowerCase().includes(search)) || (u.phone && String(u.phone).includes(search));
        return matchSearch && (!roleFilter || u.role === roleFilter) && (!statusFilter || u.status === statusFilter);
    });
    document.getElementById('usersTableBody').innerHTML = renderUserRows(filtered);
}

async function loadData() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="loading">Loading users...</div>';
    try {
        const response = await fetch(`${API_BASE}/users`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to load');
        const json = await response.json();
        const users = unwrapData(json) || [];
        if (!users.length) { contentArea.innerHTML = '<div class="empty-state"><div class="empty-state-icon">👥</div><p>No users found</p></div>'; return; }
        const roleCounts = {};
        users.forEach(u => { roleCounts[u.role] = (roleCounts[u.role] || 0) + 1; });
        window.allUsers = users;
        contentArea.innerHTML = `
            <div class="card" style="margin-bottom: 20px;">
                <h2 style="margin-bottom: 16px; font-size:16px; font-weight:600;">Users by Role</h2>
                <div style="display: flex; gap: 16px; flex-wrap: wrap;">
                    ${Object.entries(roleCounts).map(([role, count]) => `<div style="padding: 12px 20px; background: #F9FAFB; border-radius: 8px;"><div style="font-size: 24px; font-weight: 700; color: #111827;">${count}</div><div style="font-size: 12px; color: #6B7280;">${formatRole(role)}</div></div>`).join('')}
                </div>
            </div>
            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">All Users</h2>
                    <input type="text" class="search-input" placeholder="Search users..." id="userSearch" oninput="filterUsers()">
                </div>
                <div class="filters">
                    <select class="filter-select" id="userRoleFilter" onchange="filterUsers()"><option value="">All Roles</option><option value="Farmer">Farmer</option><option value="Worker">Worker</option><option value="Supervisor">Supervisor</option><option value="TechnicalAdmin">Technical Admin</option><option value="OperationsAdmin">Operations Admin</option><option value="SupervisorVerificationAdmin">Verification Admin</option></select>
                    <select class="filter-select" id="userStatusFilter" onchange="filterUsers()"><option value="">All Status</option><option value="active">Active</option><option value="pending">Pending</option><option value="blocked">Blocked</option></select>
                </div>
                <div class="table-container"><table><thead><tr><th>ID</th><th>Name</th><th>Email/Phone</th><th>Role</th><th>Status</th></tr></thead><tbody id="usersTableBody">${renderUserRows(users.slice(0, 100))}</tbody></table></div>
            </div>`;
    } catch (error) {
        contentArea.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load users</p></div>';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('userRole') !== 'Superuser') { window.location.href = '../global/index.html'; return; }
    loadData();
    document.getElementById('logoutBtn').addEventListener('click', logout);
});
