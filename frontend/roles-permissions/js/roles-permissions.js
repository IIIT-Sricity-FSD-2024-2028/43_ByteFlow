// Roles & Permissions - Dynamic with Backend Integration
let roleData = {
  superuser: {
    name: 'Superuser',
    desc: 'Full system access with ability to manage users, roles, and system configurations.',
    users: []
  },
  supervisor: {
    name: 'Supervisor',
    desc: 'Manage field operations, assign tasks, review reports, and oversee farmer activities.',
    users: []
  },
  farmer: {
    name: 'Farmer Worker',
    desc: 'Access assigned tasks, submit reports, view personal dashboard, and track progress.',
    users: []
  }
};

let permissionState = {};
let hasChanges = false;
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
  try {
    await loadUsersFromAPI();
    await loadPermissionMatrixFromAPI();
    initializeUI();
  } catch (error) {
    console.error('Failed to load data:', error);
    showToast('Failed to load permissions data', 'error');
  }
});

async function loadUsersFromAPI() {
  try {
    const allUsers = await api.getUsers();
    if (allUsers && allUsers.length > 0) {
      roleData.superuser.users = allUsers.filter(u => u.role === 'SUPERUSER').map(u => ({
        name: u.name || 'Unknown',
        email: u.email || '',
        status: u.isActive !== false ? 'Active' : 'Inactive',
        lastLogin: u.lastLogin || 'Never'
      }));
      roleData.supervisor.users = allUsers.filter(u => u.role === 'SUPERVISOR').map(u => ({
        name: u.name || 'Unknown',
        email: u.email || '',
        status: u.isActive !== false ? 'Active' : 'Inactive',
        lastLogin: u.lastLogin || 'Never'
      }));
      roleData.farmer.users = allUsers.filter(u => u.role === 'FARMER' || u.role === 'WORKER').map(u => ({
        name: u.name || 'Unknown',
        email: u.email || '',
        status: u.isActive !== false ? 'Active' : 'Inactive',
        lastLogin: u.lastLogin || 'Never'
      }));

      document.querySelectorAll('.role-card-badge').forEach(function(badge) {
        const card = badge.closest('.role-card');
        const roleTitle = card.querySelector('.role-card-title').textContent.toLowerCase();
        let count = 0;
        if (roleTitle === 'superuser') count = roleData.superuser.users.length;
        else if (roleTitle === 'supervisor') count = roleData.supervisor.users.length;
        else if (roleTitle === 'farmer worker') count = roleData.farmer.users.length;
        badge.textContent = count + ' users';
      });

      const moduleCount = document.querySelectorAll('#permissionMatrixBody tr').length;
      const footerInfo = document.querySelector('.table-footer-info');
      if (footerInfo) {
        footerInfo.textContent = moduleCount + ' modules configured';
      }
    }
  } catch (error) {
    console.error('Failed to load users from API:', error);
  }
}

async function loadPermissionMatrixFromAPI() {
  isLoading = true;
  try {
    const matrix = await api.getPermissionMatrix();
    console.log('Loaded permission matrix from API:', matrix);

    // Initialize permissionState from API data
    permissionState = {};
    const roleNames = ['Superuser', 'Supervisor', 'Farmer Worker'];
    const roleKeys = ['superuser', 'supervisor', 'farmer'];

    if (matrix) {
      Object.entries(matrix).forEach(([role, modules]) => {
        permissionState[role] = {};
        Object.entries(modules).forEach(([module, actions]) => {
          permissionState[role][module] = [];
          Object.entries(actions).forEach(([action, enabled]) => {
            permissionState[role][module].push({
              name: formatActionName(action),
              checked: enabled
            });
          });
        });
      });
    } else {
      // Fallback to default UI state
      initPermissionState();
    }

    // Update UI checkboxes from permissionState
    updateUIFromPermissionState();
  } catch (error) {
    console.error('Failed to load permission matrix from API:', error);
    initPermissionState();
  } finally {
    isLoading = false;
  }
}

