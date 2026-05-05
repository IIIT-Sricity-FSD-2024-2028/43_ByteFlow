let users = [];
let currentPage = 1;
const perPage = 6;
let filteredUsers = [];
let activeFilters = { role: '', status: '' };
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const searchInput = document.getElementById('searchInput');
    const selectAllCheckbox = document.getElementById('selectAll');
    const filterBtn = document.querySelector('.btn-filter');
    const addUserBtn = document.getElementById('addUserBtn');
    const paginationBtns = document.querySelectorAll('.btn-pagination');
    const tableBody = document.getElementById('usersTableBody');
    const tableFooterInfo = document.querySelector('.table-footer-info');

    await loadUsers();

    searchInput.addEventListener('input', debounce(() => applyFilters(), 300));

    if (filterBtn) {
        filterBtn.addEventListener('click', () => showFilterModal());
    }

    if (addUserBtn) {
        addUserBtn.addEventListener('click', () => showAddUserModal());
    }

    paginationBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            if (this.disabled) return;
            if (this.textContent.trim() === 'Previous') {
                currentPage--;
            } else {
                currentPage++;
            }
            renderTable();
        });
    });

    if (selectAllCheckbox) {
        selectAllCheckbox.addEventListener('change', function() {
            document.querySelectorAll('#usersTableBody .checkbox').forEach(cb => {
                cb.checked = this.checked;
            });
        });
    }

    // WebSocket real-time updates
    api.on('users:change', ({ action, data }) => {
        console.log('User change received:', action, data);
        loadUsers();
    });
    api.registerSocket('Superuser');

    // Fallback polling every 30 seconds
    setInterval(() => {
        console.log('Auto-refreshing users...');
        loadUsers();
    }, 30000);
});

async function loadUsers() {
    if (isLoading) return;
    isLoading = true;
    showLoading(true);
    
    try {
        users = await api.getUsers() || [];
        users = users.map(user => ({
            ...user,
            initials: getInitials(user.name || user.firstName || ''),
            lastLogin: user.createdAt ? 'Just now' : 'Never'
        }));
        filteredUsers = [...users];
        renderTable();
    } catch (error) {
        console.error('Failed to load users:', error);
        showToast('Failed to load users. Please refresh.', 'error');
    } finally {
        isLoading = false;
        showLoading(false);
    }
}

async function refreshUsers() {
    await loadUsers();
}

