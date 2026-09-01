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
    contentArea.innerHTML = '<div class="loading">Loading admin accounts...</div>';

    try {
        const response = await fetch(`${API_BASE}/admin/accounts`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
        const json = await response.json();
        const admins = unwrapData(json) || [];

        const adminRoleKeys = ['Superuser', 'TechnicalAdmin', 'SupervisorVerificationAdmin', 'OperationsAdmin', 'MasterAdmin', 'Admin', 'Admin1', 'Admin2', 'Admin3'];
        const activeCount = admins.filter(a => adminRoleKeys.includes(a.role) && a.status === 'active').length;
        const disabledCount = admins.filter(a => adminRoleKeys.includes(a.role) && a.status === 'disabled').length;

        contentArea.innerHTML = `
            <div style="margin-bottom: 16px;">
                <button class="btn btn-primary" onclick="openModal('createAdminModal')">+ Create New Admin</button>
            </div>
            <div class="stats-grid" style="margin-bottom: 24px;">
                <div class="stat-card"><div class="stat-value">${admins.length}</div><div class="stat-label">Total Admins</div></div>
                <div class="stat-card" style="border-left: 4px solid #059669;"><div class="stat-value" style="color:#059669;">${activeCount}</div><div class="stat-label">Active</div></div>
                <div class="stat-card" style="border-left: 4px solid #D97706;"><div class="stat-value" style="color:#D97706;">${disabledCount}</div><div class="stat-label">Inactive</div></div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Admin Accounts</h2></div>
                <div class="table-container">
                    <table>
                        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Department</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
                        <tbody>
                            ${admins.map(admin => `
                                <tr>
                                    <td><strong>${escapeHtml(admin.name || 'N/A')}</strong></td>
                                    <td>${escapeHtml(admin.email || 'N/A')}</td>
                                    <td><span class="badge">${formatRole(admin.role)}</span></td>
                                    <td>${getDepartment(admin.role)}</td>
                                    <td><span class="badge ${admin.status === 'active' ? 'active' : 'disabled'}">${admin.status === 'active' ? 'Active' : 'Inactive'}</span></td>
                                    <td>${admin.createdAt ? formatDate(admin.createdAt) : 'N/A'}</td>
                                    <td>
                                        <button class="btn btn-secondary" onclick="viewAdmin(${admin.id})">View</button>
                                        ${admin.role !== 'Superuser' ? `
                                            <button class="btn btn-secondary" onclick="editAdmin(${admin.id})">Edit</button>
                                            <button class="btn ${admin.status === 'active' ? 'btn-danger' : 'btn-primary'}" onclick="toggleAdminStatus(${admin.id}, '${admin.status}')">${admin.status === 'active' ? 'Deactivate' : 'Activate'}</button>
                                        ` : '<span style="color:#9CA3AF;font-size:12px;">Protected</span>'}
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    } catch (error) {
        contentArea.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load admin accounts</p></div>';
    }
}

function getDepartment(role) {
    const d = { 'TechnicalAdmin':'Technical', 'SupervisorVerificationAdmin':'Verification', 'OperationsAdmin':'Operations', 'MasterAdmin':'Administration', 'Admin':'Administration', 'Superuser':'System' };
    return d[role] || 'General';
}

async function viewAdmin(id) {
    try {
        const response = await fetch(`${API_BASE}/admin/accounts`, { headers: getAuthHeaders() });
        const json = await response.json();
        const admins = unwrapData(json) || [];
        const admin = admins.find(a => a.id === id);
        if (!admin) { showToast('Admin not found', 'error'); return; }
        document.getElementById('viewAdminContent').innerHTML = `
            <div class="detail-grid">
                <div class="detail-item"><div class="detail-label">Full Name</div><div class="detail-value">${escapeHtml(admin.name || 'N/A')}</div></div>
                <div class="detail-item"><div class="detail-label">Email</div><div class="detail-value">${escapeHtml(admin.email || 'N/A')}</div></div>
                <div class="detail-item"><div class="detail-label">Role</div><div class="detail-value">${formatRole(admin.role)}</div></div>
                <div class="detail-item"><div class="detail-label">Department</div><div class="detail-value">${getDepartment(admin.role)}</div></div>
                <div class="detail-item"><div class="detail-label">Status</div><div class="detail-value">${admin.status === 'active' ? 'Active' : 'Inactive'}</div></div>
                <div class="detail-item"><div class="detail-label">Created</div><div class="detail-value">${admin.createdAt ? formatDate(admin.createdAt) : 'N/A'}</div></div>
                <div class="detail-item"><div class="detail-label">Last Login</div><div class="detail-value">${admin.lastLoginAt ? formatDate(admin.lastLoginAt) : 'Never'}</div></div>
                <div class="detail-item"><div class="detail-label">Admin ID</div><div class="detail-value">${admin.id}</div></div>
            </div>`;
        openModal('viewAdminModal');
    } catch (error) { showToast('Failed to load admin details', 'error'); }
}

async function editAdmin(id) {
    try {
        const response = await fetch(`${API_BASE}/admin/accounts`, { headers: getAuthHeaders() });
        const json = await response.json();
        const admins = unwrapData(json) || [];
        const admin = admins.find(a => a.id === id);
        if (!admin) { showToast('Admin not found', 'error'); return; }
        document.getElementById('editAdminId').value = admin.id;
        document.getElementById('editAdminName').value = admin.name || '';
        document.getElementById('editAdminEmail').value = admin.email || '';
        document.getElementById('editAdminRole').value = admin.role || '';
        document.getElementById('editAdminStatus').value = admin.status || 'active';
        openModal('editAdminModal');
    } catch (error) { showToast('Failed to load admin details', 'error'); }
}

async function toggleAdminStatus(adminId, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'disabled' : 'active';
    if (!confirm(`Are you sure you want to ${newStatus === 'disabled' ? 'disable' : 'enable'} this admin?`)) return;
    try {
        const response = await fetch(`${API_BASE}/admin/accounts/${adminId}/status`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
            body: JSON.stringify({ status: newStatus })
        });
        if (!response.ok) { const r = await response.json(); throw new Error(r.message || 'Failed'); }
        showToast(`Admin ${newStatus === 'disabled' ? 'disabled' : 'enabled'} successfully`, 'success');
        loadData();
    } catch (error) { showToast(error.message, 'error'); }
}

async function handleCreateAdmin(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    try {
        const response = await fetch(`${API_BASE}/admin/create`, {
            method: 'POST', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
            body: JSON.stringify({ name: formData.get('name'), email: formData.get('email'), password: formData.get('password'), role: formData.get('role'), status: formData.get('status') || 'active' })
        });
        const result = await response.json();
        if (!response.ok) { const data = unwrapData(result); throw new Error(data?.message || result.message || 'Failed to create admin'); }
        showToast('Admin account created successfully', 'success');
        closeModal('createAdminModal');
        form.reset();
        loadData();
    } catch (error) { showToast(error.message, 'error'); }
}

document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('userRole') !== 'Superuser') { window.location.href = '../global/index.html'; return; }
    loadData();
    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('createAdminForm').addEventListener('submit', handleCreateAdmin);
});
