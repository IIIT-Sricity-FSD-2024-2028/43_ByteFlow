const API_BASE = '/api';

function getAuthHeaders() {
    const token = localStorage.getItem('accessToken');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
}

// The backend wraps all responses in { success, data, message }.
// Unwrap to the actual payload returned by the controller/service.
function unwrapData(json) {
    if (json && typeof json === 'object' && 'data' in json) return json.data;
    return json;
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        padding: 12px 24px;
        border-radius: 8px;
        font-size: 14px;
        z-index: 1000;
        animation: slideIn 0.3s ease;
        background: ${type === 'error' ? '#DC2626' : type === 'success' ? '#059669' : '#3B82F6'};
        color: white;
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { opacity: 0; transform: translateX(20px); }
        to { opacity: 1; transform: translateX(0); }
    }
    @keyframes slideOut {
        from { opacity: 1; transform: translateX(0); }
        to { opacity: 0; transform: translateX(20px); }
    }
`;
document.head.appendChild(style);

function init() {
    const userRole = localStorage.getItem('userRole');
    if (userRole !== 'Superuser') {
        showToast('Access denied. Super Admin only.', 'error');
        setTimeout(() => window.location.href = '../global/index.html', 2000);
        return;
    }

    const userName = localStorage.getItem('userName');
    document.getElementById('userName').textContent = userName || 'Super Admin';

    setupNavigation();
    loadSection('overview');

    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('createAdminForm').addEventListener('submit', handleCreateAdmin);
}

function setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const section = item.dataset.section;
            document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            loadSection(section);
        });
    });
}

function loadSection(section) {
    const contentArea = document.getElementById('contentArea');
    const sectionTitle = document.getElementById('sectionTitle');

    switch(section) {
        case 'overview':
            sectionTitle.textContent = 'Dashboard Overview';
            loadOverview();
            break;
        case 'admins':
            sectionTitle.textContent = 'Admin Accounts';
            loadAdminAccounts();
            break;
        case 'users':
            sectionTitle.textContent = 'All Users';
            loadAllUsers();
            break;
        case 'permissions':
            sectionTitle.textContent = 'Roles & Permissions';
            loadPermissions();
            break;
        case 'audit':
            sectionTitle.textContent = 'Audit Logs';
            loadAuditLogs();
            break;
        case 'escalations':
            sectionTitle.textContent = 'Escalations';
            loadEscalations();
            break;
        case 'reports':
            sectionTitle.textContent = 'System Reports';
            loadReports();
            break;
    }
}

async function loadOverview() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="loading">Loading overview...</div>';

    try {
        const res = await fetch(`${API_BASE}/admin/overview`, { headers: getAuthHeaders() });
        let stats = { totalUsers: 0, usersByRole: {}, openIssues: 0, pendingVerifications: 0, totalFarms: 0, activeFarms: 0, openEscalations: 0, systemHealth: {} };

        if (res.ok) {
            const json = await res.json();
            const data = unwrapData(json);
            stats = { ...stats, ...data };
        }

        const byRole = stats.usersByRole || {};
        const adminRoleKeys = ['Superuser', 'TechnicalAdmin', 'SupervisorVerificationAdmin', 'OperationsAdmin', 'MasterAdmin', 'Admin', 'Admin1', 'Admin2', 'Admin3'];
        stats.farmers = byRole['Farmer'] || 0;
        stats.supervisors = byRole['Supervisor'] || 0;
        stats.workers = byRole['Worker'] || 0;
        stats.activeAdmins = adminRoleKeys.reduce((sum, key) => sum + (byRole[key] || 0), 0);

        const criticalAlerts = [];
        if (stats.openIssues > 5) criticalAlerts.push({ type: 'danger', message: `${stats.openIssues} open issues need attention` });
        if (stats.pendingVerifications > 10) criticalAlerts.push({ type: 'warning', message: `${stats.pendingVerifications} pending verifications` });

        contentArea.innerHTML = `
            ${criticalAlerts.length > 0 ? `
                <div style="margin-bottom: 24px;">
                    ${criticalAlerts.map(a => `<div class="alert ${a.type}">${a.message}</div>`).join('')}
                </div>
            ` : ''}
            <div class="stats-grid">
                <div class="stat-card" onclick="loadSection('users')">
                    <div class="stat-value">${stats.totalUsers || 0}</div>
                    <div class="stat-label">Total Users</div>
                </div>
                <div class="stat-card" onclick="loadSection('users')">
                    <div class="stat-value">${stats.farmers || 0}</div>
                    <div class="stat-label">Farmers</div>
                </div>
                <div class="stat-card" onclick="loadSection('users')">
                    <div class="stat-value">${stats.supervisors || 0}</div>
                    <div class="stat-label">Supervisors</div>
                </div>
                <div class="stat-card" onclick="loadSection('users')">
                    <div class="stat-value">${stats.workers || 0}</div>
                    <div class="stat-label">Workers</div>
                </div>
                <div class="stat-card warning">
                    <div class="stat-value">${stats.openIssues || 0}</div>
                    <div class="stat-label">Open Issues</div>
                </div>
                <div class="stat-card warning">
                    <div class="stat-value">${stats.pendingVerifications || 0}</div>
                    <div class="stat-label">Pending Verifications</div>
                </div>
                <div class="stat-card success">
                    <div class="stat-value">${stats.totalFarms || 0}</div>
                    <div class="stat-label">Total Farms</div>
                </div>
                <div class="stat-card" onclick="loadSection('admins')">
                    <div class="stat-value">${stats.activeAdmins || 0}</div>
                    <div class="stat-label">Active Admins</div>
                </div>
            </div>
            
            <div class="card">
                <div class="card-header">
                    <h2>Quick Actions</h2>
                </div>
                <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                    <button class="btn btn-primary" onclick="openModal('createAdminModal')">+ Create Admin</button>
                    <button class="btn btn-secondary" onclick="loadSection('audit')">View Audit Logs</button>
                    <button class="btn btn-secondary" onclick="loadSection('escalations')">Review Escalations</button>
                    <button class="btn btn-secondary" onclick="loadSection('reports')">Generate Report</button>
                </div>
            </div>
        `;
    } catch (error) {
        contentArea.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load overview data</p></div>`;
    }
}

