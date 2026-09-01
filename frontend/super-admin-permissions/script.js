/**
 * Super Admin — Roles & Permissions
 * Simple module × role matrix with editable access levels.
 */

function showToast(message, type) {
    type = type || 'info';
    var toast = document.createElement('div');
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

function formatModule(mod) {
    var labels = {
        'user_management': 'User Management',
        'task_management': 'Task Management',
        'crop_management': 'Crop Management',
        'issue_management': 'Issue Management',
        'inspection_management': 'Inspection Management',
        'finance_management': 'Finance & Payments',
        'payment_management': 'Payment Management',
        'reports_analytics': 'Reports & Analytics',
        'audit_logs': 'Audit Logs',
        'system_settings': 'System Settings',
        'resource_management': 'Resource Management',
        'attendance_management': 'Attendance Management',
        'leave_management': 'Leave Management',
        'wage_management': 'Wage Management',
        'supervision_management': 'Supervision Management',
        'message_management': 'Message Management',
        'agribazaar': 'AgriBazaar',
        'onboarding': 'Onboarding',
        'verification': 'Verification',
        'plans': 'Plans & Subscriptions'
    };
    return labels[mod] || mod.replace(/_/g, ' ').replace(/\b\w/g, function(c) { return c.toUpperCase(); });
}

function logout() {
    localStorage.clear();
    window.location.href = '../global/index.html';
}

// ── Permission Levels ──────────────────────────────────────────
// Access levels: none, view, create, edit, delete, full

var ACCESS_LEVELS = ['none', 'view', 'create', 'edit', 'delete', 'full'];

var ACCESS_LABELS = {
    'none':   { label: 'No Access', color: '#E5E7EB', textColor: '#9CA3AF', icon: '—' },
    'view':   { label: 'View',      color: '#DBEAFE', textColor: '#1D4ED8', icon: '👁' },
    'create': { label: 'Create',    color: '#D1FAE5', textColor: '#059669', icon: '➕' },
    'edit':   { label: 'Edit',      color: '#FEF3C7', textColor: '#92400E', icon: '✏️' },
    'delete': { label: 'Delete',    color: '#FEE2E2', textColor: '#DC2626', icon: '🗑' },
    'full':   { label: 'Full',      color: '#D1FAE5', textColor: '#065F46', icon: '✅' }
};

// ── Modules ────────────────────────────────────────────────────

var ALL_MODULES = [
    'user_management',
    'task_management',
    'crop_management',
    'issue_management',
    'inspection_management',
    'finance_management',
    'payment_management',
    'resource_management',
    'attendance_management',
    'leave_management',
    'wage_management',
    'supervision_management',
    'message_management',
    'reports_analytics',
    'agribazaar',
    'onboarding',
    'verification',
    'plans',
    'audit_logs',
    'system_settings'
];

// ── Roles (editable) ───────────────────────────────────────────

var ROLES = ['Superuser', 'OperationsAdmin', 'TechnicalAdmin', 'SupervisorVerificationAdmin', 'Farmer'];

// ── Default Permission Matrix ──────────────────────────────────
// Based on actual business logic and user requirements

var DEFAULT_MATRIX = {
    Superuser: {
        user_management: 'full',
        task_management: 'full',
        crop_management: 'full',
        issue_management: 'full',
        inspection_management: 'full',
        finance_management: 'full',
        payment_management: 'full',
        resource_management: 'full',
        attendance_management: 'full',
        leave_management: 'full',
        wage_management: 'full',
        supervision_management: 'full',
        message_management: 'full',
        reports_analytics: 'full',
        agribazaar: 'full',
        onboarding: 'full',
        verification: 'full',
        plans: 'full',
        audit_logs: 'full',
        system_settings: 'full'
    },
    OperationsAdmin: {
        user_management: 'view',
        task_management: 'edit',
        crop_management: 'view',
        issue_management: 'edit',
        inspection_management: 'edit',
        finance_management: 'view',
        payment_management: 'view',
        resource_management: 'edit',
        attendance_management: 'view',
        leave_management: 'view',
        wage_management: 'view',
        supervision_management: 'edit',
        message_management: 'view',
        reports_analytics: 'view',
        agribazaar: 'view',
        onboarding: 'edit',
        verification: 'view',
        plans: 'view',
        audit_logs: 'view',
        system_settings: 'none'
    },
    TechnicalAdmin: {
        user_management: 'view',
        task_management: 'view',
        crop_management: 'none',
        issue_management: 'edit',
        inspection_management: 'none',
        finance_management: 'none',
        payment_management: 'none',
        resource_management: 'view',
        attendance_management: 'none',
        leave_management: 'none',
        wage_management: 'none',
        supervision_management: 'none',
        message_management: 'view',
        reports_analytics: 'view',
        agribazaar: 'none',
        onboarding: 'none',
        verification: 'none',
        plans: 'none',
        audit_logs: 'view',
        system_settings: 'edit'
    },
    SupervisorVerificationAdmin: {
        user_management: 'view',
        task_management: 'view',
        crop_management: 'none',
        issue_management: 'view',
        inspection_management: 'edit',
        finance_management: 'none',
        payment_management: 'none',
        resource_management: 'none',
        attendance_management: 'none',
        leave_management: 'none',
        wage_management: 'none',
        supervision_management: 'edit',
        message_management: 'view',
        reports_analytics: 'view',
        agribazaar: 'none',
        onboarding: 'edit',
        verification: 'edit',
        plans: 'view',
        audit_logs: 'view',
        system_settings: 'none'
    },
    Farmer: {
        user_management: 'full',
        task_management: 'full',
        crop_management: 'full',
        issue_management: 'create',
        inspection_management: 'create',
        finance_management: 'view',
        payment_management: 'view',
        resource_management: 'full',
        attendance_management: 'full',
        leave_management: 'create',
        wage_management: 'view',
        supervision_management: 'view',
        message_management: 'full',
        reports_analytics: 'view',
        agribazaar: 'view',
        onboarding: 'full',
        verification: 'none',
        plans: 'view',
        audit_logs: 'none',
        system_settings: 'none'
    }
};

// ── State ──────────────────────────────────────────────────────

var currentMatrix = {};
var pendingChanges = [];
var isDirty = false;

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
});

