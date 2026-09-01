/**
 * Super Admin — Admin Accounts Management
 * Full CRUD with the shared api-client.js
 */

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
        'Admin2': 'Admin 2', 'Admin3': 'Admin 3'
    };
    return roleMap[role] || role;
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getDepartment(role) {
    const d = { 'TechnicalAdmin': 'Technical', 'SupervisorVerificationAdmin': 'Verification', 'OperationsAdmin': 'Operations', 'MasterAdmin': 'Administration', 'Admin': 'Administration', 'Superuser': 'System' };
    return d[role] || 'General';
}

function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
    document.body.style.overflow = '';
}

// ── Load & Render ──────────────────────────────────────────────

let cachedAdmins = [];

async function loadData() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="loading">Loading admin accounts...</div>';

    try {
        const admins = await api.getAdminAccounts();
        const adminUsers = Array.isArray(admins) ? admins : [];
        cachedAdmins = adminUsers;

        const activeCount = adminUsers.filter(a => a.status === 'active').length;
        const inactiveCount = adminUsers.filter(a => a.status !== 'active').length;

        contentArea.innerHTML = `
            <div class="top-bar">
                <button class="btn btn-primary" onclick="openCreateModal()">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    Create New Admin
                </button>
                <div class="search-filter-group">
                    <input type="text" class="search-input" id="adminSearch" placeholder="Search by name or email..." oninput="filterAdmins()">
                    <select class="filter-select" id="roleFilter" onchange="filterAdmins()">
                        <option value="">All Roles</option>
                        <option value="Superuser">Super Admin</option>
                        <option value="MasterAdmin">Master Admin</option>
                        <option value="Admin">Admin</option>
                        <option value="TechnicalAdmin">Technical Admin</option>
                        <option value="SupervisorVerificationAdmin">Verification Admin</option>
                        <option value="OperationsAdmin">Operations Admin</option>
                    </select>
                    <select class="filter-select" id="statusFilter" onchange="filterAdmins()">
                        <option value="">All Status</option>
                        <option value="active">Active</option>
                        <option value="disabled">Inactive</option>
                    </select>
                </div>
            </div>

            <div class="stats-grid">
                <div class="stat-card" style="border-left: 4px solid #266210;">
                    <div class="stat-value" style="color:#266210;">${adminUsers.length}</div>
                    <div class="stat-label">Total Admins</div>
                </div>
                <div class="stat-card" style="border-left: 4px solid #059669;">
                    <div class="stat-value" style="color:#059669;">${activeCount}</div>
                    <div class="stat-label">Active</div>
                </div>
                <div class="stat-card" style="border-left: 4px solid #DC2626;">
                    <div class="stat-value" style="color:#DC2626;">${inactiveCount}</div>
                    <div class="stat-label">Inactive</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Admin Accounts</h2>
                    <span class="admin-count-badge">${adminUsers.length} accounts</span>
                </div>
                <div class="table-container" id="adminTableContainer">
                    ${renderAdminTable(adminUsers)}
                </div>
            </div>
        `;
    } catch (error) {
        console.error('Failed to load admin accounts:', error);
        contentArea.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">⚠️</div>
                <h3>Failed to load admin accounts</h3>
                <p>${escapeHtml(error.message || 'Unknown error')}</p>
                <button class="btn btn-primary" onclick="loadData()" style="margin-top:12px;">Retry</button>
            </div>
        `;
    }
}

function renderAdminTable(admins) {
    if (!admins || admins.length === 0) {
        return `
            <div class="empty-state">
                <div class="empty-state-icon">👤</div>
                <h3>No admin accounts found</h3>
                <p>Create the first admin account to get started.</p>
            </div>
        `;
    }

    return `
        <table>
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${admins.map(admin => `
                    <tr data-admin-id="${admin.id}">
                        <td><strong>${escapeHtml(admin.name || 'N/A')}</strong></td>
                        <td>${escapeHtml(admin.email || 'N/A')}</td>
                        <td><span class="badge role-badge">${formatRole(admin.role)}</span></td>
                        <td>${getDepartment(admin.role)}</td>
                        <td><span class="badge ${admin.status === 'active' ? 'active' : 'disabled'}">${admin.status === 'active' ? 'Active' : 'Inactive'}</span></td>
                        <td>${admin.createdAt ? formatDate(admin.createdAt) : 'N/A'}</td>
                        <td class="actions-cell">
                            <button class="btn btn-sm btn-info" onclick="viewAdmin(${admin.id})" title="View Details">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                            </button>
                            ${admin.role !== 'Superuser' ? `
                                <button class="btn btn-sm btn-secondary" onclick="editAdmin(${admin.id})" title="Edit">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                </button>
                                <button class="btn btn-sm ${admin.status === 'active' ? 'btn-warning' : 'btn-success'}" onclick="toggleAdminStatus(${admin.id}, '${admin.status}')" title="${admin.status === 'active' ? 'Deactivate' : 'Activate'}">
                                    ${admin.status === 'active'
                                        ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>'
                                        : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
                                    }
                                </button>
                                <button class="btn btn-sm btn-danger" onclick="deleteAdmin(${admin.id}, '${escapeHtml(admin.name || admin.email)}')" title="Delete">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                </button>
                            ` : '<span class="protected-label">Protected</span>'}
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

// ── Search & Filter ────────────────────────────────────────────

function filterAdmins() {
    const query = (document.getElementById('adminSearch')?.value || '').toLowerCase();
    const roleFilter = document.getElementById('roleFilter')?.value || '';
    const statusFilter = document.getElementById('statusFilter')?.value || '';

    let filtered = cachedAdmins;

    if (query) {
        filtered = filtered.filter(a =>
            (a.name || '').toLowerCase().includes(query) ||
            (a.email || '').toLowerCase().includes(query)
        );
    }
    if (roleFilter) {
        filtered = filtered.filter(a => a.role === roleFilter);
    }
    if (statusFilter) {
        filtered = filtered.filter(a => a.status === statusFilter);
    }

    const container = document.getElementById('adminTableContainer');
    if (container) {
        container.innerHTML = renderAdminTable(filtered);
    }
}

// ── View Admin ─────────────────────────────────────────────────

async function viewAdmin(id) {
    const admin = cachedAdmins.find(a => a.id === id);
    if (!admin) { showToast('Admin not found', 'error'); return; }

        document.getElementById('viewAdminContent').innerHTML = `
            <div class="detail-grid">
                <div class="detail-item"><div class="detail-label">Full Name</div><div class="detail-value">${escapeHtml(admin.name || 'N/A')}</div></div>
                <div class="detail-item"><div class="detail-label">Email</div><div class="detail-value">${escapeHtml(admin.email || 'N/A')}</div></div>
                <div class="detail-item"><div class="detail-label">Phone</div><div class="detail-value">${escapeHtml(admin.phone || 'N/A')}</div></div>
                <div class="detail-item"><div class="detail-label">Role</div><div class="detail-value"><span class="badge role-badge">${formatRole(admin.role)}</span></div></div>
                <div class="detail-item"><div class="detail-label">Department</div><div class="detail-value">${getDepartment(admin.role)}</div></div>
                <div class="detail-item"><div class="detail-label">Status</div><div class="detail-value"><span class="badge ${admin.status === 'active' ? 'active' : 'disabled'}">${admin.status === 'active' ? 'Active' : 'Inactive'}</span></div></div>
                <div class="detail-item"><div class="detail-label">Created</div><div class="detail-value">${admin.createdAt ? formatDate(admin.createdAt) : 'N/A'}</div></div>
                <div class="detail-item"><div class="detail-label">Last Updated</div><div class="detail-value">${admin.updatedAt ? formatDate(admin.updatedAt) : 'N/A'}</div></div>
                <div class="detail-item"><div class="detail-label">User ID</div><div class="detail-value">${admin.id}</div></div>
            </div>
        `;
        openModal('viewAdminModal');
}

// ── Create Admin ───────────────────────────────────────────────

function openCreateModal() {
    const form = document.getElementById('createAdminForm');
    if (form) form.reset();
    openModal('createAdminModal');
}

async function handleCreateAdmin(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const submitBtn = form.querySelector('button[type="submit"]');

    const name = formData.get('name')?.trim();
    const email = formData.get('email')?.trim();
    const password = formData.get('password');
    const role = formData.get('role');
    const status = formData.get('status') || 'active';

    if (!name || !email || !password || !role) {
        showToast('Please fill in all required fields', 'error');
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating...';

    try {
        await api.createAdminAccount({ name, email, password, role, status });
        showToast('Admin account created successfully!', 'success');
        closeModal('createAdminModal');
        form.reset();
        await loadData();
    } catch (error) {
        showToast(error.message || 'Failed to create admin account', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account';
    }
}

// ── Edit Admin ─────────────────────────────────────────────────

async function editAdmin(id) {
    const admin = cachedAdmins.find(a => a.id === id);
    if (!admin) { showToast('Admin not found', 'error'); return; }

    document.getElementById('editAdminId').value = admin.id;
    document.getElementById('editAdminName').value = admin.name || '';
    document.getElementById('editAdminEmail').value = admin.email || '';
    document.getElementById('editAdminRole').value = admin.role || '';
    document.getElementById('editAdminStatus').value = admin.status || 'active';
    openModal('editAdminModal');
}

async function handleEditAdmin(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const id = formData.get('id');
    const submitBtn = form.querySelector('button[type="submit"]');

    const name = formData.get('name')?.trim();
    const email = formData.get('email')?.trim();
    const role = formData.get('role');
    const status = formData.get('status');

    if (!name || !email || !role) {
        showToast('Please fill in all required fields', 'error');
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving...';

    try {
        await api.updateAdminAccount(id, { name, email, role, status });
        showToast('Admin account updated successfully!', 'success');
        closeModal('editAdminModal');
        await loadData();
    } catch (error) {
        showToast(error.message || 'Failed to update admin account', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Save Changes';
    }
}

// ── Toggle Status ──────────────────────────────────────────────

async function toggleAdminStatus(adminId, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'disabled' : 'active';
    const action = newStatus === 'disabled' ? 'deactivate' : 'activate';

    if (!confirm(`Are you sure you want to ${action} this admin account?`)) return;

    try {
        await api.updateAdminStatus(adminId, newStatus);
        showToast(`Admin account ${action}d successfully`, 'success');
        await loadData();
    } catch (error) {
        showToast(error.message || `Failed to ${action} admin`, 'error');
    }
}

// ── Delete Admin ───────────────────────────────────────────────

async function deleteAdmin(id, name) {
    if (!confirm(`Are you sure you want to permanently delete the admin account "${name}"?\n\nThis action cannot be undone.`)) return;

    try {
        await api.deleteAdminAccount(id);
        showToast('Admin account deleted successfully', 'success');
        await loadData();
    } catch (error) {
        showToast(error.message || 'Failed to delete admin account', 'error');
    }
}

// ── Logout ─────────────────────────────────────────────────────

function logout() {
    localStorage.clear();
    window.location.href = '../global/index.html';
}

// ── Init ───────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    const userRole = localStorage.getItem('userRole');
    if (userRole !== 'Superuser' && userRole !== 'Admin' && userRole !== 'MasterAdmin') {
        showToast('Access denied.', 'error');
        setTimeout(() => window.location.href = '../global/index.html', 1500);
        return;
    }

    loadData();

    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('createAdminForm').addEventListener('submit', handleCreateAdmin);
    document.getElementById('editAdminForm').addEventListener('submit', handleEditAdmin);

    // Close modals on overlay click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    });

    // Close modals on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal.active').forEach(m => {
                m.classList.remove('active');
                document.body.style.overflow = '';
            });
        }
    });
});