async function loadAdminAccounts() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="loading">Loading admin accounts...</div>';

    try {
        const response = await fetch(`${API_BASE}/admin/accounts`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error(`Request failed with status ${response.status}`);

        const json = await response.json();
        const admins = unwrapData(json) || [];

        if (!Array.isArray(admins) || admins.length === 0) {
            contentArea.innerHTML = `
                <div style="margin-bottom: 16px;">
                    <button class="btn btn-primary" onclick="openModal('createAdminModal')">+ Create New Admin</button>
                </div>
                <div class="card">
                    <div class="empty-state">
                        <div class="empty-state-icon">👥</div>
                        <p>No admin accounts found</p>
                        <p style="font-size: 14px; color: #6B7280; margin-top: 8px;">Click "Create New Admin" to add an admin account</p>
                    </div>
                </div>
            `;
            return;
        }

        const adminRoleKeys = ['Superuser', 'TechnicalAdmin', 'SupervisorVerificationAdmin', 'OperationsAdmin', 'MasterAdmin', 'Admin', 'Admin1', 'Admin2', 'Admin3'];
        const activeCount = admins.filter(a => adminRoleKeys.includes(a.role) && a.status === 'active').length;
        const disabledCount = admins.filter(a => adminRoleKeys.includes(a.role) && a.status === 'disabled').length;

        contentArea.innerHTML = `
            <div style="margin-bottom: 16px;">
                <button class="btn btn-primary" onclick="openModal('createAdminModal')">+ Create New Admin</button>
            </div>
            <div class="stats-grid" style="margin-bottom: 24px;">
                <div class="stat-card">
                    <div class="stat-value">${admins.length}</div>
                    <div class="stat-label">Total Admins</div>
                </div>
                <div class="stat-card success">
                    <div class="stat-value">${activeCount}</div>
                    <div class="stat-label">Active</div>
                </div>
                <div class="stat-card warning">
                    <div class="stat-value">${disabledCount}</div>
                    <div class="stat-label">Inactive</div>
                </div>
            </div>
            <div class="card">
                <div class="card-header">
                    <h2>Admin Accounts</h2>
                </div>
                <div class="table-container">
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
                                <tr>
                                    <td><strong>${escapeHtml(admin.name || 'N/A')}</strong></td>
                                    <td>${escapeHtml(admin.email || 'N/A')}</td>
                                    <td><span class="badge">${formatRole(admin.role)}</span></td>
                                    <td>${getDepartment(admin.role)}</td>
                                    <td><span class="badge ${admin.status === 'active' ? 'active' : 'disabled'}">${admin.status === 'active' ? 'Active' : 'Inactive'}</span></td>
                                    <td>${admin.createdAt ? formatDate(admin.createdAt) : 'N/A'}</td>
                                    <td>
                                        <button class="btn btn-secondary" onclick="viewAdmin(${admin.id})" title="View Details">View</button>
                                        ${admin.role !== 'Superuser' ? `
                                            <button class="btn btn-secondary" onclick="editAdmin(${admin.id})" title="Edit">Edit</button>
                                            <button class="btn ${admin.status === 'active' ? 'btn-danger' : 'btn-primary'}" onclick="toggleAdminStatus(${admin.id}, '${admin.status}')">
                                                ${admin.status === 'active' ? 'Deactivate' : 'Activate'}
                                            </button>
                                        ` : '<span style="color: #9CA3AF; font-size: 12px;">Protected</span>'}
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    } catch (error) {
        contentArea.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load admin accounts</p></div>`;
    }
}

