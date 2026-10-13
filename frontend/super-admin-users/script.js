/**
 * Super Admin — All Users Management
 * Full CRUD with the shared api-client.js
 */

var API_BASE = '/api';

function getAuthHeaders() {
    var token = localStorage.getItem('accessToken');
    var headers = { 'Content-Type': 'application/json' };
    var role = localStorage.getItem('userRole');
    var userId = localStorage.getItem('userId');
    if (role) headers['x-role'] = role;
    if (userId) headers['x-user-id'] = userId;
    if (token) headers['Authorization'] = 'Bearer ' + token;
    return headers;
}

function unwrapData(json) {
    if (json && typeof json === 'object' && 'data' in json) return json.data;
    return json;
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.textContent = message;
    toast.style.cssText = 'position:fixed;bottom:20px;right:20px;padding:12px 24px;border-radius:8px;font-size:14px;z-index:1000;animation:slideIn .3s ease;background:' +
        (type === 'error' ? '#DC2626' : type === 'success' ? '#059669' : '#3B82F6') + ';color:white';
    document.body.appendChild(toast);
    setTimeout(function() { toast.style.animation = 'slideOut .3s ease'; setTimeout(function() { toast.remove(); }, 300); }, 3000);
}

(function() {
    var s = document.createElement('style');
    s.textContent = '@keyframes slideIn{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:translateX(0)}}@keyframes slideOut{from{opacity:1;transform:translateX(0)}to{opacity:0;transform:translateX(20px)}}';
    document.head.appendChild(s);
})();

function formatRole(role) {
    var m = {
        'Superuser':'Super Admin','TechnicalAdmin':'Technical Admin',
        'SupervisorVerificationAdmin':'Verification Admin','OperationsAdmin':'Operations Admin',
        'MasterAdmin':'Master Admin','Admin':'Admin','Supervisor':'Supervisor',
        'Farmer':'Farmer','Worker':'Worker'
    };
    return m[role] || role;
}

function roleBadgeClass(role) {
    if (role === 'Farmer') return 'badge-farmer';
    if (role === 'Worker') return 'badge-worker';
    if (role === 'Supervisor') return 'badge-supervisor';
    if (['Admin','MasterAdmin','Superuser'].indexOf(role) !== -1) return 'badge-admin';
    if (['TechnicalAdmin','OperationsAdmin','SupervisorVerificationAdmin'].indexOf(role) !== -1) return 'badge-admin';
    return '';
}