function formatActionName(action) {
  const actionMap = {
    'VIEW': 'View',
    'EDIT': 'Edit',
    'CREATE': 'Create',
    'DELETE': 'Delete',
    'EXPORT': 'Export',
    'CONFIGURE': 'Configure',
    'RESET': 'Reset',
    'FILTER': 'Filter',
    'APPROVE': 'Approve',
    'REJECT': 'Reject',
    'ASSIGN': 'Assign',
    'MANAGE': 'Manage'
  };
  return actionMap[action] || action;
}

function initializeUI() {
  initPermissionCheckboxes();
  initEditRoleLinks();
  initViewUsersLinks();
  initSavePermissions();
  initEditRoleModal();
  initViewUsersModal();
  initSettingsModal();
  initModalOverlayClick();
  initKeyboardShortcuts();
}

function initPermissionState() {
  const rows = document.querySelectorAll('#permissionMatrixBody tr');
  rows.forEach(function(row) {
    const moduleName = row.querySelector('td:first-child').textContent.trim();
    permissionState[moduleName] = {};

    const cells = row.querySelectorAll('td:not(:first-child)');
    const roleNames = ['Superuser', 'Supervisor', 'Farmer Worker'];

    cells.forEach(function(cell, cellIndex) {
      const roleName = roleNames[cellIndex];
      permissionState[moduleName][roleName] = [];

      const items = cell.querySelectorAll('.permission-item');
      items.forEach(function(item) {
        const checkbox = item.querySelector('.permission-checkbox');
        const label = item.querySelector('.permission-label');
        const isChecked = checkbox.classList.contains('checked');
        const permName = label.textContent.trim();

        permissionState[moduleName][roleName].push({
          name: permName,
          checked: isChecked
        });
      });
    });
  });
}

function updateUIFromPermissionState() {
  const rows = document.querySelectorAll('#permissionMatrixBody tr');
  const roleNames = ['Superuser', 'Supervisor', 'Farmer Worker'];

  rows.forEach(function(row) {
    const moduleName = row.querySelector('td:first-child').textContent.trim();
    if (!permissionState[moduleName]) return;

    const cells = row.querySelectorAll('td:not(:first-child)');

    cells.forEach(function(cell, cellIndex) {
      const roleName = roleNames[cellIndex];
      const perms = permissionState[moduleName][roleName];
      if (!perms) return;

      const items = cell.querySelectorAll('.permission-item');
      items.forEach(function(item, permIndex) {
        const perm = perms[permIndex];
        if (!perm) return;

        const checkbox = item.querySelector('.permission-checkbox');
        const label = item.querySelector('.permission-label');

        if (perm.checked) {
          checkbox.classList.remove('unchecked');
          checkbox.classList.add('checked');
          checkbox.innerHTML = '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';
          label.classList.remove('disabled');
          label.classList.add('enabled');
        } else {
          checkbox.classList.remove('checked');
          checkbox.classList.add('unchecked');
          checkbox.innerHTML = '';
          label.classList.remove('enabled');
          label.classList.add('disabled');
        }
      });
    });
  });
}

function togglePermission(moduleName, roleName, permIndex) {
  if (isLoading) return;

  const perm = permissionState[moduleName]?.[roleName]?.[permIndex];
  if (!perm) return;

  perm.checked = !perm.checked;
  hasChanges = true;

  const rows = document.querySelectorAll('#permissionMatrixBody tr');
  rows.forEach(function(row) {
    const rowModule = row.querySelector('td:first-child').textContent.trim();
    if (rowModule !== moduleName) return;

    const cells = row.querySelectorAll('td:not(:first-child)');
    const roleNames = ['Superuser', 'Supervisor', 'Farmer Worker'];

    cells.forEach(function(cell, cellIndex) {
      if (roleNames[cellIndex] !== roleName) return;

      const items = cell.querySelectorAll('.permission-item');
      const item = items[permIndex];
      const checkbox = item.querySelector('.permission-checkbox');
      const label = item.querySelector('.permission-label');

      if (perm.checked) {
        checkbox.classList.remove('unchecked');
        checkbox.classList.add('checked');
        checkbox.innerHTML = '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';
        label.classList.remove('disabled');
        label.classList.add('enabled');
      } else {
        checkbox.classList.remove('checked');
        checkbox.classList.add('unchecked');
        checkbox.innerHTML = '';
        label.classList.remove('enabled');
        label.classList.add('disabled');
      }
    });
  });
}