function getInitials(name) {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function showLoading(show) {
    const tableBody = document.getElementById('usersTableBody');
    if (!tableBody) return;
    if (show) {
        tableBody.innerHTML = '<tr><td colspan="6" class="loading">Loading users...</td></tr>';
    }
}

function showToast(message, type = 'success') {
    const existingToast = document.querySelector('.toast');
    if (existingToast) existingToast.remove();

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${message}</span><button class="toast-close">&times;</button>`;
    document.body.appendChild(toast);

    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);

    toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
}

function getRoleBadgeClass(role) {
    const r = (role || '').toLowerCase();
    const map = { 'superuser': 'badge-superuser', 'supervisor': 'badge-supervisor', 'farmer': 'badge-farmer', 'worker': 'badge-farmer' };
    return map[r] || 'badge-farmer';
}

function getStatusBadgeClass(status) {
    const map = { 'active': 'badge-active', 'pending': 'badge-pending', 'blocked': 'badge-blocked' };
    return map[status] || 'badge-active';
}

function formatRole(role) {
    const r = (role || '').toLowerCase();
    const map = { 'superuser': 'Superuser', 'supervisor': 'Supervisor', 'farmer': 'Farmer', 'worker': 'Worker' };
    return map[r] || role || 'Worker';
}

function formatStatus(status) {
    const map = { 'active': 'Active', 'pending': 'Pending', 'blocked': 'Blocked' };
    return map[status] || status || 'Active';
}

function renderTable() {
    const tableBody = document.getElementById('usersTableBody');
    const tableFooterInfo = document.querySelector('.table-footer-info');
    if (!tableBody) return;

    const start = (currentPage - 1) * perPage;
    const end = start + perPage;
    const pageUsers = filteredUsers.slice(start, end);

    tableBody.innerHTML = '';

    if (pageUsers.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" class="no-data">No users found</td></tr>';
        if (tableFooterInfo) tableFooterInfo.textContent = 'Showing 0 to 0 of 0 entries';
        return;
    }

    pageUsers.forEach(user => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="col-checkbox"><input type="checkbox" class="checkbox" data-id="${user.id}"></td>
            <td class="col-user">
                <div class="user-cell">
                    <div class="user-avatar">${user.initials}</div>
                    <div class="user-info">
                        <span class="user-name">${user.name || user.firstName + ' ' + user.lastName}</span>
                        <span class="user-email">${user.email || 'N/A'}</span>
                    </div>
                </div>
            </td>
            <td class="col-role"><span class="badge ${getRoleBadgeClass(user.role)}">${formatRole(user.role)}</span></td>
            <td class="col-status"><span class="badge ${getStatusBadgeClass(user.status)}">${formatStatus(user.status)}</span></td>
            <td class="col-login">${user.lastLogin}</td>
            <td class="col-actions">
                <div class="action-buttons">
                    <button class="btn-action" title="View" data-id="${user.id}">
                        <svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                    </button>
                    <button class="btn-action" title="Edit" data-id="${user.id}">
                        <svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                    </button>
                    <button class="btn-action" title="Delete" data-id="${user.id}">
                        <svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                    </button>
                </div>
            </td>
        `;
        tableBody.appendChild(tr);
    });

    bindRowEvents();

    const totalEntries = filteredUsers.length;
    const showingStart = totalEntries === 0 ? 0 : start + 1;
    const showingEnd = Math.min(end, totalEntries);
    if (tableFooterInfo) tableFooterInfo.textContent = `Showing ${showingStart} to ${showingEnd} of ${totalEntries} entries`;

    updatePagination();
    updateSelectAllState();
}

function updatePagination() {
    const totalPages = Math.ceil(filteredUsers.length / perPage);
    const paginationBtns = document.querySelectorAll('.btn-pagination');
    const prevBtn = paginationBtns[0];
    const nextBtn = paginationBtns[1];

    if (prevBtn) prevBtn.disabled = currentPage === 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages || totalPages === 0;
}

function applyFilters() {
    const searchInput = document.getElementById('searchInput');
    const searchTerm = searchInput.value.toLowerCase();

    filteredUsers = users.filter(user => {
        const name = (user.name || user.firstName + ' ' + user.lastName || '').toLowerCase();
        const email = (user.email || '').toLowerCase();
        
        const matchesSearch = !searchTerm ||
            name.includes(searchTerm) ||
            email.includes(searchTerm);

        const matchesRole = !activeFilters.role || user.role === activeFilters.role;
        const matchesStatus = !activeFilters.status || user.status === activeFilters.status;

        return matchesSearch && matchesRole && matchesStatus;
    });

    currentPage = 1;
    renderTable();
}

function bindRowEvents() {
    document.querySelectorAll('#usersTableBody .btn-action[title="View"]').forEach(btn => {
        btn.addEventListener('click', () => showViewModal(parseInt(btn.dataset.id)));
    });

    document.querySelectorAll('#usersTableBody .btn-action[title="Edit"]').forEach(btn => {
        btn.addEventListener('click', () => showEditModal(parseInt(btn.dataset.id)));
    });

    document.querySelectorAll('#usersTableBody .btn-action[title="Delete"]').forEach(btn => {
        btn.addEventListener('click', () => showDeleteModal(parseInt(btn.dataset.id)));
    });

    document.querySelectorAll('#usersTableBody .checkbox').forEach(cb => {
        cb.addEventListener('change', updateSelectAllState);
    });
}

function updateSelectAllState() {
    const selectAllCheckbox = document.getElementById('selectAll');
    const allCheckboxes = document.querySelectorAll('#usersTableBody .checkbox');
    const checkedCount = document.querySelectorAll('#usersTableBody .checkbox:checked').length;

    if (selectAllCheckbox) {
        selectAllCheckbox.checked = allCheckboxes.length > 0 && checkedCount === allCheckboxes.length;
        selectAllCheckbox.indeterminate = checkedCount > 0 && checkedCount < allCheckboxes.length;
    }
}