function formatDate(d) {
    if (!d) return 'N/A';
    return new Date(d).toLocaleString('en-IN', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}

function escapeHtml(t) {
    if (!t) return '';
    var d = document.createElement('div');
    d.textContent = t;
    return d.innerHTML;
}

function openModal(id) {
    document.getElementById(id).classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    document.body.style.overflow = '';
}

function logout() {
    localStorage.clear();
    window.location.href = '../global/index.html';
}

// ── State ──────────────────────────────────────────────────────

var allUsers = [];
var isLoading = false;

// ── Load & Render ──────────────────────────────────────────────

async function loadData() {
    if (isLoading) return;
    isLoading = true;
    var ca = document.getElementById('contentArea');
    ca.innerHTML = '<div class="loading">Loading users...</div>';

    try {
        // Use admin search endpoint which supports limit/offset
        var response = await fetch(API_BASE + '/admin/users/search?limit=1000', {
            headers: getAuthHeaders()
        });
        var json = await response.json();
        var data = unwrapData(json);
        var users = data && data.users ? data.users : [];
        allUsers = Array.isArray(users) ? users : [];
        isLoading = false;

        var roleCounts = {};
        allUsers.forEach(function(u) { roleCounts[u.role] = (roleCounts[u.role] || 0) + 1; });

        ca.innerHTML =
            '<div class="top-bar">' +
                '<button class="btn btn-primary" onclick="openCreateModal()">' +
                    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
                    ' Create New User' +
                '</button>' +
                '<div class="search-filter-group">' +
                    '<input type="text" class="search-input" id="userSearch" placeholder="Search by name, email or phone..." oninput="filterUsers()">' +
                    '<select class="filter-select" id="userRoleFilter" onchange="filterUsers()">' +
                        '<option value="">All Roles</option>' +
                        '<option value="Farmer">Farmer</option><option value="Worker">Worker</option>' +
                        '<option value="Supervisor">Supervisor</option><option value="Admin">Admin</option>' +
                        '<option value="TechnicalAdmin">Technical Admin</option><option value="OperationsAdmin">Operations Admin</option>' +
                        '<option value="SupervisorVerificationAdmin">Verification Admin</option><option value="MasterAdmin">Master Admin</option>' +
                        '<option value="Superuser">Super Admin</option>' +
                    '</select>' +
                    '<select class="filter-select" id="userStatusFilter" onchange="filterUsers()">' +
                        '<option value="">All Status</option>' +
                        '<option value="active">Active</option><option value="pending">Pending</option>' +
                        '<option value="disabled">Disabled</option><option value="blocked">Blocked</option>' +
                    '</select>' +
                '</div>' +
            '</div>' +
            '<div class="stats-grid">' +
                '<div class="stat-card" style="border-left:4px solid #266210;"><div class="stat-value" style="color:#266210;">' + allUsers.length + '</div><div class="stat-label">Total Users</div></div>' +
                '<div class="stat-card" style="border-left:4px solid #059669;"><div class="stat-value" style="color:#059669;">' + (roleCounts['Farmer']||0) + '</div><div class="stat-label">Farmers</div></div>' +
                '<div class="stat-card" style="border-left:4px solid #7C3AED;"><div class="stat-value" style="color:#7C3AED;">' + (roleCounts['Supervisor']||0) + '</div><div class="stat-label">Supervisors</div></div>' +
                '<div class="stat-card" style="border-left:4px solid #DC2626;"><div class="stat-value" style="color:#DC2626;">' + allUsers.filter(function(u){return u.status!=='active';}).length + '</div><div class="stat-label">Inactive</div></div>' +
            '</div>' +
            '<div class="card">' +
                '<div class="card-header"><h2 class="card-title">All Users</h2><span class="count-badge">' + allUsers.length + ' users</span></div>' +
                '<div class="table-container" id="usersTableContainer">' +
                    renderTable(allUsers) +
                '</div>' +
            '</div>';
        
        setupSocketListener();
    } catch (e) {
        isLoading = false;
        ca.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Failed to load users</h3><p>' + escapeHtml(e.message||'Unknown error') + '</p><button class="btn btn-primary" onclick="loadData()" style="margin-top:12px;">Retry</button></div>';
    }
}

function renderTable(users) {
    if (!users || !users.length) {
        return '<div class="empty-state"><div class="empty-state-icon">👥</div><h3>No users found</h3><p>Try adjusting your search or filters.</p></div>';
    }
    var html = '<table><thead><tr><th>ID</th><th>Name</th><th>Email / Phone</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead><tbody>';
    users.forEach(function(u) {
        var sc = u.status === 'active' ? 'active' : u.status === 'pending' ? 'pending' : 'disabled';
        html += '<tr>' +
            '<td>' + u.id + '</td>' +
            '<td><strong>' + escapeHtml(u.name || '-') + '</strong></td>' +
            '<td>' + escapeHtml(u.email || u.phone || '-') + '</td>' +
            '<td><span class="badge ' + roleBadgeClass(u.role) + '">' + formatRole(u.role) + '</span></td>' +
            '<td><span class="badge ' + sc + '">' + (u.status || 'N/A') + '</span></td>' +
            '<td>' + (u.createdAt ? formatDate(u.createdAt) : 'N/A') + '</td>' +
            '<td class="actions-cell">' +
                '<button class="btn btn-sm btn-info" onclick="viewUser(' + u.id + ')" title="View">' +
                    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>' +
                '</button>' +
                '<button class="btn btn-sm btn-secondary" onclick="editUser(' + u.id + ')" title="Edit">' +
                    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' +
                '</button>' +
                '<button class="btn btn-sm btn-danger" onclick="deleteUser(' + u.id + ',\'' + escapeHtml(u.name || u.email || '').replace(/'/g,"\\'") + '\')" title="Delete">' +
                    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>' +
                '</button>' +
            '</td></tr>';
    });
    html += '</tbody></table>';
    return html;
}

// ── Filter ─────────────────────────────────────────────────────

function filterUsers() {
    var q = (document.getElementById('userSearch') || {}).value || '';
    q = q.toLowerCase();
    var rf = (document.getElementById('userRoleFilter') || {}).value || '';
    var sf = (document.getElementById('userStatusFilter') || {}).value || '';

    var filtered = allUsers.filter(function(u) {
        var matchQ = !q || (u.name || '').toLowerCase().indexOf(q) !== -1 || (u.email || '').toLowerCase().indexOf(q) !== -1 || String(u.phone || '').indexOf(q) !== -1;
        var matchR = !rf || u.role === rf;
        var matchS = !sf || u.status === sf;
        return matchQ && matchR && matchS;
    });

    var c = document.getElementById('usersTableContainer');
    if (c) c.innerHTML = renderTable(filtered);
}

// ── Create ─────────────────────────────────────────────────────

function openCreateModal() {
    var f = document.getElementById('createUserForm');
    if (f) f.reset();
    openModal('createUserModal');
}

async function handleCreateUser(e) {
    e.preventDefault();
    var f = e.target, fd = new FormData(f), btn = f.querySelector('button[type="submit"]');
    var firstName = (fd.get('firstName') || '').trim();
    var lastName = (fd.get('lastName') || '').trim();
    var email = (fd.get('email') || '').trim();
    var phone = (fd.get('phone') || '').trim();
    var password = fd.get('password');
    var role = fd.get('role');
    var status = fd.get('status') || 'active';

    if (!firstName || !email || !password || !role) { showToast('Please fill required fields', 'error'); return; }

    btn.disabled = true; btn.textContent = 'Creating...';
    try {
        await api.createUser({ firstName: firstName, lastName: lastName, name: (firstName + ' ' + lastName).trim(), email: email, phone: phone || undefined, password: password, role: role, status: status });
        showToast('User created successfully!', 'success');
        closeModal('createUserModal'); f.reset();
        await loadData();
    } catch (err) { showToast(err.message || 'Failed to create user', 'error'); }
    finally { btn.disabled = false; btn.textContent = 'Create User'; }
}

// ── View ───────────────────────────────────────────────────────

function viewUser(id) {
    var u = allUsers.find(function(a) { return a.id === id; });
    if (!u) { showToast('User not found', 'error'); return; }
    document.getElementById('viewUserContent').innerHTML =
        '<div class="detail-grid">' +
            '<div class="detail-item"><div class="detail-label">User ID</div><div class="detail-value">' + u.id + '</div></div>' +
            '<div class="detail-item"><div class="detail-label">Full Name</div><div class="detail-value">' + escapeHtml(u.name || 'N/A') + '</div></div>' +
            '<div class="detail-item"><div class="detail-label">Email</div><div class="detail-value">' + escapeHtml(u.email || 'N/A') + '</div></div>' +
            '<div class="detail-item"><div class="detail-label">Phone</div><div class="detail-value">' + escapeHtml(u.phone || 'N/A') + '</div></div>' +
            '<div class="detail-item"><div class="detail-label">Role</div><div class="detail-value"><span class="badge ' + roleBadgeClass(u.role) + '">' + formatRole(u.role) + '</span></div></div>' +
            '<div class="detail-item"><div class="detail-label">Status</div><div class="detail-value"><span class="badge ' + (u.status === 'active' ? 'active' : 'disabled') + '">' + (u.status || 'N/A') + '</span></div></div>' +
            '<div class="detail-item"><div class="detail-label">Created</div><div class="detail-value">' + formatDate(u.createdAt) + '</div></div>' +
            '<div class="detail-item"><div class="detail-label">Last Updated</div><div class="detail-value">' + formatDate(u.updatedAt) + '</div></div>' +
        '</div>';
    openModal('viewUserModal');
}

// ── Edit ───────────────────────────────────────────────────────

function editUser(id) {
    var u = allUsers.find(function(a) { return a.id === id; });
    if (!u) { showToast('User not found', 'error'); return; }
    document.getElementById('editUserId').value = u.id;
    document.getElementById('editUserName').value = u.name || '';
    document.getElementById('editUserEmail').value = u.email || '';
    document.getElementById('editUserPhone').value = u.phone || '';
    document.getElementById('editUserRole').value = u.role || '';
    document.getElementById('editUserStatus').value = u.status || 'active';
    document.getElementById('editUserPassword').value = '';
    openModal('editUserModal');
}

async function handleEditUser(e) {
    e.preventDefault();
    var f = e.target, fd = new FormData(f), btn = f.querySelector('button[type="submit"]');
    var id = fd.get('id');
    var name = (fd.get('name') || '').trim();
    var email = (fd.get('email') || '').trim();
    var phone = (fd.get('phone') || '').trim();
    var role = fd.get('role');
    var status = fd.get('status');
    var password = fd.get('password');

    if (!name || !email || !role) { showToast('Please fill required fields', 'error'); return; }

    var body = { name: name, email: email, role: role, status: status };
    if (phone) body.phone = phone;
    if (password) body.password = password;

    btn.disabled = true; btn.textContent = 'Saving...';
    try {
        await api.updateUser(id, body);
        showToast('User updated successfully!', 'success');
        closeModal('editUserModal');
        await loadData();
    } catch (err) { showToast(err.message || 'Failed to update user', 'error'); }
    finally { btn.disabled = false; btn.textContent = 'Save Changes'; }
}

// ── Delete ─────────────────────────────────────────────────────

async function deleteUser(id, name) {
    if (!confirm('Are you sure you want to permanently delete the user "' + name + '"?\n\nThis action cannot be undone.')) return;
    try {
        await api.deleteUser(id);
        showToast('User deleted successfully', 'success');
        await loadData();
    } catch (err) { showToast(err.message || 'Failed to delete user', 'error'); }
}

// ── Socket Listener ─────────────────────────────────────────────

function setupSocketListener() {
    if (typeof api === 'undefined' || typeof io === 'undefined') {
        setTimeout(setupSocketListener, 100);
        return;
    }
    
    api.ensureSocketConnected().then(function(connected) {
        if (connected) {
            api.registerSocket(localStorage.getItem('userRole'), localStorage.getItem('userId'));
        }
    });
    
    api.on('users:change', function(data) {
        if (!data || !data.action) return;
        
        var action = data.action;
        var user = data.data;
        
        if (action === 'created' && user) {
            var exists = allUsers.some(function(u) { return u.id === user.id; });
            if (!exists) {
                allUsers.unshift(user);
                showToast('New user created: ' + (user.name || user.email), 'success');
            }
        } else if (action === 'updated' && user) {
            var idx = allUsers.findIndex(function(u) { return u.id === user.id; });
            if (idx !== -1) {
                allUsers[idx] = user;
                showToast('User updated: ' + (user.name || user.email), 'info');
            }
        } else if (action === 'deleted' && user && user.id) {
            var delIdx = allUsers.findIndex(function(u) { return u.id === user.id; });
            if (delIdx !== -1) {
                allUsers.splice(delIdx, 1);
                showToast('User deleted', 'info');
            }
        }
        
        refreshTable();
    });
}

// ── Refresh Table ──────────────────────────────────────────────

function refreshTable() {
    var roleCounts = {};
    allUsers.forEach(function(u) { roleCounts[u.role] = (roleCounts[u.role] || 0) + 1; });
    
    var statsGrid = document.querySelector('.stats-grid');
    if (statsGrid) {
        statsGrid.innerHTML =
            '<div class="stat-card" style="border-left:4px solid #266210;"><div class="stat-value" style="color:#266210;">' + allUsers.length + '</div><div class="stat-label">Total Users</div></div>' +
            '<div class="stat-card" style="border-left:4px solid #059669;"><div class="stat-value" style="color:#059669;">' + (roleCounts['Farmer']||0) + '</div><div class="stat-label">Farmers</div></div>' +
            '<div class="stat-card" style="border-left:4px solid #7C3AED;"><div class="stat-value" style="color:#7C3AED;">' + (roleCounts['Supervisor']||0) + '</div><div class="stat-label">Supervisors</div></div>' +
            '<div class="stat-card" style="border-left:4px solid #DC2626;"><div class="stat-value" style="color:#DC2626;">' + allUsers.filter(function(u){return u.status!=='active';}).length + '</div><div class="stat-label">Inactive</div></div>';
    }
    
    var countBadge = document.querySelector('.count-badge');
    if (countBadge) {
        countBadge.textContent = allUsers.length + ' users';
    }
    
    filterUsers();
}

// ── Init ───────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', function() {
    var role = localStorage.getItem('userRole');
    if (role !== 'Superuser' && role !== 'Admin' && role !== 'MasterAdmin') {
        showToast('Access denied.', 'error');
        setTimeout(function() { window.location.href = '../global/index.html'; }, 1500);
        return;
    }

    loadData();

    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('createUserForm').addEventListener('submit', handleCreateUser);
    document.getElementById('editUserForm').addEventListener('submit', handleEditUser);

    // Close modals on overlay click
    document.querySelectorAll('.modal').forEach(function(m) {
        m.addEventListener('click', function(e) {
            if (e.target === m) { m.classList.remove('active'); document.body.style.overflow = ''; }
        });
    });

    // Close modals on Escape
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal.active').forEach(function(m) {
                m.classList.remove('active'); document.body.style.overflow = '';
            });
        }
    });
});
