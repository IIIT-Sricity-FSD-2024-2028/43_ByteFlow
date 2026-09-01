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
    @keyframes fadeIn { from { opacity: 0; background-color: #FEF3C7; } to { opacity: 1; background-color: transparent; } }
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

function logout() {
    localStorage.clear();
    window.location.href = '../global/index.html';
}

let allLogs = [];
let currentOffset = 0;
const PAGE_SIZE = 50;
let isLoading = false;
let hasMore = true;

function createLogRow(log) {
    const tr = document.createElement('tr');
    tr.style.animation = 'fadeIn 0.5s ease';
    tr.innerHTML = `
        <td><span class="timestamp">${formatDate(log.timestamp)}</span></td>
        <td><strong>${escapeHtml(log.action || 'N/A')}</strong></td>
        <td>${escapeHtml(log.actorEmail || 'System')}</td>
        <td>${escapeHtml(log.actorRole || 'N/A')}</td>
        <td>${log.targetType || '-'}${log.targetId ? ' #' + log.targetId : ''}</td>
        <td><span class="badge ${log.result === 'SUCCESS' ? 'active' : log.result === 'DENIED' ? 'rejected' : 'pending'}">${log.result || 'N/A'}</span></td>
    `;
    return tr;
}

function renderLogs() {
    const tbody = document.querySelector('#logsTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    allLogs.forEach(log => {
        tbody.appendChild(createLogRow(log));
    });
    
    updateLoadMoreButton();
}

function updateLoadMoreButton() {
    const loadMoreBtn = document.getElementById('loadMoreBtn');
    if (!loadMoreBtn) return;
    
    if (hasMore) {
        loadMoreBtn.style.display = 'inline-block';
        loadMoreBtn.textContent = 'Load More';
        loadMoreBtn.disabled = false;
    } else {
        loadMoreBtn.style.display = 'none';
    }
}

async function loadInitialLogs() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = `
        <div class="card">
            <div class="card-header">
                <h2 class="card-title">Audit Logs</h2>
                <div class="live-indicator">
                    <span class="live-dot"></span>
                    <span>Live</span>
                </div>
            </div>
            <div class="filters-bar">
                <input type="text" id="searchInput" class="search-input" placeholder="Search logs...">
                <select id="actionFilter" class="filter-select">
                    <option value="">All Actions</option>
                </select>
                <select id="resultFilter" class="filter-select">
                    <option value="">All Results</option>
                    <option value="SUCCESS">Success</option>
                    <option value="DENIED">Denied</option>
                    <option value="FAILED">Failed</option>
                </select>
                <button id="refreshBtn" class="btn btn-secondary">Refresh</button>
            </div>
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
                    <tbody id="logsTableBody">
                        <tr><td colspan="6" class="loading">Loading...</td></tr>
                    </tbody>
                </table>
            </div>
            <div class="table-footer">
                <span id="logCount" class="log-count">Loading...</span>
                <button id="loadMoreBtn" class="btn btn-secondary" style="display:none;">Load More</button>
            </div>
        </div>
    `;
    
    try {
        const response = await fetch(`${API_BASE}/admin/audit-logs?limit=${PAGE_SIZE}&offset=0`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to load');
        const json = await response.json();
        const data = unwrapData(json) || {};
        allLogs = data.logs || [];
        currentOffset = allLogs.length;
        hasMore = (data.total || 0) > currentOffset;
        
        populateActionFilter();
        renderLogs();
        updateLogCount();
        setupEventListeners();
        setupSocketListener();
    } catch (error) {
        console.error('Failed to load audit logs:', error);
        const tbody = document.querySelector('#logsTableBody');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Failed to load audit logs</td></tr>';
        }
    }
}

function populateActionFilter() {
    const actionFilter = document.getElementById('actionFilter');
    if (!actionFilter) return;
    
    const actions = [...new Set(allLogs.map(log => log.action).filter(Boolean))];
    actions.sort();
    
    actionFilter.innerHTML = '<option value="">All Actions</option>';
    actions.forEach(action => {
        const option = document.createElement('option');
        option.value = action;
        option.textContent = action;
        actionFilter.appendChild(option);
    });
}

function updateLogCount() {
    const countEl = document.getElementById('logCount');
    if (countEl) {
        countEl.textContent = `Showing ${allLogs.length} entries`;
    }
}