function debounce(func, wait) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

function closeModal(modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
    setTimeout(() => modal.remove(), 300);
}

function showViewModal(userId) {
    const user = users.find(u => u.id === userId);
    if (!user) return;

    const existingModal = document.getElementById('viewUserModal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = 'viewUserModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>User Details</h2>
                <button class="modal-close" id="closeModal">&times;</button>
            </div>
            <div class="modal-body">
                <div class="user-detail-header">
                    <div class="user-detail-avatar">${user.initials}</div>
                    <div class="user-detail-info">
                        <h3>${user.name || user.firstName + ' ' + user.lastName}</h3>
                        <p>${user.email || 'N/A'}</p>
                    </div>
                </div>
                <div class="user-detail-grid">
                    <div class="detail-item">
                        <span class="detail-label">Role</span>
                        <span class="badge ${getRoleBadgeClass(user.role)}">${formatRole(user.role)}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Status</span>
                        <span class="badge ${getStatusBadgeClass(user.status)}">${formatStatus(user.status)}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Last Login</span>
                        <span class="detail-value">${user.lastLogin}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">User ID</span>
                        <span class="detail-value">USR-${String(user.id).padStart(3, '0')}</span>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    setTimeout(() => modal.classList.add('active'), 10);

    document.getElementById('closeModal').addEventListener('click', () => closeModal(modal));
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });
}

async function showEditModal(userId) {
    const user = users.find(u => u.id === userId);
    if (!user) return;

    const existingModal = document.getElementById('editUserModal');
    if (existingModal) existingModal.remove();

    const name = user.name || user.firstName + ' ' + user.lastName || '';

    const modal = document.createElement('div');
    modal.id = 'editUserModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Edit User</h2>
                <button class="modal-close" id="closeModal">&times;</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="editName">Full Name</label>
                    <input type="text" id="editName" class="form-input" value="${name}">
                </div>
                <div class="form-group">
                    <label for="editEmail">Email Address</label>
                    <input type="email" id="editEmail" class="form-input" value="${user.email || ''}">
                </div>
                <div class="form-group">
                    <label for="editRole">Role</label>
                    <select id="editRole" class="form-input">
                        <option value="Superuser" ${(user.role || '').toLowerCase() === 'superuser' ? 'selected' : ''}>Superuser</option>
                        <option value="Supervisor" ${(user.role || '').toLowerCase() === 'supervisor' ? 'selected' : ''}>Supervisor</option>
                        <option value="Farmer" ${(user.role || '').toLowerCase() === 'farmer' ? 'selected' : ''}>Farmer</option>
                        <option value="Worker" ${(user.role || '').toLowerCase() === 'worker' ? 'selected' : ''}>Worker</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="editStatus">Status</label>
                    <select id="editStatus" class="form-input">
                        <option value="active" ${user.status === 'active' ? 'selected' : ''}>Active</option>
                        <option value="pending" ${user.status === 'pending' ? 'selected' : ''}>Pending</option>
                        <option value="blocked" ${user.status === 'blocked' ? 'selected' : ''}>Blocked</option>
                    </select>
                </div>
                <div class="modal-actions">
                    <button class="btn-secondary" id="cancelEdit">Cancel</button>
                    <button class="btn-primary" id="saveUser">Save Changes</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    setTimeout(() => modal.classList.add('active'), 10);

    document.getElementById('closeModal').addEventListener('click', () => closeModal(modal));
    document.getElementById('cancelEdit').addEventListener('click', () => closeModal(modal));
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

    document.getElementById('saveUser').addEventListener('click', async function() {
        const saveBtn = this;
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving...';
        
        const name = document.getElementById('editName').value.trim();
        const email = document.getElementById('editEmail').value.trim();
        const role = document.getElementById('editRole').value;
        const status = document.getElementById('editStatus').value;

        if (!name || !email) {
            showToast('Please fill in all fields', 'error');
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Changes';
            return;
        }

        const nameParts = name.split(' ');
        const firstName = nameParts[0];
        const lastName = nameParts.slice(1).join(' ') || firstName;

        try {
            console.log('Updating user:', userId, { firstName, lastName, email, role, status });
            
            const updateData = {
                firstName,
                lastName,
                email,
                role
            };
            
            await api.updateUser(userId, updateData);
            
            showToast('User updated successfully!');
            closeModal(modal);
            await loadUsers();
        } catch (error) {
            console.error('Failed to update user:', error);
            showToast('Failed to update user: ' + (error.message || 'Please try again.'), 'error');
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Changes';
        }
    });
}

