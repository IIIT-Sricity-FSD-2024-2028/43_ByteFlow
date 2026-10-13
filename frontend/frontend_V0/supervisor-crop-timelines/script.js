/**
 * Supervisor Crop Timelines - Script
 * Lists assigned farmers' crops and lets the supervisor build/confirm timelines
 */

document.addEventListener('DOMContentLoaded', async function() {
    const supervisorId = parseInt(localStorage.getItem('userId'));

    if (!supervisorId) {
        window.location.href = '../supervisor-login/index.html';
        return;
    }

    let crops = [];
    let farmers = [];
    const farmerMap = {};

    try {
        farmers = await api.getFarmersBySupervisor(supervisorId) || [];
    } catch (error) {
        console.error('Failed to load farmers:', error);
        farmers = [];
    }

    farmers.forEach(f => { farmerMap[f.id] = f; });
    await loadCrops();

    async function loadCrops() {
        const container = document.getElementById('cropsContainer');
        try {
            crops = await api.getCrops() || [];
        } catch (error) {
            console.error('Failed to load crops:', error);
            container.innerHTML = '<div class="loading">Failed to load crops. Please try again.</div>';
            return;
        }

        updateStats();

        if (crops.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>No crops found for your assigned farmers yet.</p>
                    <p class="empty-hint">When a farmer adds a crop, it will appear here for you to build and confirm its timeline.</p>
                </div>`;
            return;
        }

        const grouped = {};
        crops.forEach(crop => {
            const key = crop.createdBy || 'unknown';
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(crop);
        });

        const farmerIds = Object.keys(grouped).sort((a, b) => {
            const nameA = (farmerMap[parseInt(a)]?.name || 'Unknown').toLowerCase();
            const nameB = (farmerMap[parseInt(b)]?.name || 'Unknown').toLowerCase();
            return nameA.localeCompare(nameB);
        });

        container.innerHTML = farmerIds.map(fid => {
            const farmerName = farmerMap[parseInt(fid)]?.name || `Farmer #${fid}`;
            const farmerCrops = grouped[fid].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
            return `
                <div class="farmer-group">
                    <div class="farmer-group-header">
                        <div class="farmer-avatar">${farmerName.charAt(0).toUpperCase()}</div>
                        <div>
                            <h3 class="farmer-name">${farmerName}</h3>
                            <span class="farmer-crop-count">${farmerCrops.length} crop${farmerCrops.length > 1 ? 's' : ''}</span>
                        </div>
                    </div>
                    <div class="crop-grid">
                        ${farmerCrops.map(crop => renderCropCard(crop)).join('')}
                    </div>
                </div>`;
        }).join('');
    }

    function renderCropCard(crop) {
        const confirmed = crop.timelineStatus === 'confirmed';
        const requested = crop.timelineStatus === 'requested';
        const hasTimeline = Array.isArray(crop.timeline) && crop.timeline.length > 0;
        const actionLabel = hasTimeline ? 'Edit Timeline' : 'Assign Timeline';
        const statusBadgeClass = confirmed ? 'badge-confirmed' : (requested ? 'badge-requested' : 'badge-pending');
        const statusBadgeText = confirmed ? 'Confirmed' : (requested ? 'Requested' : 'Pending');
        const budget = crop.estimatedBudget ? `₹${Number(crop.estimatedBudget).toLocaleString()}` : null;
        return `
            <div class="crop-card ${requested ? 'crop-card-requested' : ''}">
                <div class="crop-card-top">
                    <div class="crop-card-icon">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M12 22c-4-3-8-7-8-12a8 8 0 0116 0c0 5-4 9-8 12z"/>
                            <circle cx="12" cy="10" r="3"/>
                        </svg>
                    </div>
                    <div class="crop-card-title">
                        <h4>${escapeHtml(crop.name || crop.cropName || 'Unnamed Crop')}</h4>
                        <span class="crop-variety">${crop.variety ? escapeHtml(crop.variety) : ''}</span>
                    </div>
                    <span class="status-badge ${statusBadgeClass}">
                        ${statusBadgeText}
                    </span>
                </div>
                <div class="crop-card-meta">
                    <span>Season: ${crop.season || 'N/A'}</span>
                    <span>Sowing: ${crop.sowingDate || crop.plantingDate || 'N/A'}</span>
                    <span>Area: ${crop.area || 0} ${crop.areaUnit || 'acres'}</span>
                    ${crop.field ? `<span>Field: ${escapeHtml(crop.field)}</span>` : ''}
                    ${crop.irrigationType ? `<span>Irrigation: ${escapeHtml(crop.irrigationType)}</span>` : ''}
                    ${crop.soilType ? `<span>Soil: ${escapeHtml(crop.soilType)}</span>` : ''}
                    ${budget ? `<span>Budget: ${budget}</span>` : ''}
                    ${crop.expectedYield ? `<span>Exp. Yield: ${crop.expectedYield} qtl</span>` : ''}
                    ${crop.harvestDate ? `<span>Harvest: ${crop.harvestDate}</span>` : ''}
                </div>
                ${requested ? '<div class="crop-request-note">Activity timeline requested by the farmer — review the crop plan, assign a timeline, and send it to the farmer.</div>' : ''}
                ${crop.notes ? `<div class="crop-notes"><span class="crop-notes-label">Farmer notes:</span> ${escapeHtml(crop.notes)}</div>` : ''}
                <div class="crop-card-footer">
                    <span class="crop-events-count">${hasTimeline ? crop.timeline.length + ' timeline events' : 'No timeline yet'}</span>
                    <div class="crop-card-actions">
                        <button class="btn-view" onclick="openView(${crop.id}, '${escapeHtml(crop.name || crop.cropName || 'Unnamed Crop')}')">View</button>
                        <button class="btn-build" onclick="openEditor(${crop.id})">${actionLabel}</button>
                    </div>
                </div>
            </div>`;
    }

    function updateStats() {
        const total = crops.length;
        const pending = crops.filter(c => c.timelineStatus !== 'confirmed').length;
        const confirmed = total - pending;
        document.getElementById('stat-total-crops').textContent = total;
        document.getElementById('stat-pending-timelines').textContent = pending;
        document.getElementById('stat-confirmed-timelines').textContent = confirmed;
    }

    // ---------- Timeline Editor ----------

    let editingCrop = null;
    let editingCropId = null;
    let eventRows = [];
    let idCounter = 1;

    const modal = document.getElementById('timelineModal');
    const viewModal = document.getElementById('viewModal');

    document.getElementById('closeModal').addEventListener('click', closeEditor);
    document.getElementById('cancelBtn').addEventListener('click', closeEditor);
    document.getElementById('addEventBtn').addEventListener('click', () => addEventRow());
    document.getElementById('suggestBtn').addEventListener('click', () => {
        if (editingCrop) {
            eventRows = buildSuggestedTimeline(editingCrop);
            renderEventRows();
            showToast('Standard timeline suggested. Adjust dates and confirm.', 'success');
        }
    });
    document.getElementById('saveDraftBtn').addEventListener('click', () => saveTimeline(false));
    document.getElementById('confirmBtn').addEventListener('click', () => saveTimeline(true));

    document.getElementById('closeViewModal').addEventListener('click', closeView);
    document.getElementById('closeViewBtn').addEventListener('click', closeView);

    window.openEditor = async function(cropId) {
        editingCropId = cropId;
        editingCrop = crops.find(c => c.id === cropId) || null;
        if (!editingCrop) {
            try {
                editingCrop = await api.getCrop(cropId);
            } catch (e) {
                showToast('Could not load crop', 'error');
                return;
            }
        }

        document.getElementById('modalTitle').textContent =
            `${editingCrop.name || editingCrop.cropName || 'Crop'} - Timeline`;

        const budget = editingCrop.estimatedBudget ? `₹${Number(editingCrop.estimatedBudget).toLocaleString()}` : 'N/A';

        document.getElementById('cropSummary').innerHTML = `
            <div class="summary-item"><span class="summary-label">Crop</span><span class="summary-value">${escapeHtml(editingCrop.name || editingCrop.cropName || 'N/A')}</span></div>
            <div class="summary-item"><span class="summary-label">Variety</span><span class="summary-value">${escapeHtml(editingCrop.variety || 'N/A')}</span></div>
            <div class="summary-item"><span class="summary-label">Sowing Date</span><span class="summary-value">${editingCrop.sowingDate || editingCrop.plantingDate || 'N/A'}</span></div>
            <div class="summary-item"><span class="summary-label">Season</span><span class="summary-value">${escapeHtml(editingCrop.season || 'N/A')}</span></div>
            <div class="summary-item"><span class="summary-label">Area</span><span class="summary-value">${editingCrop.area || 0} ${editingCrop.areaUnit || 'acres'}</span></div>
            <div class="summary-item"><span class="summary-label">Harvest</span><span class="summary-value">${editingCrop.harvestDate || 'N/A'}</span></div>
            <div class="summary-item"><span class="summary-label">Irrigation</span><span class="summary-value">${escapeHtml(editingCrop.irrigationType || 'N/A')}</span></div>
            <div class="summary-item"><span class="summary-label">Soil</span><span class="summary-value">${escapeHtml(editingCrop.soilType || 'N/A')}</span></div>
            <div class="summary-item"><span class="summary-label">Budget</span><span class="summary-value">${budget}</span></div>
            <div class="summary-item"><span class="summary-label">Exp. Yield</span><span class="summary-value">${editingCrop.expectedYield ? editingCrop.expectedYield + ' qtl' : 'N/A'}</span></div>
            ${editingCrop.notes ? `<div class="summary-item summary-full"><span class="summary-label">Farmer Notes</span><span class="summary-value">${escapeHtml(editingCrop.notes)}</span></div>` : ''}
        `;

        let existing = [];
        if (Array.isArray(editingCrop.timeline)) {
            existing = editingCrop.timeline.map(e => ({ ...e }));
        }
        eventRows = existing.length ? existing : [];
        idCounter = eventRows.length + 1;
        renderEventRows();

        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    };

    function renderEventRows() {
        const list = document.getElementById('eventsList');
        if (eventRows.length === 0) {
            list.innerHTML = '<div class="events-empty">No events yet. Add an event or use "Suggest Standard Timeline".</div>';
            return;
        }
        list.innerHTML = eventRows.map((event, index) => `
            <div class="event-row" data-index="${index}">
                <div class="event-row-head">
                    <span class="event-num">${index + 1}</span>
                    <select class="event-type" onchange="updateEventField(${index}, 'type', this.value)">
                        ${eventTypes.map(t => `<option value="${t.value}" ${event.type === t.value ? 'selected' : ''}>${t.label}</option>`).join('')}
                    </select>
                    <input class="event-title" type="text" placeholder="Event title" value="${escapeAttr(event.title)}" oninput="updateEventField(${index}, 'title', this.value)">
                    <input class="event-date" type="date" value="${escapeAttr(event.date || '')}" onchange="updateEventField(${index}, 'date', this.value)">
                    <button class="event-remove" title="Remove event" onclick="removeEventRow(${index})">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
                <textarea class="event-desc" rows="2" placeholder="Short description / instructions for this activity" oninput="updateEventField(${index}, 'description', this.value)">${escapeHtml(event.description || '')}</textarea>
            </div>
        `).join('');
    }

    window.updateEventField = function(index, field, value) {
        if (eventRows[index]) {
            eventRows[index][field] = value;
        }
    };

    window.removeEventRow = function(index) {
        eventRows.splice(index, 1);
        renderEventRows();
    };

    function addEventRow() {
        eventRows.push({
            id: 'evt_' + (idCounter++),
            type: 'irrigation',
            title: 'New Activity',
            date: '',
            description: '',
            status: 'pending'
        });
        renderEventRows();
    }

    function buildSuggestedTimeline(crop) {
        const base = crop.sowingDate || crop.plantingDate || new Date().toISOString().split('T')[0];
        const baseDate = new Date(base);
        const addDays = (n) => {
            const d = new Date(baseDate);
            d.setDate(d.getDate() + n);
            return d.toISOString().split('T')[0];
        };
        const harvest = crop.harvestDate || addDays(90);
        const templates = [
            { type: 'sowing', title: 'Sowing / Planting', date: base, description: 'Sow seeds / plant seedlings in the prepared field.' },
            { type: 'irrigation', title: 'First Irrigation', date: addDays(15), description: 'Provide first irrigation to ensure good germination.' },
            { type: 'fertilizing', title: 'Fertilizer Application 1', date: addDays(20), description: 'Apply basal dose of fertilizer as per crop requirement.' },
            { type: 'weeding', title: 'Weeding', date: addDays(30), description: 'Remove weeds to reduce competition for water and nutrients.' },
            { type: 'irrigation', title: 'Second Irrigation', date: addDays(40), description: 'Maintain soil moisture during the critical growth stage.' },
            { type: 'pest-control', title: 'Pest Control', date: addDays(50), description: 'Monitor for pests and apply control measures if required.' },
            { type: 'fertilizing', title: 'Fertilizer Application 2', date: addDays(60), description: 'Apply top dressing at flowering / fruiting stage.' },
            { type: 'irrigation', title: 'Third Irrigation', date: addDays(75), description: 'Give final irrigation before maturity.' },
            { type: 'harvesting', title: 'Harvesting', date: harvest, description: 'Harvest the crop at maturity.' }
        ];
        return templates.map(e => ({
            id: 'evt_' + (idCounter++) + '_' + Math.random().toString(36).slice(2, 7),
            ...e,
            status: 'pending'
        }));
    }

    function collectEvents() {
        return eventRows
            .filter(e => e.title && e.title.trim() && e.date)
            .map(e => ({
                id: e.id || 'evt_' + (idCounter++),
                type: e.type || 'irrigation',
                title: e.title.trim(),
                date: e.date,
                description: e.description || '',
                status: e.status || 'pending'
            }));
    }

    async function saveTimeline(confirm) {
        const events = collectEvents();
        if (events.length === 0) {
            showToast('Please add at least one event with a title and date.', 'error');
            return;
        }

        const confirmBtn = document.getElementById('confirmBtn');
        const saveBtn = document.getElementById('saveDraftBtn');
        confirmBtn.disabled = true;
        saveBtn.disabled = true;

        try {
            if (confirm) {
                await api.confirmCropTimeline(editingCropId, events);
                showToast('Timeline assigned and sent to the farmer!', 'success');
            } else {
                await api.saveCropTimeline(editingCropId, events);
                showToast('Timeline draft saved.', 'success');
            }
            closeEditor();
            await loadCrops();
        } catch (error) {
            console.error('Failed to save timeline:', error);
            showToast(error.message || 'Failed to save timeline. Please try again.', 'error');
        } finally {
            confirmBtn.disabled = false;
            saveBtn.disabled = false;
        }
    }

    function closeEditor() {
        modal.classList.remove('active');
        document.body.style.overflow = '';
        editingCrop = null;
        editingCropId = null;
        eventRows = [];
    }

    // ---------- Timeline View ----------

    window.openView = async function(cropId, cropName) {
        try {
            const timelineData = await api.getCropTimeline(cropId);
            const events = timelineData.timeline || [];
            const confirmed = timelineData.timelineStatus === 'confirmed';
            const requested = timelineData.timelineStatus === 'requested';

            document.getElementById('viewModalTitle').textContent = `${cropName} - Timeline`;

            const today = new Date().toISOString().split('T')[0];
            const eventsHtml = events.length ? events.map(e => {
                const status = e.status === 'completed' || (e.date && e.date < today) ? 'completed' : 'upcoming';
                return `
                    <div class="view-event">
                        <div class="view-event-dot ${status}"></div>
                        <div class="view-event-body">
                            <div class="view-event-head">
                                <span class="view-event-title">${escapeHtml(e.title)}</span>
                                <span class="view-event-date">${e.date || 'N/A'}</span>
                            </div>
                            <span class="view-event-status ${status}">${status === 'completed' ? 'Completed' : 'Upcoming'}</span>
                            ${e.description ? `<p class="view-event-desc">${escapeHtml(e.description)}</p>` : ''}
                        </div>
                    </div>`;
            }).join('') : '<div class="events-empty">No events in this timeline yet.</div>';

            document.getElementById('viewTimeline').innerHTML = `
                <div class="view-banner ${confirmed ? 'banner-confirmed' : 'banner-pending'}">
                    ${confirmed
                        ? 'Status: Confirmed' + (timelineData.timelineConfirmedAt ? ' on ' + formatDate(timelineData.timelineConfirmedAt) : '')
                        : requested
                            ? 'Status: Activity timeline requested by the farmer — pending your confirmation'
                            : 'Status: Pending confirmation'}
                </div>
                <div class="view-events-list">${eventsHtml}</div>`;

            viewModal.classList.add('active');
            document.body.style.overflow = 'hidden';
        } catch (error) {
            console.error('Failed to load timeline:', error);
            showToast(error.message || 'Failed to load timeline', 'error');
        }
    };

    function closeView() {
        viewModal.classList.remove('active');
        document.body.style.overflow = '';
    }

    // ---------- Helpers ----------

    const eventTypes = [
        { value: 'sowing', label: 'Sowing' },
        { value: 'irrigation', label: 'Irrigation' },
        { value: 'weeding', label: 'Weeding' },
        { value: 'fertilizing', label: 'Fertilizing' },
        { value: 'pest-control', label: 'Pest Control' },
        { value: 'harvesting', label: 'Harvesting' },
        { value: 'other', label: 'Other' }
    ];

    function escapeHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function escapeAttr(str) {
        return escapeHtml(str);
    }

    function formatDate(dateStr) {
        if (!dateStr) return 'N/A';
        try {
            return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        } catch (e) {
            return dateStr;
        }
    }

    api.on('crops:change', () => loadCrops());
});