async function loadData() {
    var ca = document.getElementById('contentArea');
    ca.innerHTML = '<div class="loading">Loading permissions...</div>';

    try {
        // Try loading from backend, fall back to defaults
        var serverMatrix = null;
        try { serverMatrix = await api.getPermissionMatrix(); } catch(e) {}

        // Build current matrix from server or defaults
        currentMatrix = {};
        ROLES.forEach(function(role) {
            currentMatrix[role] = {};
            ALL_MODULES.forEach(function(mod) {
                if (serverMatrix && serverMatrix[role] && serverMatrix[role][mod]) {
                    // Extract highest access level from the actions map
                    var actions = serverMatrix[role][mod];
                    currentMatrix[role][mod] = extractAccessLevel(actions);
                } else {
                    currentMatrix[role][mod] = (DEFAULT_MATRIX[role] && DEFAULT_MATRIX[role][mod]) || 'none';
                }
            });
        });

        render();
    } catch (e) {
        ca.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Failed to load permissions</h3><p>' + (e.message || 'Unknown error') + '</p><button class="btn btn-primary" onclick="loadData()" style="margin-top:12px;">Retry</button></div>';
    }
}

function extractAccessLevel(actions) {
    if (!actions || typeof actions !== 'object') return 'none';
    var has = {};
    Object.keys(actions).forEach(function(a) {
        var v = actions[a];
        if (v && (v.enabled === true || v === true)) has[a.toLowerCase()] = true;
    });
    if (has.delete) return 'delete';
    if (has.edit) return 'edit';
    if (has.create) return 'create';
    if (has.view) return 'view';
    return 'none';
}

// ── Render ─────────────────────────────────────────────────────

