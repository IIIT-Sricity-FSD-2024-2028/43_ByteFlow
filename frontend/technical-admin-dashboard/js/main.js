let allErrors = [];
let currentStatusTab = 'all';
let activeErrorId = null;

document.addEventListener('DOMContentLoaded', function() {
    const userName = localStorage.getItem('userName') || 'Technical Admin';
    const avatar = document.getElementById('headerAvatar');
    const nameEl = document.getElementById('headerUserName');

    if (avatar) {
        const initials = userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        avatar.textContent = initials;
    }
    if (nameEl) nameEl.textContent = userName;

    loadStats();
    loadErrors();
});

function handleLogout() {
    localStorage.clear();
    window.location.href = '../global/index.html';
}

async function loadStats() {
    try {
        const data = await api.request('/technical-errors/stats');
        const stats = data.data || data;

        document.getElementById('total-errors').textContent = stats.total || 0;
        document.getElementById('open-errors').textContent = stats.open || 0;
        document.getElementById('resolved-errors').textContent = stats.resolved || 0;
        document.getElementById('critical-errors').textContent = stats.criticalHigh || 0;

        document.getElementById('total-errors-footer').textContent = `${stats.open || 0} open, ${stats.resolved || 0} resolved`;
        document.getElementById('open-errors-footer').textContent = 'Requires attention';
        document.getElementById('resolved-errors-footer').textContent = 'No action needed';
        document.getElementById('critical-errors-footer').textContent = 'Immediate review recommended';
    } catch (err) {
        console.error('Failed to load stats:', err);
    }
}

async function loadErrors() {
    try {
        const data = await api.request('/technical-errors');
        allErrors = data.data || data || [];
        renderErrors(allErrors);
        updateBadges();
    } catch (err) {
        console.error('Failed to load errors:', err);
        document.getElementById('errorsTableBody').innerHTML =
            '<tr><td colspan="8" style="text-align:center; padding:32px; color:var(--color-danger-text);">Failed to load errors</td></tr>';
    }
}

function renderErrors(errors) {
    const tbody = document.getElementById('errorsTableBody');
    const empty = document.getElementById('errorsEmpty');

    if (!errors || errors.length === 0) {
        tbody.innerHTML = '';
        empty.style.display = 'block';
        return;
    }

    empty.style.display = 'none';

    const sorted = [...errors].sort((a, b) => {
        const da = new Date(a.timestamp || a.createdAt);
        const db = new Date(b.timestamp || b.createdAt);
        return db - da;
    });

    tbody.innerHTML = sorted.map(err => {
        const ts = new Date(err.timestamp || err.createdAt);
        const timeStr = ts.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        const notesCount = (err.adminNotes || []).length;

        return `<tr>
            <td style="font-weight:600; color:var(--color-text-secondary);">#${err.id}</td>
            <td><div class="endpoint-text">${err.method || ''} ${err.endpoint || ''}</div></td>
            <td><div class="error-msg-text">${escapeHtml(err.errorMessage || '')}</div>
                ${notesCount > 0 ? `<div class="notes-count">${notesCount} note(s)</div>` : ''}
            </td>
            <td style="text-align:center;"><span style="font-family:monospace; font-weight:600; color:${err.statusCode >= 500 ? 'var(--color-danger-text)' : err.statusCode >= 400 ? 'var(--color-warning-text)' : 'var(--color-info-text)'};">${err.statusCode || '-'}</span></td>
            <td><span class="severity-badge ${err.severity}">${err.severity || '-'}</span></td>
            <td><span class="status-badge ${err.status}">${err.status || '-'}</span></td>
            <td><span class="timestamp-text">${timeStr}</span></td>
            <td style="text-align:right; white-space:nowrap;">
                <button class="btn-view" onclick="openErrorModal(${err.id})">View</button>
                ${err.status === 'OPEN' ? `<button class="btn-resolve" onclick="quickResolve(${err.id})">Resolve</button>` : ''}
            </td>
        </tr>`;
    }).join('');
}

function filterErrors() {
    const search = (document.getElementById('errorsSearchInput').value || '').toLowerCase();
    const severity = document.getElementById('errorFilterSeverity').value;

    let filtered = allErrors;

    if (currentStatusTab !== 'all') {
        filtered = filtered.filter(e => e.status === currentStatusTab);
    }

    if (severity !== 'all') {
        filtered = filtered.filter(e => e.severity === severity);
    }

    if (search) {
        filtered = filtered.filter(e =>
            (e.endpoint || '').toLowerCase().includes(search) ||
            (e.errorMessage || '').toLowerCase().includes(search) ||
            (e.errorName || '').toLowerCase().includes(search) ||
            String(e.id).includes(search)
        );
    }

    renderErrors(filtered);
}

function setErrorStatusTab(status) {
    currentStatusTab = status;
    document.querySelectorAll('.error-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.status === status);
    });
    filterErrors();
}

function updateBadges() {
    const total = allErrors.length;
    const open = allErrors.filter(e => e.status === 'OPEN').length;
    const resolved = allErrors.filter(e => e.status === 'RESOLVED').length;

    document.getElementById('ebadge-all').textContent = total;
    document.getElementById('ebadge-open').textContent = open;
    document.getElementById('ebadge-resolved').textContent = resolved;
    document.getElementById('errorsBadge').textContent = `${total} total`;
}