async function showDeleteModal(userId) {
    const user = users.find(u => u.id === userId);
    if (!user) return;

    const name = user.name || user.firstName + ' ' + user.lastName || '';

    const existingModal = document.getElementById('deleteUserModal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = 'deleteUserModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-content modal-sm">
            <div class="modal-header">
                <h2>Confirm Delete</h2>
                <button class="modal-close" id="closeModal">&times;</button>
            </div>
            <div class="modal-body">
                <p class="delete-message">Are you sure you want to delete <strong>${name}</strong>? This action cannot be undone.</p>
                <div class="modal-actions">
                    <button class="btn-secondary" id="cancelDelete">Cancel</button>
                    <button class="btn-danger" id="confirmDelete">Delete User</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    setTimeout(() => modal.classList.add('active'), 10);

    document.getElementById('closeModal').addEventListener('click', () => closeModal(modal));
    document.getElementById('cancelDelete').addEventListener('click', () => closeModal(modal));
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

    document.getElementById('confirmDelete').addEventListener('click', async function() {
        try {
            await api.deleteUser(userId);
            showToast('User deleted successfully!');
            closeModal(modal);
            await loadUsers();
        } catch (error) {
            console.error('Failed to delete user:', error);
            showToast('Failed to delete user. Please try again.', 'error');
        }
    });
}

function showFilterModal() {
    const existingModal = document.getElementById('filterModal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = 'filterModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Filter Users</h2>
                <button class="modal-close" id="closeModal">&times;</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="filterRole">Role</label>
                    <select id="filterRole" class="form-input">
                        <option value="">All Roles</option>
                        <option value="Superuser" ${activeFilters.role === 'Superuser' ? 'selected' : ''}>Superuser</option>
                        <option value="Supervisor" ${activeFilters.role === 'Supervisor' ? 'selected' : ''}>Supervisor</option>
                        <option value="Farmer" ${activeFilters.role === 'Farmer' ? 'selected' : ''}>Farmer</option>
                        <option value="Worker" ${activeFilters.role === 'Worker' ? 'selected' : ''}>Worker</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="filterStatus">Status</label>
                    <select id="filterStatus" class="form-input">
                        <option value="">All Statuses</option>
                        <option value="active" ${activeFilters.status === 'active' ? 'selected' : ''}>Active</option>
                        <option value="pending" ${activeFilters.status === 'pending' ? 'selected' : ''}>Pending</option>
                        <option value="blocked" ${activeFilters.status === 'blocked' ? 'selected' : ''}>Blocked</option>
                    </select>
                </div>
                <div class="modal-actions">
                    <button class="btn-secondary" id="clearFilters">Clear Filters</button>
                    <button class="btn-primary" id="applyFilters">Apply Filters</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    setTimeout(() => modal.classList.add('active'), 10);

    document.getElementById('closeModal').addEventListener('click', () => closeModal(modal));
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

    document.getElementById('clearFilters').addEventListener('click', function() {
        document.getElementById('filterRole').value = '';
        document.getElementById('filterStatus').value = '';
        activeFilters = { role: '', status: '' };
        applyFilters();
        closeModal(modal);
        showToast('Filters cleared');
    });

    document.getElementById('applyFilters').addEventListener('click', function() {
        activeFilters.role = document.getElementById('filterRole').value;
        activeFilters.status = document.getElementById('filterStatus').value;
        applyFilters();
        closeModal(modal);
        showToast('Filters applied');
        });
        }

        function showAddUserModal() {
        const existingModal = document.getElementById('addUserModal');
        if (existingModal) existingModal.remove();

        const modal = document.createElement('div');
        modal.id = 'addUserModal';
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2>Add New User</h2>
                    <button class="modal-close" id="closeModal">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label for="addName">Full Name</label>
                        <input type="text" id="addName" class="form-input" placeholder="e.g. John Doe">
                    </div>
                    <div class="form-group">
                        <label for="addEmail">Email Address</label>
                        <input type="email" id="addEmail" class="form-input" placeholder="e.g. john@example.com">
                    </div>
                    <div class="form-group">
                        <label for="addRole">Role</label>
                        <select id="addRole" class="form-input">
                            <option value="Supervisor" selected>Supervisor</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="addStatus">Status</label>
                        <select id="addStatus" class="form-input">
                            <option value="active">Active</option>
                            <option value="pending">Pending</option>
                            <option value="blocked">Blocked</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="addPassword">Temporary Password</label>
                        <input type="password" id="addPassword" class="form-input" placeholder="Minimum 6 characters">
                    </div>
                    <div class="modal-actions">
                        <button class="btn-secondary" id="cancelAdd">Cancel</button>
                        <button class="btn-primary" id="createUser">Create User</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';
        setTimeout(() => modal.classList.add('active'), 10);

        document.getElementById('closeModal').addEventListener('click', () => closeModal(modal));
        document.getElementById('cancelAdd').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        document.getElementById('createUser').addEventListener('click', async function () {
        const name = document.getElementById('addName').value.trim();
        const email = document.getElementById('addEmail').value.trim();
        const role = document.getElementById('addRole').value;
        const status = document.getElementById('addStatus').value;
        const password = document.getElementById('addPassword').value;

        if (!name || !email || !password) {
          showToast('Please fill in all mandatory fields', 'error');
          return;
        }

        if (password.length < 6) {
          showToast('Password must be at least 6 characters', 'error');
          return;
        }

        const nameParts = name.split(' ');
        const firstName = nameParts[0];
        const lastName = nameParts.slice(1).join(' ') || firstName;

        try {
          const newUser = await api.createUser({
            firstName,
            lastName,
            name,
            email,
            role: 'Supervisor',
            password
          });

          // Show new user details modal
          const detailsModal = document.createElement('div');
          detailsModal.id = 'newUserDetailsModal';
          detailsModal.className = 'modal-overlay';
          detailsModal.innerHTML = `
            <div class="modal-content">
              <div class="modal-header">
                <h2>New Supervisor Created</h2>
                <button class="modal-close" id="closeDetailsModal">&times;</button>
              </div>
              <div class="modal-body">
                <div class="user-detail-header">
                  <div class="user-detail-avatar">${getInitials(name)}</div>
                  <div class="user-detail-info">
                    <h3>${name}</h3>
                    <p>${email}</p>
                  </div>
                </div>
                <div class="user-detail-grid">
                  <div class="detail-item">
                    <span class="detail-label">Role</span>
                    <span class="badge badge-supervisor">Supervisor</span>
                  </div>
                  <div class="detail-item">
                    <span class="detail-label">Temporary Password</span>
                    <span class="detail-value">${password}</span>
                  </div>
                  <div class="detail-item">
                    <span class="detail-label">Status</span>
                    <span class="badge ${getStatusBadgeClass(status)}">${formatStatus(status)}</span>
                  </div>
                </div>
                <div class="modal-actions">
                  <button class="btn-primary" id="closeDetailsBtn">Done</button>
                </div>
              </div>
            </div>
          `;
          document.body.appendChild(detailsModal);
          document.body.style.overflow = 'hidden';
          setTimeout(() => detailsModal.classList.add('active'), 10);

          const closeDetails = () => {
            detailsModal.classList.remove('active');
            setTimeout(() => detailsModal.remove(), 300);
            document.body.style.overflow = '';
          };

          document.getElementById('closeDetailsModal').addEventListener('click', closeDetails);
          document.getElementById('closeDetailsBtn').addEventListener('click', closeDetails);
          detailsModal.addEventListener('click', (e) => { if (e.target === detailsModal) closeDetails(); });

          closeModal(modal);
          await loadUsers();
        } catch (error) {
          console.error('Failed to create user:', error);
          showToast('Failed to create user: ' + (error.message || 'Unknown error'), 'error');
        }
        });
        }