function render() {
    var ca = document.getElementById('contentArea');
    var html = '';

    // Pending banner
    html += '<div id="pendingBanner" class="pending-banner" style="display:none;">' +
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>' +
        '<span id="pendingCount">0</span> unsaved change(s)' +
        '<button class="btn btn-primary" onclick="saveAllChanges()" id="saveAllBtn">Save All Changes</button>' +
        '<button class="btn btn-secondary" onclick="discardChanges()">Discard</button>' +
    '</div>';

    // Stats
    var totalPerms = ROLES.length * ALL_MODULES.length;
    var fullPerms = 0;
    ROLES.forEach(function(r) { ALL_MODULES.forEach(function(m) { if (currentMatrix[r][m] === 'full') fullPerms++; }); });

    html += '<div class="stats-grid">' +
        '<div class="stat-card" style="border-left:4px solid #266210;"><div class="stat-value" style="color:#266210;">' + ALL_MODULES.length + '</div><div class="stat-label">Modules</div></div>' +
        '<div class="stat-card" style="border-left:4px solid #7C3AED;"><div class="stat-value" style="color:#7C3AED;">' + ROLES.length + '</div><div class="stat-label">Roles</div></div>' +
        '<div class="stat-card" style="border-left:4px solid #059669;"><div class="stat-value" style="color:#059669;">' + fullPerms + ' / ' + totalPerms + '</div><div class="stat-label">Full Access</div></div>' +
    '</div>';

    // Top bar
    html += '<div class="top-bar">' +
        '<div>' +
            '<h2 style="font-size:18px;font-weight:600;color:#111827;">Permission Matrix</h2>' +
            '<p style="font-size:13px;color:#6B7280;margin-top:4px;">Select the access level for each role on each module. Click a cell to cycle through levels.</p>' +
        '</div>' +
        '<div class="search-filter-group">' +
            '<select class="filter-select" id="moduleFilter" onchange="filterMatrix()">' +
                '<option value="">All Modules</option>' +
                ALL_MODULES.map(function(m) { return '<option value="' + m + '">' + formatModule(m) + '</option>'; }).join('') +
            '</select>' +
            '<select class="filter-select" id="roleFilter" onchange="filterMatrix()">' +
                '<option value="">All Roles</option>' +
                ROLES.map(function(r) { return '<option value="' + r + '">' + formatRole(r) + '</option>'; }).join('') +
            '</select>' +
        '</div>' +
    '</div>';

    // Legend
    html += '<div class="legend">' +
        '<span class="legend-title">Access Levels:</span>' +
        ACCESS_LEVELS.map(function(l) {
            var info = ACCESS_LABELS[l];
            return '<span class="legend-item" style="background:' + info.color + ';color:' + info.textColor + ';">' + info.icon + ' ' + info.label + '</span>';
        }).join('') +
    '</div>';

    // Matrix table
    html += '<div class="card"><div class="card-header"><h2 class="card-title">Role vs Permission Matrix</h2></div>' +
        '<div class="table-container" id="matrixContainer">' +
        renderMatrix() +
        '</div></div>';

    // Role descriptions
    html += '<div class="card"><div class="card-header"><h2 class="card-title">Role Descriptions</h2></div>' +
        '<div class="role-desc-grid">' +
            '<div class="role-desc-card role-desc-super"><h3>Super Admin</h3><p>Full platform access across all modules. Can create, edit, delete, and manage everything.</p></div>' +
            '<div class="role-desc-card"><h3>Operations Admin</h3><p>Manages day-to-day operations, tasks, issues, and inspections. View-only for finance and audit.</p></div>' +
            '<div class="role-desc-card"><h3>Technical Admin</h3><p>Manages system health, errors, and technical configuration. Can view users and messages.</p></div>' +
            '<div class="role-desc-card"><h3>Verification Admin</h3><p>Handles identity verification, supervisor approval, and onboarding workflows.</p></div>' +
            '<div class="role-desc-card"><h3>Farmer</h3><p>Full access to manage their own workers, tasks, crops, attendance, and messages.</p></div>' +
        '</div></div>';

    ca.innerHTML = html;
}

function renderMatrix() {
    var html = '<table class="perm-matrix"><thead><tr>' +
        '<th class="module-col">Module</th>';
    ROLES.forEach(function(r) {
        html += '<th class="role-col">' + formatRole(r) + '</th>';
    });
    html += '</tr></thead><tbody>';

    ALL_MODULES.forEach(function(mod) {
        html += '<tr data-module="' + mod + '">' +
            '<td class="module-label">' + formatModule(mod) + '</td>';
        ROLES.forEach(function(role) {
            var level = currentMatrix[role][mod] || 'none';
            var info = ACCESS_LABELS[level];
            html += '<td class="perm-cell" data-role="' + role + '" data-module="' + mod + '">' +
                '<div class="perm-dropdown-wrap">' +
                    '<button class="perm-badge" style="background:' + info.color + ';color:' + info.textColor + ';" onclick="cyclePerm(this)" data-role="' + role + '" data-module="' + mod + '" data-level="' + level + '" title="Click to change">' +
                        '<span class="perm-icon">' + info.icon + '</span>' +
                        '<span class="perm-text">' + info.label + '</span>' +
                        '<svg class="perm-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>' +
                    '</button>' +
                '</div>' +
            '</td>';
        });
        html += '</tr>';
    });

    html += '</tbody></table>';
    return html;
}

// ── Cycle Permission ───────────────────────────────────────────