function initPermissionCheckboxes() {
  const items = document.querySelectorAll('.permission-item');
  items.forEach(function(item) {
    item.style.cursor = 'pointer';
    item.addEventListener('click', function() {
      const row = this.closest('tr');
      const moduleName = row.querySelector('td:first-child').textContent.trim();
      const cell = this.closest('td');
      const cells = Array.from(row.querySelectorAll('td:not(:first-child)'));
      const cellIndex = cells.indexOf(cell);
      const roleNames = ['Superuser', 'Supervisor', 'Farmer Worker'];
      const roleName = roleNames[cellIndex];
      const permItems = Array.from(cell.querySelectorAll('.permission-item'));
      const permIndex = permItems.indexOf(this);

      togglePermission(moduleName, roleName, permIndex);
    });
  });
}

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

function showToast(message, type) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.innerHTML = '<span>' + message + '</span><button class="toast-close">&times;</button>';
  document.body.appendChild(toast);

  requestAnimationFrame(function() {
    toast.classList.add('show');
  });

  toast.querySelector('.toast-close').addEventListener('click', function() {
    toast.classList.remove('show');
    setTimeout(function() { toast.remove(); }, 300);
  });

  setTimeout(function() {
    toast.classList.remove('show');
    setTimeout(function() { toast.remove(); }, 300);
  }, 3000);
}

function populateEditRoleModal(roleKey) {
  const data = roleData[roleKey];
  if (!data) return;

  document.getElementById('editRoleName').value = data.name;
  document.getElementById('editRoleDesc').value = data.desc;
  document.getElementById('editRoleUsers').textContent = data.users.length + ' users assigned';
  document.getElementById('editRoleModal').setAttribute('data-role', roleKey);
}

function populateViewUsersModal(roleKey) {
  const data = roleData[roleKey];
  if (!data) return;

  document.getElementById('viewUsersModal').setAttribute('data-role', roleKey);
  document.getElementById('viewUsersTitle').textContent = data.name + ' - Users';

  const tbody = document.getElementById('viewUsersBody');
  tbody.innerHTML = '';

  data.users.forEach(function(user) {
    const tr = document.createElement('tr');
    const initials = user.name.split(' ').map(function(n) { return n[0]; }).join('');

    let badgeClass = 'badge-active';
    if (user.status === 'Pending') badgeClass = 'badge-pending';
    if (user.status === 'Blocked') badgeClass = 'badge-blocked';

    tr.innerHTML =
      '<td>' +
        '<div class="user-cell">' +
          '<div class="user-avatar">' + initials + '</div>' +
          '<div class="user-info">' +
            '<div class="user-name">' + user.name + '</div>' +
            '<div class="user-email">' + user.email + '</div>' +
          '</div>' +
        '</div>' +
      '</td>' +
      '<td><span class="badge ' + badgeClass + '">' + user.status + '</span></td>' +
      '<td><span class="timestamp">' + user.lastLogin + '</span></td>';

    tbody.appendChild(tr);
  });
}

function initEditRoleModal() {
  const saveBtn = document.getElementById('saveRoleBtn');
  const cancelBtn = document.getElementById('cancelEditRoleBtn');
  const closeBtn = document.getElementById('closeEditRoleBtn');

  if (saveBtn) {
    saveBtn.addEventListener('click', function() {
      const modal = document.getElementById('editRoleModal');
      const roleKey = modal.getAttribute('data-role');
      const newName = document.getElementById('editRoleName').value.trim();
      const newDesc = document.getElementById('editRoleDesc').value.trim();

      if (!newName) {
        showToast('Role name is required', 'error');
        return;
      }

      if (!newDesc) {
        showToast('Description is required', 'error');
        return;
      }

      roleData[roleKey].name = newName;
      roleData[roleKey].desc = newDesc;

      const card = document.querySelector('.edit-role[data-role="' + roleKey + '"]').closest('.role-card');
      card.querySelector('.role-card-title').textContent = newName;
      card.querySelector('.role-card-desc').textContent = newDesc;

      closeModal('editRoleModal');
      showToast('Role updated successfully', 'success');
    });
  }

  if (cancelBtn) {
    cancelBtn.addEventListener('click', function() {
      closeModal('editRoleModal');
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', function() {
      closeModal('editRoleModal');
    });
  }
}

