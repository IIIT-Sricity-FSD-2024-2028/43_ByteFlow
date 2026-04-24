document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const selectAllCheckbox = document.getElementById('selectAll');
    const rowCheckboxes = document.querySelectorAll('#usersTableBody .checkbox');
    const filterBtn = document.querySelector('.btn-filter');
    const viewBtns = document.querySelectorAll('.btn-action[title="View"]');
    const editBtns = document.querySelectorAll('.btn-action[title="Edit"]');
    const deleteBtns = document.querySelectorAll('.btn-action[title="Delete"]');
    const paginationBtns = document.querySelectorAll('.btn-pagination');
    const tableBody = document.getElementById('usersTableBody');
    const tableFooterInfo = document.querySelector('.table-footer-info');

    const STORAGE_KEY = 'users_data';

    const defaultUsers = [
        { id: 1, name: 'John Doe', email: 'john@agricore.com', initials: 'JD', role: 'Supervisor', status: 'Active', lastLogin: '2 mins ago' },
        { id: 2, name: 'Jane Smith', email: 'jane@agricore.com', initials: 'JS', role: 'Farmer', status: 'Active', lastLogin: '1 hour ago' },
        { id: 3, name: 'System Admin', email: 'admin@agricore.com', initials: 'SA', role: 'Superuser', status: 'Active', lastLogin: 'Online' },
        { id: 4, name: 'Mike Johnson', email: 'mike@agricore.com', initials: 'MJ', role: 'Farmer', status: 'Pending', lastLogin: 'Never' },
        { id: 5, name: 'Sarah Williams', email: 'sarah@agricore.com', initials: 'SW', role: 'Supervisor', status: 'Blocked', lastLogin: '3 days ago' },
        { id: 6, name: 'Robert Chen', email: 'robert@agricore.com', initials: 'RC', role: 'Farmer', status: 'Active', lastLogin: '12 hours ago' },
        { id: 7, name: 'Emily Davis', email: 'emily@agricore.com', initials: 'ED', role: 'Supervisor', status: 'Active', lastLogin: '5 mins ago' },
        { id: 8, name: 'David Wilson', email: 'david@agricore.com', initials: 'DW', role: 'Farmer', status: 'Active', lastLogin: '30 mins ago' },
        { id: 9, name: 'Lisa Anderson', email: 'lisa@agricore.com', initials: 'LA', role: 'Superuser', status: 'Active', lastLogin: 'Online' },
        { id: 10, name: 'Tom Martinez', email: 'tom@agricore.com', initials: 'TM', role: 'Farmer', status: 'Pending', lastLogin: 'Never' },
        { id: 11, name: 'Karen Taylor', email: 'karen@agricore.com', initials: 'KT', role: 'Supervisor', status: 'Blocked', lastLogin: '1 week ago' },
        { id: 12, name: 'James Brown', email: 'james@agricore.com', initials: 'JB', role: 'Farmer', status: 'Active', lastLogin: '2 hours ago' }
    ];

    function getUsers() {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            return JSON.parse(stored);
        }
        return [...defaultUsers];
    }

    function saveUsers(data) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }

    let users = getUsers();

    let currentPage = 1;
    const perPage = 6;
    let filteredUsers = [...users];
    let activeFilters = { role: '', status: '' };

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
        const map = { 'Superuser': 'badge-superuser', 'Supervisor': 'badge-supervisor', 'Farmer': 'badge-farmer' };
        return map[role] || 'badge-farmer';
    }

    function getStatusBadgeClass(status) {
        const map = { 'Active': 'badge-active', 'Pending': 'badge-pending', 'Blocked': 'badge-blocked' };
        return map[status] || 'badge-active';
    }

    function renderTable() {
        const start = (currentPage - 1) * perPage;
        const end = start + perPage;
        const pageUsers = filteredUsers.slice(start, end);

        tableBody.innerHTML = '';

        pageUsers.forEach(user => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td class="col-checkbox"><input type="checkbox" class="checkbox" data-id="${user.id}"></td>
                <td class="col-user">
                    <div class="user-cell">
                        <div class="user-avatar">${user.initials}</div>
                        <div class="user-info">
                            <span class="user-name">${user.name}</span>
                            <span class="user-email">${user.email}</span>
                        </div>
                    </div>
                </td>
                <td class="col-role"><span class="badge ${getRoleBadgeClass(user.role)}">${user.role}</span></td>
                <td class="col-status"><span class="badge ${getStatusBadgeClass(user.status)}">${user.status}</span></td>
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

        const totalEntries = filteredUsers.length;
        const showingStart = totalEntries === 0 ? 0 : start + 1;
        const showingEnd = Math.min(end, totalEntries);
        tableFooterInfo.textContent = `Showing ${showingStart} to ${showingEnd} of ${totalEntries} entries`;

        updatePagination();
        bindRowEvents();
        updateSelectAllState();
    }

    function updatePagination() {
        const totalPages = Math.ceil(filteredUsers.length / perPage);
        const prevBtn = paginationBtns[0];
        const nextBtn = paginationBtns[1];

        prevBtn.disabled = currentPage === 1;
        nextBtn.disabled = currentPage >= totalPages || totalPages === 0;
    }

    function applyFilters() {
        const searchTerm = searchInput.value.toLowerCase();

        filteredUsers = users.filter(user => {
            const matchesSearch = !searchTerm ||
                user.name.toLowerCase().includes(searchTerm) ||
                user.email.toLowerCase().includes(searchTerm);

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
        const allCheckboxes = document.querySelectorAll('#usersTableBody .checkbox');
        const checkedCount = document.querySelectorAll('#usersTableBody .checkbox:checked').length;

        if (selectAllCheckbox) {
            selectAllCheckbox.checked = allCheckboxes.length > 0 && checkedCount === allCheckboxes.length;
            selectAllCheckbox.indeterminate = checkedCount > 0 && checkedCount < allCheckboxes.length;
        }
    }

    if (selectAllCheckbox) {
        selectAllCheckbox.addEventListener('change', function() {
            document.querySelectorAll('#usersTableBody .checkbox').forEach(cb => {
                cb.checked = this.checked;
            });
        });
    }

    searchInput.addEventListener('input', debounce(() => applyFilters(), 300));

    if (filterBtn) {
        filterBtn.addEventListener('click', () => showFilterModal());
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
                            <h3>${user.name}</h3>
                            <p>${user.email}</p>
                        </div>
                    </div>
                    <div class="user-detail-grid">
                        <div class="detail-item">
                            <span class="detail-label">Role</span>
                            <span class="badge ${getRoleBadgeClass(user.role)}">${user.role}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Status</span>
                            <span class="badge ${getStatusBadgeClass(user.status)}">${user.status}</span>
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

    function showEditModal(userId) {
        const user = users.find(u => u.id === userId);
        if (!user) return;

        const existingModal = document.getElementById('editUserModal');
        if (existingModal) existingModal.remove();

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
                        <input type="text" id="editName" class="form-input" value="${user.name}">
                    </div>
                    <div class="form-group">
                        <label for="editEmail">Email Address</label>
                        <input type="email" id="editEmail" class="form-input" value="${user.email}">
                    </div>
                    <div class="form-group">
                        <label for="editRole">Role</label>
                        <select id="editRole" class="form-input">
                            <option value="Superuser" ${user.role === 'Superuser' ? 'selected' : ''}>Superuser</option>
                            <option value="Supervisor" ${user.role === 'Supervisor' ? 'selected' : ''}>Supervisor</option>
                            <option value="Farmer" ${user.role === 'Farmer' ? 'selected' : ''}>Farmer</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="editStatus">Status</label>
                        <select id="editStatus" class="form-input">
                            <option value="Active" ${user.status === 'Active' ? 'selected' : ''}>Active</option>
                            <option value="Pending" ${user.status === 'Pending' ? 'selected' : ''}>Pending</option>
                            <option value="Blocked" ${user.status === 'Blocked' ? 'selected' : ''}>Blocked</option>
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

        document.getElementById('saveUser').addEventListener('click', function() {
            const name = document.getElementById('editName').value.trim();
            const email = document.getElementById('editEmail').value.trim();
            const role = document.getElementById('editRole').value;
            const status = document.getElementById('editStatus').value;

            if (!name || !email) {
                showToast('Please fill in all fields', 'error');
                return;
            }

            const userIndex = users.findIndex(u => u.id === userId);
            if (userIndex !== -1) {
                users[userIndex].name = name;
                users[userIndex].email = email;
                users[userIndex].role = role;
                users[userIndex].status = status;
                users[userIndex].initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
                saveUsers(users);
                filteredUsers = [...users];
            }

            closeModal(modal);
            applyFilters();
            showToast('User updated successfully!');
        });
    }

    function showDeleteModal(userId) {
        const user = users.find(u => u.id === userId);
        if (!user) return;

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
                    <p class="delete-message">Are you sure you want to delete <strong>${user.name}</strong>? This action cannot be undone.</p>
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

        document.getElementById('confirmDelete').addEventListener('click', function() {
            const idx = users.findIndex(u => u.id === userId);
            if (idx !== -1) {
                users.splice(idx, 1);
                saveUsers(users);
            }
            closeModal(modal);
            applyFilters();
            showToast('User deleted successfully!');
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
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filterStatus">Status</label>
                        <select id="filterStatus" class="form-input">
                            <option value="">All Statuses</option>
                            <option value="Active" ${activeFilters.status === 'Active' ? 'selected' : ''}>Active</option>
                            <option value="Pending" ${activeFilters.status === 'Pending' ? 'selected' : ''}>Pending</option>
                            <option value="Blocked" ${activeFilters.status === 'Blocked' ? 'selected' : ''}>Blocked</option>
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

    renderTable();
});