function openErrorModal(id) {
    const error = allErrors.find(e => e.id === id);
    if (!error) return;

    activeErrorId = id;

    document.getElementById('modalErrorTitle').textContent = `Error #${error.id}`;
    document.getElementById('modalErrorSubtitle').textContent = `${error.method || ''} ${error.endpoint || ''}`;

    const body = document.getElementById('modalErrorBody');
    const notesHtml = (error.adminNotes || []).map(n => {
        const t = new Date(n.addedAt);
        return `<div style="padding:8px; background:var(--color-bg); border-radius:6px; margin-bottom:6px;">
            <div style="font-size:12px; color:var(--color-text-secondary); margin-bottom:4px;"><strong>${escapeHtml(n.addedBy)}</strong> - ${t.toLocaleString('en-IN')}</div>
            <div style="font-size:13px; color:var(--color-text-primary);">${escapeHtml(n.note)}</div>
        </div>`;
    }).join('');

    body.innerHTML = `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:12px;">
            <div><span style="color:var(--color-text-secondary); font-size:12px;">Error ID</span><div style="font-weight:600;">#${error.id}</div></div>
            <div><span style="color:var(--color-text-secondary); font-size:12px;">Timestamp</span><div style="font-weight:600;">${new Date(error.timestamp || error.createdAt).toLocaleString('en-IN')}</div></div>
            <div><span style="color:var(--color-text-secondary); font-size:12px;">HTTP Status</span><div style="font-weight:600; color:${error.statusCode >= 500 ? 'var(--color-danger-text)' : 'var(--color-warning-text)'};">${error.statusCode}</div></div>
            <div><span style="color:var(--color-text-secondary); font-size:12px;">Severity</span><div><span class="severity-badge ${error.severity}">${error.severity}</span></div></div>
            <div><span style="color:var(--color-text-secondary); font-size:12px;">Status</span><div><span class="status-badge ${error.status}">${error.status}</span></div></div>
            <div><span style="color:var(--color-text-secondary); font-size:12px;">Error Type</span><div style="font-weight:600;">${escapeHtml(error.errorName || '-')}</div></div>
        </div>
        <div style="margin-bottom:12px;">
            <span style="color:var(--color-text-secondary); font-size:12px;">Error Message</span>
            <div style="background:var(--color-danger-bg); padding:8px; border-radius:6px; margin-top:4px; font-size:13px; color:var(--color-danger-text); word-break:break-word;">${escapeHtml(error.errorMessage || '-')}</div>
        </div>
        ${error.stack ? `<div style="margin-bottom:12px;">
            <span style="color:var(--color-text-secondary); font-size:12px;">Stack Trace</span>
            <pre style="background:var(--color-bg); padding:8px; border-radius:6px; margin-top:4px; font-size:11px; color:var(--color-text-secondary); overflow-x:auto; max-height:120px; overflow-y:auto; white-space:pre-wrap; word-break:break-all; border:1px solid var(--color-border);">${escapeHtml(error.stack)}</pre>
        </div>` : ''}
        ${notesHtml ? `<div><span style="color:var(--color-text-secondary); font-size:12px;">Admin Notes</span><div style="margin-top:6px;">${notesHtml}</div></div>` : ''}
    `;

    const resolveBtn = document.getElementById('btnResolveError');
    if (error.status === 'RESOLVED') {
        resolveBtn.style.display = 'none';
    } else {
        resolveBtn.style.display = 'inline-block';
    }

    document.getElementById('errorDetailModal').classList.add('active');
}

function closeErrorModal() {
    document.getElementById('errorDetailModal').classList.remove('active');
    activeErrorId = null;
    document.getElementById('modalAdminNoteInput').value = '';
}

async function resolveActiveError() {
    if (!activeErrorId) return;
    try {
        await api.request(`/technical-errors/${activeErrorId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'RESOLVED' })
        });
        showToast('Error marked as resolved', 'success');
        closeErrorModal();
        loadErrors();
        loadStats();
    } catch (err) {
        showToast('Failed to update error status', 'error');
    }
}

async function quickResolve(id) {
    try {
        await api.request(`/technical-errors/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'RESOLVED' })
        });
        showToast('Error marked as resolved', 'success');
        loadErrors();
        loadStats();
    } catch (err) {
        showToast('Failed to update error status', 'error');
    }
}

async function addNoteToActiveError() {
    if (!activeErrorId) return;
    const noteInput = document.getElementById('modalAdminNoteInput');
    const note = noteInput.value.trim();
    if (!note) {
        showToast('Please enter a note', 'error');
        return;
    }

    const userName = localStorage.getItem('userName') || 'Technical Admin';

    try {
        await api.request(`/technical-errors/${activeErrorId}/notes`, {
            method: 'POST',
            body: JSON.stringify({ note, addedBy: userName })
        });
        showToast('Note added', 'success');
        noteInput.value = '';
        loadErrors();
        // Re-open modal to show updated notes
        openErrorModal(activeErrorId);
    } catch (err) {
        showToast('Failed to add note', 'error');
    }
}

function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
}