function initViewUsersModal() {
  const closeBtn = document.getElementById('closeViewUsersBtn');
  const searchInput = document.getElementById('viewUsersSearch');

  if (closeBtn) {
    closeBtn.addEventListener('click', function() {
      closeModal('viewUsersModal');
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', function() {
      const query = this.value.toLowerCase();
      const rows = document.querySelectorAll('#viewUsersBody tr');
      rows.forEach(function(row) {
        const name = row.querySelector('.user-name').textContent.toLowerCase();
        const email = row.querySelector('.user-email').textContent.toLowerCase();
        if (name.includes(query) || email.includes(query)) {
          row.style.display = '';
        } else {
          row.style.display = 'none';
        }
      });
    });
  }
}

function initSettingsModal() {
  const closeBtn = document.getElementById('closeSettingsBtn');
  const saveBtn = document.getElementById('saveSettingsBtn');

  if (closeBtn) {
    closeBtn.addEventListener('click', function() {
      closeModal('settingsModal');
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener('click', function() {
      closeModal('settingsModal');
      showToast('Settings saved successfully', 'success');
    });
  }
}

function initEditRoleLinks() {
  document.querySelectorAll('.edit-role').forEach(function(link) {
    link.addEventListener('click', function(e) {
      e.preventDefault();
      const roleKey = this.getAttribute('data-role');
      populateEditRoleModal(roleKey);
      openModal('editRoleModal');
    });
  });
}

function initViewUsersLinks() {
  document.querySelectorAll('.view-users').forEach(function(link) {
    link.addEventListener('click', function(e) {
      e.preventDefault();
      const roleKey = this.getAttribute('data-role');
      populateViewUsersModal(roleKey);
      openModal('viewUsersModal');
    });
  });
}

function initSettingsButton() {
  const settingsBtn = document.querySelector('.btn-icon[title="Settings"]');
  if (settingsBtn) {
    settingsBtn.addEventListener('click', function() {
      openModal('settingsModal');
    });
  }
}

async function initSavePermissions() {
  const saveBtn = document.getElementById('savePermissions');
  if (saveBtn) {
    saveBtn.addEventListener('click', async function() {
      if (!hasChanges) {
        showToast('No changes to save', 'error');
        return;
      }

      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      try {
        // Convert permissionState to API format
        const roleNames = ['superuser', 'supervisor', 'farmer'];
        const roleDisplayNames = ['Superuser', 'Supervisor', 'Farmer Worker'];

        for (let i = 0; i < roleNames.length; i++) {
          const roleKey = roleNames[i];
          const roleDisplayName = roleDisplayNames[i];
          const modules = permissionState[roleDisplayName] || {};

          const permissions = [];
          Object.entries(modules).forEach(([module, actions]) => {
            actions.forEach((action) => {
              permissions.push({
                module: module,
                action: action.name.toUpperCase().replace(/ /g, '_'),
                enabled: action.checked,
                description: `${action.name} access for ${module} for ${roleDisplayName}`
              });
            });
          });

          if (permissions.length > 0) {
            await api.bulkUpdateRolePermissions({
              role: roleDisplayName,
              permissions: permissions
            });
          }
        }

        hasChanges = false;
        showToast('Permissions saved successfully to backend', 'success');
      } catch (error) {
        console.error('Failed to save permissions:', error);
        showToast('Failed to save permissions: ' + (error.message || 'Unknown error'), 'error');
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Changes';
      }
    });
  }
}

function initModalOverlayClick() {
  document.querySelectorAll('.modal-overlay').forEach(function(overlay) {
    overlay.addEventListener('click', function(e) {
      if (e.target === overlay) {
        overlay.classList.remove('active');
        document.body.style.overflow = '';
      }
    });
  });
}

function initKeyboardShortcuts() {
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.active').forEach(function(modal) {
        modal.classList.remove('active');
      });
      document.body.style.overflow = '';
    }
  });
}