function setupEventListeners() {
    const searchInput = document.getElementById('searchInput');
    const actionFilter = document.getElementById('actionFilter');
    const resultFilter = document.getElementById('resultFilter');
    const refreshBtn = document.getElementById('refreshBtn');
    const loadMoreBtn = document.getElementById('loadMoreBtn');
    
    let searchTimeout;
    searchInput?.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(filterLogs, 300);
    });
    
    actionFilter?.addEventListener('change', filterLogs);
    resultFilter?.addEventListener('change', filterLogs);
    
    refreshBtn?.addEventListener('click', async () => {
        refreshBtn.disabled = true;
        refreshBtn.textContent = 'Refreshing...';
        allLogs = [];
        currentOffset = 0;
        hasMore = true;
        await loadInitialLogs();
        refreshBtn.textContent = 'Refresh';
        refreshBtn.disabled = false;
    });
    
    loadMoreBtn?.addEventListener('click', async () => {
        if (isLoading || !hasMore) return;
        isLoading = true;
        loadMoreBtn.textContent = 'Loading...';
        loadMoreBtn.disabled = true;
        
        try {
            const response = await fetch(`${API_BASE}/admin/audit-logs?limit=${PAGE_SIZE}&offset=${currentOffset}`, { headers: getAuthHeaders() });
            if (!response.ok) throw new Error('Failed to load more');
            const json = await response.json();
            const data = unwrapData(json) || {};
            const newLogs = data.logs || [];
            
            allLogs = [...allLogs, ...newLogs];
            currentOffset += newLogs.length;
            hasMore = currentOffset < (data.total || 0);
            
            const tbody = document.querySelector('#logsTableBody');
            newLogs.forEach(log => {
                if (tbody) tbody.appendChild(createLogRow(log));
            });
            
            updateLoadMoreButton();
            updateLogCount();
        } catch (error) {
            console.error('Failed to load more logs:', error);
        } finally {
            isLoading = false;
            loadMoreBtn.textContent = 'Load More';
            loadMoreBtn.disabled = false;
        }
    });
}

function filterLogs() {
    const searchTerm = document.getElementById('searchInput')?.value.toLowerCase() || '';
    const actionValue = document.getElementById('actionFilter')?.value || '';
    const resultValue = document.getElementById('resultFilter')?.value || '';
    
    const tbody = document.querySelector('#logsTableBody');
    if (!tbody) return;
    
    const rows = tbody.querySelectorAll('tr');
    let visibleCount = 0;
    
    rows.forEach(row => {
        const textContent = row.textContent?.toLowerCase() || '';
        const action = row.querySelector('strong')?.textContent || '';
        const badge = row.querySelector('.badge');
        const badgeText = badge?.textContent || '';
        
        const matchesSearch = !searchTerm || textContent.includes(searchTerm);
        const matchesAction = !actionValue || action === actionValue;
        const matchesResult = !resultValue || badgeText === resultValue;
        
        if (matchesSearch && matchesAction && matchesResult) {
            row.style.display = '';
            visibleCount++;
        } else {
            row.style.display = 'none';
        }
    });
    
    const countEl = document.getElementById('logCount');
    if (countEl) {
        countEl.textContent = `Showing ${visibleCount} of ${allLogs.length} entries`;
    }
}

function setupSocketListener() {
    function registerListener() {
        if (typeof api !== 'undefined' && typeof io !== 'undefined') {
            api.ensureSocketConnected().then(connected => {
                if (connected) {
                    api.registerSocket(localStorage.getItem('userRole'), localStorage.getItem('userId'));
                }
            });
            
            api.on('audit:change', (data) => {
                if (data.action === 'created' && data.data) {
                    const newLog = data.data;
                    const isAlreadyAdded = allLogs.some(log => log.id === newLog.id);
                    
                    if (!isAlreadyAdded) {
                        allLogs.unshift(newLog);
                        
                        const tbody = document.querySelector('#logsTableBody');
                        if (tbody) {
                            const firstRow = tbody.querySelector('tr');
                            const newRow = createLogRow(newLog);
                            if (firstRow && firstRow.textContent !== 'Loading...') {
                                tbody.insertBefore(newRow, firstRow);
                            }
                        }
                        
                        updateLogCount();
                        showToast('New audit log received', 'info');
                    }
                }
            });
        } else {
            setTimeout(registerListener, 100);
        }
    }
    
    registerListener();
}

document.addEventListener('DOMContentLoaded', () => {
    const userRole = localStorage.getItem('userRole');
    const allowedRoles = ['Superuser', 'Admin', 'MasterAdmin'];
    
    if (!allowedRoles.includes(userRole)) {
        window.location.href = '../global/index.html';
        return;
    }
    
    loadInitialLogs();
    
    document.getElementById('logoutBtn')?.addEventListener('click', logout);
});