function cyclePerm(btn) {
    var role = btn.dataset.role;
    var mod = btn.dataset.module;
    var current = btn.dataset.level;
    var idx = ACCESS_LEVELS.indexOf(current);
    var nextIdx = (idx + 1) % ACCESS_LEVELS.length;
    var next = ACCESS_LEVELS[nextIdx];

    // Update state
    currentMatrix[role][mod] = next;
    var info = ACCESS_LABELS[next];

    // Update button visually
    btn.style.background = info.color;
    btn.style.color = info.textColor;
    btn.dataset.level = next;
    btn.querySelector('.perm-icon').textContent = info.icon;
    btn.querySelector('.perm-text').textContent = info.label;

    // Track change
    var key = role + '|' + mod;
    var found = false;
    for (var i = 0; i < pendingChanges.length; i++) {
        if (pendingChanges[i].key === key) {
            pendingChanges[i].level = next;
            found = true;
            break;
        }
    }
    if (!found) {
        pendingChanges.push({ key: key, role: role, module: mod, level: next });
    }
    isDirty = true;
    updatePendingBanner();
}

// ── Save ───────────────────────────────────────────────────────

async function saveAllChanges() {
    if (pendingChanges.length === 0) { showToast('No changes to save', 'info'); return; }

    var btn = document.getElementById('saveAllBtn');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    // Convert each change to API calls
    var errors = 0;
    for (var i = 0; i < pendingChanges.length; i++) {
        var c = pendingChanges[i];
        try {
            // Build the actions map for this module
            var actions = levelToActions(c.level);
            await api.request('/permissions/role/bulk', {
                method: 'POST',
                body: JSON.stringify({
                    role: c.role,
                    permissions: Object.keys(actions).map(function(a) {
                        return { module: c.module, action: a, enabled: actions[a] };
                    })
                })
            });
        } catch (e) {
            console.error('Failed to save:', c.role, c.module, e);
            errors++;
        }
    }

    pendingChanges = [];
    isDirty = false;
    updatePendingBanner();

    if (errors > 0) {
        showToast('Saved with ' + errors + ' error(s)', 'error');
    } else {
        showToast('All permissions saved successfully!', 'success');
    }

    btn.disabled = false;
    btn.textContent = 'Save All Changes';
}

var ALL_ACTIONS = ['view','edit','create','delete','export','configure','reset','filter','approve','reject','assign','manage'];

function levelToActions(level) {
    var base = {};
    ALL_ACTIONS.forEach(function(a) { base[a] = false; });
    switch(level) {
        case 'none':
            break;
        case 'view':
            base.view = true;
            break;
        case 'create':
            base.view = true; base.create = true;
            break;
        case 'edit':
            base.view = true; base.edit = true;
            break;
        case 'delete':
            base.view = true; base.edit = true; base.delete = true;
            break;
        case 'full':
            ALL_ACTIONS.forEach(function(a) { base[a] = true; });
            break;
    }
    return base;
}

function discardChanges() {
    pendingChanges = [];
    isDirty = false;
    loadData();
}

// ── Filter ─────────────────────────────────────────────────────

function filterMatrix() {
    var mf = (document.getElementById('moduleFilter') || {}).value || '';
    var rf = (document.getElementById('roleFilter') || {}).value || '';

    var rows = document.querySelectorAll('#matrixContainer tr[data-module]');
    rows.forEach(function(row) {
        var mod = row.dataset.module;
        var showModule = !mf || mod === mf;
        row.style.display = showModule ? '' : 'none';
    });

    var ths = document.querySelectorAll('#matrixContainer th.role-col');
    var allRows = document.querySelectorAll('#matrixContainer tr');
    ths.forEach(function(th, i) {
        var role = ROLES[i];
        var showRole = !rf || role === rf;
        th.style.display = showRole ? '' : 'none';
    });
    allRows.forEach(function(row) {
        var cells = row.querySelectorAll('td.perm-cell');
        cells.forEach(function(cell, i) {
            var role = ROLES[i];
            var showRole = !rf || role === rf;
            cell.style.display = showRole ? '' : 'none';
        });
    });
}

// ── Pending Banner ─────────────────────────────────────────────

function updatePendingBanner() {
    var banner = document.getElementById('pendingBanner');
    var count = document.getElementById('pendingCount');
    if (banner && count) {
        if (pendingChanges.length > 0) {
            banner.style.display = 'flex';
            count.textContent = pendingChanges.length;
        } else {
            banner.style.display = 'none';
        }
    }
}

// ── Warn on unload ─────────────────────────────────────────────

window.addEventListener('beforeunload', function(e) {
    if (isDirty) { e.preventDefault(); e.returnValue = ''; }
});