async function loadAllUsers() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="loading">Loading users...</div>';

    try {
        const response = await fetch(`${API_BASE}/users`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to load');

        const json = await response.json();
        const users = unwrapData(json) || [];

        if (!Array.isArray(users) || users.length === 0) {
            contentArea.innerHTML = `<div class="empty-state"><div class="empty-state-icon">👥</div><p>No users found</p></div>`;
            return;
        }

        const roleCounts = {};
        users.forEach(u => { roleCounts[u.role] = (roleCounts[u.role] || 0) + 1; });
        window.allUsers = users;

        contentArea.innerHTML = `
            <div class="card" style="margin-bottom: 20px;">
                <h2 style="margin-bottom: 16px;">Users by Role</h2>
                <div style="display: flex; gap: 16px; flex-wrap: wrap;">
                    ${Object.entries(roleCounts).map(([role, count]) => `
                        <div style="padding: 12px 20px; background: #F9FAFB; border-radius: 8px;">
                            <div style="font-size: 24px; font-weight: 700; color: #111827;">${count}</div>
                            <div style="font-size: 12px; color: #6B7280;">${formatRole(role)}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <div class="card">
                <div class="card-header">
                    <h2>All Users</h2>
                    <input type="text" class="search-input" placeholder="Search users..." id="userSearch" oninput="filterUsers()">
                </div>
                <div class="filters">
                    <select class="filter-select" id="userRoleFilter" onchange="filterUsers()">
                        <option value="">All Roles</option>
                        <option value="Farmer">Farmer</option>
                        <option value="Worker">Worker</option>
                        <option value="Supervisor">Supervisor</option>
                        <option value="TechnicalAdmin">Technical Admin</option>
                        <option value="OperationsAdmin">Operations Admin</option>
                        <option value="SupervisorVerificationAdmin">Verification Admin</option>
                    </select>
                    <select class="filter-select" id="userStatusFilter" onchange="filterUsers()">
                        <option value="">All Status</option>
                        <option value="active">Active</option>
                        <option value="pending">Pending</option>
                        <option value="blocked">Blocked</option>
                    </select>
                </div>
                <div class="table-container" id="usersTableContainer">
                    <table>
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Name</th>
                                <th>Email/Phone</th>
                                <th>Role</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody id="usersTableBody">
                            ${renderUserRows(users.slice(0, 50))}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    } catch (error) {
        contentArea.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load users</p></div>`;
    }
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
        const matchSearch = !search ||
            (u.name && u.name.toLowerCase().includes(search)) ||
            (u.email && u.email.toLowerCase().includes(search)) ||
            (u.phone && String(u.phone).includes(search));
        const matchRole = !roleFilter || u.role === roleFilter;
        const matchStatus = !statusFilter || u.status === statusFilter;
        return matchSearch && matchRole && matchStatus;
    });

    document.getElementById('usersTableBody').innerHTML = renderUserRows(filtered);
}

async function loadPermissions() {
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

        let html = `
            <div class="card">
                <div class="card-header">
                    <h2>Permission Matrix</h2>
                </div>
                <div style="overflow-x: auto;">
                    <table class="permission-matrix">
                        <thead>
                            <tr>
                                <th>Module</th>
                                ${roles.map(r => `<th>${r.label}</th>`).join('')}
                            </tr>
                        </thead>
                        <tbody>
                            ${modules.map(module => `
                                <tr>
                                    <td>${module.replace(/_/g, ' ')}</td>
                                    ${roles.map(role => {
                                        const roleData = matrix[role.key] || {};
                                        const modData = roleData[module] || {};
                                        const hasView = modData.VIEW || modData.view;
                                        const hasEdit = modData.EDIT || modData.edit;
                                        const hasFull = hasView && hasEdit;
                                        return `<td>
                                            ${hasFull ? '<span class="permission-yes">✓ Full</span>' : 
                                              hasView ? '<span class="permission-view">◎ View</span>' : 
                                              '<span class="permission-no">✗</span>'}
                                        </td>`;
                                    }).join('')}
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
            
            <div class="card">
                <div class="card-header">
                    <h2>Role Descriptions</h2>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px;">
                    <div style="padding: 16px; background: #F9FAFB; border-radius: 8px;">
                        <h3 style="margin-bottom: 8px;">Operations Admin</h3>
                        <p style="font-size: 13px; color: #6B7280;">Manages day-to-day operations including farms, tasks, requests, inspections, and issues.</p>
                    </div>
                    <div style="padding: 16px; background: #F9FAFB; border-radius: 8px;">
                        <h3 style="margin-bottom: 8px;">Technical Admin</h3>
                        <p style="font-size: 13px; color: #6B7280;">Manages system health, monitoring, errors, security events, and technical configuration.</p>
                    </div>
                    <div style="padding: 16px; background: #F9FAFB; border-radius: 8px;">
                        <h3 style="margin-bottom: 8px;">Verification Admin</h3>
                        <p style="font-size: 13px; color: #6B7280;">Handles identity verification, document review, certifications, and approval workflows.</p>
                    </div>
                    <div style="padding: 16px; background: #FEF3C7; border-radius: 8px;">
                        <h3 style="margin-bottom: 8px;">Super Admin</h3>
                        <p style="font-size: 13px; color: #92400E;">Full platform access including admin management, audit logs, and system configuration.</p>
                    </div>
                </div>
            </div>
        `;

        contentArea.innerHTML = html;
    } catch (error) {
        contentArea.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load permissions</p></div>`;
    }
}

async function loadAuditLogs() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="loading">Loading audit logs...</div>';

    try {
        const response = await fetch(`${API_BASE}/admin/audit-logs?limit=100`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to load');

        const json = await response.json();
        const { logs } = unwrapData(json) || {};

        if (!logs || logs.length === 0) {
            contentArea.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📋</div>
                    <p>No audit logs found</p>
                </div>
            `;
            return;
        }

        contentArea.innerHTML = `
            <div class="card">
                <div class="table-container">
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
                            ${logs.map(log => `
                                <tr>
                                    <td>${formatDate(log.timestamp)}</td>
                                    <td><strong>${log.action || 'N/A'}</strong></td>
                                    <td>${escapeHtml(log.actorEmail || 'System')}</td>
                                    <td>${escapeHtml(log.actorRole || 'N/A')}</td>
                                    <td>${log.targetType || '-'}${log.targetId ? ` #${log.targetId}` : ''}</td>
                                    <td><span class="badge ${log.result === 'SUCCESS' ? 'active' : log.result === 'DENIED' ? 'rejected' : 'pending'}">${log.result || 'N/A'}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    } catch (error) {
        contentArea.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load audit logs</p></div>`;
    }
}

async function loadEscalations() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="loading">Loading escalations...</div>';

    try {
        const response = await fetch(`${API_BASE}/admin/escalations`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to load');

        const json = await response.json();
        const esData = unwrapData(json) || {};
        const escalations = esData.escalations || [];

        if (!Array.isArray(escalations) || escalations.length === 0) {
            contentArea.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">✅</div>
                    <p>No escalations</p>
                    <p style="font-size: 14px; margin-top: 8px;">All issues have been resolved at their original level</p>
                </div>
            `;
            return;
        }

        contentArea.innerHTML = `
            <div class="card">
                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Type</th>
                                <th>Description</th>
                                <th>Priority</th>
                                <th>Status</th>
                                <th>Escalated By</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${escalations.map(e => `
                                <tr>
                                    <td>#${e.id}</td>
                                    <td>${escapeHtml(e.type || 'N/A')}</td>
                                    <td>${escapeHtml(e.description || 'N/A')}</td>
                                    <td><span class="badge ${(e.priority || 'medium').toLowerCase()}">${e.priority || 'N/A'}</span></td>
                                    <td><span class="badge ${e.status === 'resolved' ? 'active' : 'pending'}">${e.status || 'N/A'}</span></td>
                                    <td>${escapeHtml(e.escalatedBy || 'System')}</td>
                                    <td>
                                        <button class="btn btn-primary" onclick="resolveEscalation(${e.id})">Resolve</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    } catch (error) {
        contentArea.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load escalations</p></div>`;
    }
}

async function loadReports() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="loading">Loading reports...</div>';

    try {
        const [overviewRes, usersRes] = await Promise.all([
            fetch(`${API_BASE}/admin/overview`, { headers: getAuthHeaders() }),
            fetch(`${API_BASE}/users`, { headers: getAuthHeaders() })
        ]);

        const overview = overviewRes.ok ? unwrapData(await overviewRes.json()) : {};
        const users = usersRes.ok ? (unwrapData(await usersRes.json()) || []) : [];

        const roleCounts = {};
        users.forEach(u => { roleCounts[u.role] = (roleCounts[u.role] || 0) + 1; });

        const activeUsers = users.filter(u => u.status === 'active' || u.status === 'VERIFIED').length;
        const pendingUsers = users.filter(u => u.status === 'pending' || u.status === 'PENDING_VERIFICATION').length;
        const systemHealth = overview.systemHealth || {};

        contentArea.innerHTML = `
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-value">${overview.totalUsers || users.length || 0}</div>
                    <div class="stat-label">Total Users</div>
                </div>
                <div class="stat-card success">
                    <div class="stat-value">${activeUsers}</div>
                    <div class="stat-label">Active Users</div>
                </div>
                <div class="stat-card warning">
                    <div class="stat-value">${pendingUsers}</div>
                    <div class="stat-label">Pending Users</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${overview.totalFarms || 0}</div>
                    <div class="stat-label">Total Farms</div>
                </div>
            </div>
            
            <div class="card">
                <div class="card-header">
                    <h2>User Distribution</h2>
                </div>
                <div style="margin-top: 16px;">
                    ${Object.entries(roleCounts).map(([role, count]) => {
                        const percentage = users.length > 0 ? ((count / users.length) * 100).toFixed(1) : 0;
                        return `
                            <div style="margin-bottom: 12px;">
                                <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                                    <span>${formatRole(role)}</span>
                                    <span>${count} (${percentage}%)</span>
                                </div>
                                <div style="background: #E5E7EB; border-radius: 4px; height: 8px; width: 100%;">
                                    <div style="background: #D97706; height: 100%; border-radius: 4px; width: ${percentage}%;"></div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
            
            <div class="card">
                <div class="card-header">
                    <h2>System Status</h2>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
                    <div style="padding: 16px; background: #D1FAE5; border-radius: 8px;">
                        <div style="font-size: 24px; font-weight: 700; color: #059669;">${overview.openIssues || 0}</div>
                        <div style="font-size: 13px; color: #065F46;">Open Issues</div>
                    </div>
                    <div style="padding: 16px; background: #DBEAFE; border-radius: 8px;">
                        <div style="font-size: 24px; font-weight: 700; color: #1D4ED8;">${overview.pendingVerifications || 0}</div>
                        <div style="font-size: 13px; color: #1E40AF;">Pending Verifications</div>
                    </div>
                    <div style="padding: 16px; background: #FEF3C7; border-radius: 8px;">
                        <div style="font-size: 24px; font-weight: 700; color: #D97706;">${systemHealth.totalTasks || overview.systemHealth?.totalTasks || 0}</div>
                        <div style="font-size: 13px; color: #92400E;">Total Tasks</div>
                    </div>
                </div>
            </div>
        `;
    } catch (error) {
        contentArea.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><p>Failed to load reports</p></div>`;
    }
}

async function resolveEscalation(id) {
    const confirmed = await dialog.confirm('Mark this escalation as resolved?', {
        title: 'Resolve Escalation',
        confirmText: 'Yes, Resolve',
        cancelText: 'Cancel'
    });
    if (!confirmed) return;
    
    try {
        const response = await fetch(`${API_BASE}/admin/escalations/${id}/resolve`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
            body: JSON.stringify({ resolution: 'Resolved by Super Admin' })
        });
        
        if (response.ok) {
            showToast('Escalation resolved', 'success');
            loadSection('escalations');
        } else {
            throw new Error('Failed to resolve');
        }
    } catch (error) {
        showToast('Failed to resolve escalation', 'error');
    }
}

async function handleCreateAdmin(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);

    try {
        const response = await fetch(`${API_BASE}/admin/create`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeaders()
            },
            body: JSON.stringify({
                name: formData.get('name'),
                email: formData.get('email'),
                password: formData.get('password'),
                role: formData.get('role'),
                status: formData.get('status') || 'active'
            })
        });

        const result = await response.json();

        if (!response.ok) {
            const data = unwrapData(result);
            throw new Error(data?.message || result.message || 'Failed to create admin');
        }

        showToast('Admin account created successfully', 'success');
        closeModal('createAdminModal');
        form.reset();
        loadAdminAccounts();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function viewAdmin(id) {
    try {
        const response = await fetch(`${API_BASE}/admin/accounts`, { headers: getAuthHeaders() });
        const json = await response.json();
        const admins = unwrapData(json) || [];
        const admin = admins.find(a => a.id === id);

        if (!admin) {
            showToast('Admin not found', 'error');
            return;
        }

        document.getElementById('viewAdminContent').innerHTML = `
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Full Name</div>
                    <div class="detail-value">${escapeHtml(admin.name || 'N/A')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Email</div>
                    <div class="detail-value">${escapeHtml(admin.email || 'N/A')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Role</div>
                    <div class="detail-value">${formatRole(admin.role)}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Department</div>
                    <div class="detail-value">${getDepartment(admin.role)}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Status</div>
                    <div class="detail-value">${admin.status === 'active' ? 'Active' : 'Inactive'}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Created</div>
                    <div class="detail-value">${admin.createdAt ? formatDate(admin.createdAt) : 'N/A'}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Last Login</div>
                    <div class="detail-value">${admin.lastLoginAt ? formatDate(admin.lastLoginAt) : 'Never'}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Admin ID</div>
                    <div class="detail-value">${admin.id}</div>
                </div>
            </div>
        `;
        openModal('viewAdminModal');
    } catch (error) {
        showToast('Failed to load admin details', 'error');
    }
}

async function editAdmin(id) {
    try {
        const response = await fetch(`${API_BASE}/admin/accounts`, { headers: getAuthHeaders() });
        const json = await response.json();
        const admins = unwrapData(json) || [];
        const admin = admins.find(a => a.id === id);

        if (!admin) {
            showToast('Admin not found', 'error');
            return;
        }

        document.getElementById('editAdminId').value = admin.id;
        document.getElementById('editAdminName').value = admin.name || '';
        document.getElementById('editAdminEmail').value = admin.email || '';
        document.getElementById('editAdminRole').value = admin.role || '';
        document.getElementById('editAdminStatus').value = admin.status || 'active';

        openModal('editAdminModal');
    } catch (error) {
        showToast('Failed to load admin details', 'error');
    }
}

async function toggleAdminStatus(adminId, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'disabled' : 'active';
    const actionWord = newStatus === 'disabled' ? 'disable' : 'enable';

    const confirmed = await dialog.confirm(`Are you sure you want to ${actionWord} this admin?`, {
        title: `${actionWord.charAt(0).toUpperCase() + actionWord.slice(1)} Admin`,
        confirmText: actionWord.charAt(0).toUpperCase() + actionWord.slice(1),
        cancelText: 'Cancel',
        destructive: newStatus === 'disabled'
    });
    if (!confirmed) return;

    try {
        const response = await fetch(`${API_BASE}/admin/accounts/${adminId}/status`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeaders()
            },
            body: JSON.stringify({ status: newStatus })
        });

        if (!response.ok) {
            const result = await response.json();
            throw new Error(result.message || 'Failed to update status');
        }

        showToast(`Admin ${actionWord}d successfully`, 'success');
        loadSection('admins');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function deleteAdmin(adminId) {
    const confirmed = await dialog.confirm('Are you sure you want to delete this admin account? This cannot be undone.', {
        title: 'Delete Admin',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        destructive: true
    });
    if (!confirmed) return;

    try {
        const response = await fetch(`${API_BASE}/admin/accounts/${adminId}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });

        if (!response.ok) {
            const result = await response.json();
            throw new Error(result.message || 'Failed to delete admin');
        }

        showToast('Admin deleted successfully', 'success');
        loadSection('admins');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function getDepartment(role) {
    const departments = {
        'TechnicalAdmin': 'Technical',
        'SupervisorVerificationAdmin': 'Verification',
        'OperationsAdmin': 'Operations',
        'MasterAdmin': 'Administration',
        'Admin': 'Administration',
        'Admin1': 'Administration',
        'Admin2': 'Administration',
        'Admin3': 'Administration',
        'Superuser': 'System'
    };
    return departments[role] || 'General';
}

function formatRole(role) {
    const roleMap = {
        'Superuser': 'Super Admin',
        'TechnicalAdmin': 'Technical Admin',
        'SupervisorVerificationAdmin': 'Verification Admin',
        'OperationsAdmin': 'Operations Admin',
        'MasterAdmin': 'Master Admin',
        'Admin': 'Admin',
        'Admin1': 'Admin 1',
        'Admin2': 'Admin 2',
        'Admin3': 'Admin 3',
        'Supervisor': 'Supervisor',
        'Farmer': 'Farmer',
        'Worker': 'Worker',
        'OPERATIONS_ADMIN': 'Operations Admin',
        'TECHNICAL_ADMIN': 'Technical Admin',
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

function logout() {
    localStorage.clear();
    window.location.href = '../global/index.html';
}

document.addEventListener('DOMContentLoaded', init);