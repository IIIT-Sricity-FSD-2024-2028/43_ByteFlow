document.addEventListener('DOMContentLoaded', function() {
    const loadMoreBtn = document.getElementById('loadMoreBtn');
    const exportBtn = document.getElementById('exportBtn');
    const searchInput = document.getElementById('searchInput');
    const actionFilter = document.getElementById('actionFilter');
    const moduleFilter = document.getElementById('moduleFilter');
    const dateFilter = document.getElementById('dateFilter');
    const tableInfo = document.getElementById('tableInfo');
    const tableBody = document.getElementById('logsTableBody');
    const logModal = document.getElementById('logModal');
    const modalClose = document.getElementById('modalClose');
    const modalBody = document.getElementById('modalBody');
    const modalCopyBtn = document.getElementById('modalCopyBtn');
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsDropdown = document.getElementById('settingsDropdown');
    const settingsExportAll = document.getElementById('settingsExportAll');
    const settingsRefresh = document.getElementById('settingsRefresh');
    const settingsClearCache = document.getElementById('settingsClearCache');

    const additionalLogs = [
        {
            timestamp: '2026-03-22 14:08:33',
            userName: 'Sarah Williams',
            userRole: 'Supervisor',
            action: 'CREATE_USER',
            actionClass: 'badge-action-approve',
            module: 'User Management',
            details: 'Created new farmer account: USR-102',
            ip: '10.0.0.48'
        },
        {
            timestamp: '2026-03-21 09:45:00',
            userName: 'Admin User',
            userRole: 'Superuser',
            action: 'UPDATE_SETTINGS',
            actionClass: 'badge-action-update',
            module: 'User Management',
            details: 'Updated system notification preferences',
            ip: '192.168.1.10'
        },
        {
            timestamp: '2026-03-20 22:30:15',
            userName: 'System',
            userRole: 'System',
            action: 'DB_BACKUP',
            actionClass: 'badge-action-backup',
            module: 'Infrastructure',
            details: 'Automated daily backup completed',
            ip: 'localhost'
        },
        {
            timestamp: '2026-03-20 11:12:44',
            userName: 'Vikram Sahay',
            userRole: 'Farmer Worker',
            action: 'LOG_INVENTORY',
            actionClass: 'badge-action-login',
            module: 'Inventory',
            details: 'Used 25L Pesticide Type B on Field C',
            ip: '10.0.0.61'
        },
        {
            timestamp: '2026-03-19 16:55:20',
            userName: 'Jane Smith',
            userRole: 'Supervisor',
            action: 'APPROVE_TASK',
            actionClass: 'badge-action-approve',
            module: 'Task Assignment',
            details: 'Approved irrigation schedule for Zone 7',
            ip: '10.0.0.45'
        },
        {
            timestamp: '2026-03-19 08:22:10',
            userName: 'Arjun Patel',
            userRole: 'Farmer Worker',
            action: 'FAILED_LOGIN',
            actionClass: 'badge-action-failed',
            module: 'Authentication',
            details: 'Invalid password attempt (2x)',
            ip: '172.16.0.12'
        },
        {
            timestamp: '2026-03-18 14:00:00',
            userName: 'Admin User',
            userRole: 'Superuser',
            action: 'DELETE_USER',
            actionClass: 'badge-action-delete',
            module: 'User Management',
            details: 'Deleted inactive user ID: USR-045',
            ip: '192.168.1.10'
        },
        {
            timestamp: '2026-03-18 03:00:00',
            userName: 'System',
            userRole: 'System',
            action: 'DB_BACKUP',
            actionClass: 'badge-action-backup',
            module: 'Infrastructure',
            details: 'Automated daily backup completed',
            ip: 'localhost'
        },
        {
            timestamp: '2026-03-17 10:33:45',
            userName: 'Mike Johnson',
            userRole: 'Farmer Worker',
            action: 'LOG_INVENTORY',
            actionClass: 'badge-action-login',
            module: 'Inventory',
            details: 'Received 100kg Seeds - Wheat Variety X',
            ip: '10.0.0.52'
        },
        {
            timestamp: '2026-03-16 15:20:30',
            userName: 'Admin User',
            userRole: 'Superuser',
            action: 'UPDATE_ROLE',
            actionClass: 'badge-action-update',
            module: 'Role Management',
            details: 'Modified Supervisor permissions',
            ip: '192.168.1.10'
        },
        {
            timestamp: '2026-03-15 09:10:05',
            userName: 'Sarah Williams',
            userRole: 'Supervisor',
            action: 'CREATE_USER',
            actionClass: 'badge-action-approve',
            module: 'User Management',
            details: 'Created new farmer account: USR-105',
            ip: '10.0.0.48'
        },
        {
            timestamp: '2026-03-14 20:45:00',
            userName: 'System',
            userRole: 'System',
            action: 'DB_BACKUP',
            actionClass: 'badge-action-backup',
            module: 'Infrastructure',
            details: 'Automated daily backup completed',
            ip: 'localhost'
        },
        {
            timestamp: '2026-03-14 11:30:22',
            userName: 'Vikram Sahay',
            userRole: 'Farmer Worker',
            action: 'FAILED_LOGIN',
            actionClass: 'badge-action-failed',
            module: 'Authentication',
            details: 'Account locked after 5 failed attempts',
            ip: '172.16.0.15'
        },
        {
            timestamp: '2026-03-13 16:00:11',
            userName: 'Admin User',
            userRole: 'Superuser',
            action: 'UPDATE_SETTINGS',
            actionClass: 'badge-action-update',
            module: 'User Management',
            details: 'Updated password policy requirements',
            ip: '192.168.1.10'
        }
    ];

    let loadedCount = 0;
    let currentLogData = null;
    const batchSize = 5;

    function updateTableInfo() {
        const visibleRows = tableBody.querySelectorAll('tr:not([style*="display: none"])');
        const totalRows = tableBody.querySelectorAll('tr').length;
        tableInfo.textContent = `Showing ${visibleRows.length} of ${totalRows} entries`;
    }

    function filterTable() {
        const searchTerm = searchInput.value.toLowerCase();
        const actionValue = actionFilter.value;
        const moduleValue = moduleFilter.value;
        const dateValue = dateFilter.value;

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const sevenDaysAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
        const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

        const rows = tableBody.querySelectorAll('tr');
        let visibleCount = 0;
        const hasActiveFilters = searchTerm || actionValue || moduleValue || dateValue;

        rows.forEach(row => {
            const timestamp = row.querySelector('.timestamp').textContent;
            const userName = row.querySelector('.user-name').textContent.toLowerCase();
            const userRole = row.querySelector('.user-role').textContent.toLowerCase();
            const action = row.querySelector('.badge-action').textContent;
            const module = row.querySelector('.module-text').textContent;
            const details = row.querySelector('.details-text').textContent.toLowerCase();

            const matchesSearch = !searchTerm ||
                userName.includes(searchTerm) ||
                userRole.includes(searchTerm) ||
                action.toLowerCase().includes(searchTerm) ||
                details.includes(searchTerm);

            const matchesAction = !actionValue || action === actionValue;
            const matchesModule = !moduleValue || module === moduleValue;

            let matchesDate = true;
            if (dateValue) {
                const rowDate = new Date(timestamp);
                if (dateValue === 'today') {
                    matchesDate = rowDate >= today;
                } else if (dateValue === '7days') {
                    matchesDate = rowDate >= sevenDaysAgo;
                } else if (dateValue === '30days') {
                    matchesDate = rowDate >= thirtyDaysAgo;
                }
            }

            if (matchesSearch && matchesAction && matchesModule && matchesDate) {
                row.style.display = '';
                visibleCount++;
            } else {
                row.style.display = 'none';
            }
        });

        tableInfo.textContent = `Showing ${visibleCount} of ${rows.length} entries`;

        if (hasActiveFilters) {
            loadMoreBtn.style.display = visibleCount < rows.length ? '' : 'none';
        } else {
            loadMoreBtn.style.display = rows.length < 20 ? '' : 'none';
        }

        updateClearFiltersButton(hasActiveFilters);
    }

    function updateClearFiltersButton(hasActiveFilters) {
        let clearBtn = document.getElementById('clearFiltersBtn');
        if (hasActiveFilters && !clearBtn) {
            clearBtn = document.createElement('button');
            clearBtn.id = 'clearFiltersBtn';
            clearBtn.className = 'btn-clear-filters visible';
            clearBtn.innerHTML = `
                <svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
                Clear Filters
            `;
            clearBtn.addEventListener('click', clearAllFilters);
            document.querySelector('.filter-left').appendChild(clearBtn);
        } else if (!hasActiveFilters && clearBtn) {
            clearBtn.remove();
        }
    }

    function clearAllFilters() {
        searchInput.value = '';
        actionFilter.value = '';
        moduleFilter.value = '';
        dateFilter.value = '';

        document.querySelectorAll('.badge-action.active-filter').forEach(badge => {
            badge.classList.remove('active-filter');
        });

        filterTable();
        showToast('Filters cleared');
    }

    searchInput.addEventListener('input', debounce(filterTable, 300));
    actionFilter.addEventListener('change', filterTable);
    moduleFilter.addEventListener('change', filterTable);
    dateFilter.addEventListener('change', filterTable);

    function debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    // Load More Records
    if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', function() {
            if (loadedCount >= additionalLogs.length) {
                this.textContent = 'No More Records';
                this.disabled = true;
                return;
            }

            this.textContent = 'Loading...';
            this.disabled = true;

            setTimeout(() => {
                const end = Math.min(loadedCount + batchSize, additionalLogs.length);

                for (let i = loadedCount; i < end; i++) {
                    const log = additionalLogs[i];
                    const row = document.createElement('tr');
                    row.style.opacity = '0';
                    row.innerHTML = `
                        <td class="col-timestamp"><span class="timestamp">${log.timestamp}</span></td>
                        <td class="col-user">
                            <div class="user-cell">
                                <span class="user-name">${log.userName}</span>
                                <span class="user-role">${log.userRole}</span>
                            </div>
                        </td>
                        <td class="col-action"><span class="badge-action ${log.actionClass}">${log.action}</span></td>
                        <td class="col-module"><span class="module-text">${log.module}</span></td>
                        <td class="col-details"><span class="details-text">${log.details}</span></td>
                        <td class="col-ip"><span class="ip-address">${log.ip}</span></td>
                    `;
                    tableBody.appendChild(row);

                    setTimeout(() => {
                        row.style.transition = 'opacity 0.3s ease';
                        row.style.opacity = '1';
                    }, 50);
                }

                loadedCount = end;
                updateTableInfo();

                if (loadedCount >= additionalLogs.length) {
                    this.textContent = 'No More Records';
                    this.disabled = true;
                } else {
                    this.textContent = 'Load More Records';
                    this.disabled = false;
                }

                filterTable();
            }, 800);
        });
    }

    // Export CSV
    if (exportBtn) {
        exportBtn.addEventListener('click', function() {
            const rows = tableBody.querySelectorAll('tr:not([style*="display: none"])');

            if (rows.length === 0) {
                showToast('No data to export', 'error');
                return;
            }

            let csvContent = 'Timestamp,User,Role,Action,Module,Details,IP Address\n';

            rows.forEach(row => {
                const timestamp = row.querySelector('.timestamp').textContent;
                const userName = row.querySelector('.user-name').textContent;
                const userRole = row.querySelector('.user-role').textContent;
                const action = row.querySelector('.badge-action').textContent;
                const module = row.querySelector('.module-text').textContent;
                const details = row.querySelector('.details-text').textContent;
                const ip = row.querySelector('.ip-address').textContent;

                csvContent += `"${timestamp}","${userName}","${userRole}","${action}","${module}","${details}","${ip}"\n`;
            });

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', `audit-logs-${new Date().toISOString().split('T')[0]}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            showToast(`Exported ${rows.length} records successfully!`);
        });
    }

    // Row click - open modal
    tableBody.addEventListener('click', function(e) {
        if (e.target.closest('.badge-action') || e.target.closest('.ip-address')) return;

        const row = e.target.closest('tr');
        if (!row) return;

        const logData = {
            timestamp: row.querySelector('.timestamp').textContent,
            userName: row.querySelector('.user-name').textContent,
            userRole: row.querySelector('.user-role').textContent,
            action: row.querySelector('.badge-action').textContent,
            actionClass: row.querySelector('.badge-action').className,
            module: row.querySelector('.module-text').textContent,
            details: row.querySelector('.details-text').textContent,
            ip: row.querySelector('.ip-address').textContent
        };

        currentLogData = logData;
        openModal(logData);
    });

    // Action badge click - filter by that action
    tableBody.addEventListener('click', function(e) {
        const badge = e.target.closest('.badge-action');
        if (!badge) return;

        e.stopPropagation();
        const action = badge.textContent;

        if (actionFilter.value === action) {
            actionFilter.value = '';
            badge.classList.remove('active-filter');
        } else {
            actionFilter.value = action;
            document.querySelectorAll('.badge-action.active-filter').forEach(b => b.classList.remove('active-filter'));
            badge.classList.add('active-filter');
        }

        filterTable();
    });

    // IP address click - copy to clipboard
    tableBody.addEventListener('click', function(e) {
        const ipEl = e.target.closest('.ip-address');
        if (!ipEl) return;

        e.stopPropagation();
        const ip = ipEl.textContent;

        navigator.clipboard.writeText(ip).then(() => {
            const original = ipEl.textContent;
            ipEl.textContent = 'Copied!';
            ipEl.style.color = 'var(--color-primary)';
            setTimeout(() => {
                ipEl.textContent = original;
                ipEl.style.color = '';
            }, 1500);
        }).catch(() => {
            showToast('Failed to copy IP address', 'error');
        });
    });

    // Modal functions
    function openModal(logData) {
        modalBody.innerHTML = `
            <div class="modal-detail-row">
                <span class="modal-detail-label">Timestamp</span>
                <span class="modal-detail-value">${logData.timestamp}</span>
            </div>
            <div class="modal-detail-row">
                <span class="modal-detail-label">User</span>
                <span class="modal-detail-value">${logData.userName}</span>
            </div>
            <div class="modal-detail-row">
                <span class="modal-detail-label">Role</span>
                <span class="modal-detail-value">${logData.userRole}</span>
            </div>
            <div class="modal-detail-row">
                <span class="modal-detail-label">Action</span>
                <span class="modal-detail-value"><span class="badge-action ${logData.actionClass}">${logData.action}</span></span>
            </div>
            <div class="modal-detail-row">
                <span class="modal-detail-label">Module</span>
                <span class="modal-detail-value">${logData.module}</span>
            </div>
            <div class="modal-detail-row">
                <span class="modal-detail-label">Details</span>
                <span class="modal-detail-value">${logData.details}</span>
            </div>
            <div class="modal-detail-row">
                <span class="modal-detail-label">IP Address</span>
                <span class="modal-detail-value" style="font-family: monospace;">${logData.ip}</span>
            </div>
        `;

        logModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        logModal.classList.remove('active');
        document.body.style.overflow = '';
        currentLogData = null;
    }

    modalClose.addEventListener('click', closeModal);

    logModal.addEventListener('click', function(e) {
        if (e.target === logModal) closeModal();
    });

    // Copy modal details
    modalCopyBtn.addEventListener('click', function() {
        if (!currentLogData) return;

        const text = `Timestamp: ${currentLogData.timestamp}
User: ${currentLogData.userName} (${currentLogData.userRole})
Action: ${currentLogData.action}
Module: ${currentLogData.module}
Details: ${currentLogData.details}
IP Address: ${currentLogData.ip}`;

        navigator.clipboard.writeText(text).then(() => {
            const span = this.querySelector('span');
            const original = span.textContent;
            span.textContent = 'Copied!';
            setTimeout(() => { span.textContent = original; }, 1500);
        });
    });

    // Settings dropdown
    settingsBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        settingsDropdown.classList.toggle('active');
    });

    document.addEventListener('click', function(e) {
        if (!settingsDropdown.contains(e.target) && e.target !== settingsBtn) {
            settingsDropdown.classList.remove('active');
        }
    });

    // Settings: Export All
    settingsExportAll.addEventListener('click', function() {
        settingsDropdown.classList.remove('active');

        const rows = tableBody.querySelectorAll('tr');
        if (rows.length === 0) {
            showToast('No data to export', 'error');
            return;
        }

        let csvContent = 'Timestamp,User,Role,Action,Module,Details,IP Address\n';

        rows.forEach(row => {
            const timestamp = row.querySelector('.timestamp').textContent;
            const userName = row.querySelector('.user-name').textContent;
            const userRole = row.querySelector('.user-role').textContent;
            const action = row.querySelector('.badge-action').textContent;
            const module = row.querySelector('.module-text').textContent;
            const details = row.querySelector('.details-text').textContent;
            const ip = row.querySelector('.ip-address').textContent;

            csvContent += `"${timestamp}","${userName}","${userRole}","${action}","${module}","${details}","${ip}"\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.setAttribute('href', URL.createObjectURL(blob));
        link.setAttribute('download', `audit-logs-all-${new Date().toISOString().split('T')[0]}.csv`);
        link.click();

        showToast(`Exported all ${rows.length} records!`);
    });

    // Settings: Refresh
    settingsRefresh.addEventListener('click', function() {
        settingsDropdown.classList.remove('active');
        this.innerHTML = `
            <svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" style="animation: spin 1s linear infinite;">
                <polyline points="23 4 23 10 17 10"></polyline>
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            Refreshing...
        `;

        setTimeout(() => {
            clearAllFilters();
            this.innerHTML = `
                <svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="23 4 23 10 17 10"></polyline>
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
                </svg>
                Refresh Data
            `;
            showToast('Data refreshed');
        }, 1000);
    });

    // Settings: Clear Filters
    settingsClearCache.addEventListener('click', function() {
        settingsDropdown.classList.remove('active');
        clearAllFilters();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            if (logModal.classList.contains('active')) {
                closeModal();
            } else if (settingsDropdown.classList.contains('active')) {
                settingsDropdown.classList.remove('active');
            }
        }

        if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
            const activeEl = document.activeElement;
            if (activeEl.tagName !== 'INPUT' && activeEl.tagName !== 'TEXTAREA' && activeEl.tagName !== 'SELECT') {
                e.preventDefault();
                searchInput.focus();
            }
        }
    });

    // Toast notification
    function showToast(message, type = 'success') {
        const existingToast = document.querySelector('.toast');
        if (existingToast) existingToast.remove();

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <span>${message}</span>
            <button class="toast-close">&times;</button>
        `;
        document.body.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);

        toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
    }

    // Add spin animation for refresh
    const style = document.createElement('style');
    style.textContent = `@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`;
    document.head.appendChild(style);

    updateTableInfo();
});
