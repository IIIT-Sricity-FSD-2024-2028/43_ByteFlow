/**
 * Crop Timeline View - Script
 * Displays crop boxes and expandable timeline for each crop
 */

document.addEventListener('DOMContentLoaded', async function() {
    await loadCrops();
});

let crops = [];
let selectedCropId = null;

async function loadCrops() {
    const container = document.getElementById('cropsContainer');
    if (!container) return;

    try {
        crops = await api.getCrops() || [];
        
        if (crops.length === 0) {
            container.innerHTML = '<div class="no-crops">No crops found. <a href="../crop-planning/index.html">Add a crop</a> to get started.</div>';
            return;
        }

        container.innerHTML = crops.map(crop => `
            <div class="crop-box" data-crop-id="${crop.id}" onclick="selectCrop(${crop.id})">
                <div class="crop-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M12 22c-4-3-8-7-8-12a8 8 0 0116 0c0 5-4 9-8 12z"/>
                        <circle cx="12" cy="10" r="3"/>
                    </svg>
                </div>
                <div class="crop-name">${crop.name || crop.cropName || 'Unnamed Crop'}</div>
                <div class="crop-status">${crop.status || 'Active'}</div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Failed to load crops:', error);
        container.innerHTML = '<div class="loading">Failed to load crops. Please try again.</div>';
    }
}

function selectCrop(cropId) {
    selectedCropId = cropId;
    const crop = crops.find(c => c.id === cropId);
    if (!crop) return;

    // Update crop boxes - remove active class from all, add to selected
    document.querySelectorAll('.crop-box').forEach(box => {
        box.classList.remove('active');
        if (parseInt(box.dataset.cropId) === cropId) {
            box.classList.add('active');
        }
    });

    // Show timeline section
    const timelineSection = document.getElementById('timelineSection');
    const selectedCropTitle = document.getElementById('selectedCropTitle');
    const cropInfoBar = document.getElementById('cropInfoBar');
    
    if (timelineSection) timelineSection.style.display = 'block';
    if (selectedCropTitle) selectedCropTitle.textContent = `${crop.name || crop.cropName} - Timeline`;

    // Show crop info
    if (cropInfoBar) {
        cropInfoBar.innerHTML = `
            <div class="info-item">
                <span class="info-label">Crop Name</span>
                <span class="info-value">${crop.name || crop.cropName}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Area</span>
                <span class="info-value">${crop.area || 'N/A'}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Status</span>
                <span class="info-value">${crop.status || 'Active'}</span>
            </div>
        `;
    }

    // Show timeline confirmation status banner
    renderTimelineBanner(crop);

    // Render timeline
    renderTimeline(crop);
}

function renderTimelineBanner(crop) {
    const banner = document.getElementById('timelineBanner');
    if (!banner) return;

    const isConfirmed = crop.timelineStatus === 'confirmed';
    const isRequested = crop.timelineStatus === 'requested';
    const hasTimeline = Array.isArray(crop.timeline) && crop.timeline.length > 0;

    if (isConfirmed && hasTimeline) {
        const confirmedDate = crop.timelineConfirmedAt
            ? `on ${formatDate(crop.timelineConfirmedAt)}`
            : '';
        banner.innerHTML = `
            <div class="banner-confirmed">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span>Timeline confirmed by your supervisor ${confirmedDate}. Follow the schedule below.</span>
            </div>`;
        banner.style.display = 'block';
    } else if (isRequested) {
        banner.innerHTML = `
            <div class="banner-requested">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M12 6v6l4 2"/>
                </svg>
                <span>Activity timeline request sent to your supervisor. It will appear here once confirmed.</span>
            </div>`;
        banner.style.display = 'block';
    } else {
        banner.innerHTML = `
            <div class="banner-pending">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M12 6v6l4 2"/>
                </svg>
                <span>Your crop timeline is being prepared by your supervisor. It will appear here once confirmed.</span>
            </div>
            <button class="btn-request-timeline" onclick="requestActivityTimeline(${crop.id})">
                Request Activity Timeline
            </button>`;
        banner.style.display = 'block';
    }
}

window.requestActivityTimeline = async function(cropId) {
    const btn = document.querySelector('.btn-request-timeline');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Sending request...';
    }
    try {
        await api.requestCropTimeline(cropId);
        if (typeof showToast === 'function') {
            showToast('Activity timeline request sent to your supervisor!');
        }
        await loadCrops();
        const crop = crops.find(c => c.id === cropId);
        if (crop) selectCrop(cropId);
    } catch (error) {
        console.error('Failed to request timeline:', error);
        if (typeof showToast === 'function') {
            showToast(error.message || 'Failed to send timeline request. Please try again.', 'error');
        }
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Request Activity Timeline';
        }
    }
};

function renderTimeline(crop) {
    const container = document.getElementById('timelineContainer');
    if (!container) return;

    const today = new Date().toISOString().split('T')[0];

    // Supervisor-confirmed timeline takes priority
    const isConfirmed = crop.timelineStatus === 'confirmed';
    const storedTimeline = Array.isArray(crop.timeline) ? crop.timeline : [];

    if (isConfirmed && storedTimeline.length > 0) {
        const events = storedTimeline
            .map((event, idx) => ({
                _idx: idx,
                type: event.type || 'other',
                title: event.title || 'Activity',
                date: event.date,
                description: event.description || '',
                status: event.status === 'completed' || (event.status == null && event.date && event.date < today) ? 'completed' : 'upcoming'
            }))
            .sort((a, b) => new Date(a.date) - new Date(b.date));

        container.innerHTML = events.map(event => `
            <div class="timeline-item ${event.type} ${event.status === 'completed' ? 'completed' : ''}">
                <div class="timeline-card">
                    <div class="timeline-card-header">
                        <div class="timeline-title">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                ${getEventIcon(event.type)}
                            </svg>
                            ${event.title}
                        </div>
                        <span class="timeline-date">${formatDate(event.date)}</span>
                    </div>
                    ${event.description ? `<p class="timeline-desc">${event.description}</p>` : ''}
                    <span class="timeline-status ${event.status}">${event.status === 'completed' ? 'Completed' : 'Upcoming'}</span>
                    <div class="timeline-checkbox-wrap">
                        <input type="checkbox" id="evt-${event._idx}" ${event.status === 'completed' ? 'checked' : ''} onchange="toggleEventComplete(${crop.id}, ${event._idx}, this.checked)">
                        <label for="evt-${event._idx}">Mark as completed</label>
                    </div>
                </div>
            </div>
        `).join('');
        return;
    }

    // Build timeline events from crop data
    const events = [];

    // Sowing event
    if (crop.sowingDate || crop.plantingDate) {
        const date = crop.sowingDate || crop.plantingDate;
        events.push({
            type: 'sowing',
            title: 'Sowing/Planting',
            date: date,
            description: `Crop was sown/planted on this date.`,
            status: date < today ? 'completed' : 'upcoming'
        });
    }

    // Irrigation events
    if (crop.irrigationSchedule && Array.isArray(crop.irrigationSchedule)) {
        crop.irrigationSchedule.forEach((irr, idx) => {
            events.push({
                type: 'irrigation',
                title: `Irrigation ${idx + 1}`,
                date: irr.date || irr,
                description: irr.description || `Irrigation scheduled for the crop.`,
                status: (irr.date || irr) < today ? 'completed' : 'upcoming'
            });
        });
    } else if (crop.nextIrrigation) {
        events.push({
            type: 'irrigation',
            title: 'Next Irrigation',
            date: crop.nextIrrigation,
            description: 'Scheduled irrigation for the crop.',
            status: crop.nextIrrigation < today ? 'completed' : 'upcoming'
        });
    }

    // Weeding events
    if (crop.weedingSchedule && Array.isArray(crop.weedingSchedule)) {
        crop.weedingSchedule.forEach((weed, idx) => {
            events.push({
                type: 'weeding',
                title: `Weeding ${idx + 1}`,
                date: weed.date || weed,
                description: weed.description || `Weeding scheduled for the crop.`,
                status: (weed.date || weed) < today ? 'completed' : 'upcoming'
            });
        });
    }

    // Fertilizing events
    if (crop.fertilizingSchedule && Array.isArray(crop.fertilizingSchedule)) {
        crop.fertilizingSchedule.forEach((fert, idx) => {
            events.push({
                type: 'fertilizing',
                title: `Fertilizing ${idx + 1}`,
                date: fert.date || fert,
                description: fert.description || `Fertilizer application scheduled.`,
                status: (fert.date || fert) < today ? 'completed' : 'upcoming'
            });
        });
    }

    // Pest control events
    if (crop.pestControlSchedule && Array.isArray(crop.pestControlSchedule)) {
        crop.pestControlSchedule.forEach((pest, idx) => {
            events.push({
                type: 'pest-control',
                title: `Pest Control ${idx + 1}`,
                date: pest.date || pest,
                description: pest.description || `Pest control treatment scheduled.`,
                status: (pest.date || pest) < today ? 'completed' : 'upcoming'
            });
        });
    }

    // Harvesting event
    if (crop.harvestDate || crop.expectedHarvest) {
        const date = crop.harvestDate || crop.expectedHarvest;
        events.push({
            type: 'harvesting',
            title: 'Harvesting',
            date: date,
            description: `Expected harvest date for the crop.`,
            status: date < today ? 'completed' : 'upcoming'
        });
    }

    // Sort events by date
    events.sort((a, b) => new Date(a.date) - new Date(b.date));

    if (events.length === 0) {
        container.innerHTML = '<div class="loading">No timeline events found for this crop.</div>';
        return;
    }

    container.innerHTML = events.map((event, idx) => `
        <div class="timeline-item ${event.type} ${event.status === 'completed' ? 'completed' : ''}">
            <div class="timeline-card">
                <div class="timeline-card-header">
                    <div class="timeline-title">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            ${getEventIcon(event.type)}
                        </svg>
                        ${event.title}
                    </div>
                    <span class="timeline-date">${formatDate(event.date)}</span>
                </div>
                <p class="timeline-desc">${event.description}</p>
                <span class="timeline-status ${event.status}">${event.status === 'completed' ? 'Completed' : 'Upcoming'}</span>
                <div class="timeline-checkbox-wrap">
                    <input type="checkbox" id="evt-${idx}" ${event.status === 'completed' ? 'checked' : ''} onchange="toggleEventComplete(${crop.id}, ${idx}, this.checked)">
                    <label for="evt-${idx}">Mark as completed</label>
                </div>
            </div>
        </div>
    `).join('');
}

function getEventIcon(type) {
    const icons = {
        'sowing': '<path d="M12 22c-4-3-8-7-8-12a8 8 0 0116 0c0 5-4 9-8 12z"/><circle cx="12" cy="10" r="3"/>',
        'irrigation': '<path d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z"/>',
        'weeding': '<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
        'fertilizing': '<path d="M12 22c-4-3-8-7-8-12a8 8 0 0116 0c0 5-4 9-8 12z"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
        'pest-control': '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
        'harvesting': '<path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'
    };
    return icons[type] || icons['sowing'];
}

function formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    try {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch (e) {
        return dateStr;
    }
}

function closeTimeline() {
    const timelineSection = document.getElementById('timelineSection');
    if (timelineSection) timelineSection.style.display = 'none';
    
    // Remove active class from all crop boxes
    document.querySelectorAll('.crop-box').forEach(box => {
        box.classList.remove('active');
    });
    selectedCropId = null;
}

window.toggleEventComplete = async function(cropId, eventIdx, isChecked) {
    const crop = crops.find(c => c.id === cropId);
    if (!crop) return;

    const today = new Date().toISOString().split('T')[0];
    const isConfirmed = crop.timelineStatus === 'confirmed';
    const storedTimeline = Array.isArray(crop.timeline) ? crop.timeline : [];

    if (isConfirmed && storedTimeline.length > 0) {
        const sorted = storedTimeline
            .map((e, i) => ({ ...e, _origIdx: i }))
            .sort((a, b) => new Date(a.date) - new Date(b.date));

        const origIdx = sorted[eventIdx]._origIdx;
        storedTimeline[origIdx].status = isChecked ? 'completed' : 'pending';

        try {
            await api.updateCrop(cropId, { timeline: storedTimeline });
            crop.timeline = storedTimeline;
            if (typeof showToast === 'function') {
                showToast(isChecked ? 'Marked as completed' : 'Marked as upcoming');
            }
            renderTimeline(crop);
        } catch (err) {
            console.error('Failed to update timeline:', err);
            if (typeof showToast === 'function') {
                showToast('Failed to update status. Please try again.', 'error');
            }
        }
        return;
    }

    const events = [];
    if (crop.sowingDate || crop.plantingDate) {
        events.push({ type: 'sowing', title: 'Sowing/Planting', date: crop.sowingDate || crop.plantingDate, description: 'Crop was sown/planted on this date.' });
    }
    if (crop.irrigationSchedule && Array.isArray(crop.irrigationSchedule)) {
        crop.irrigationSchedule.forEach((irr, idx) => {
            events.push({ type: 'irrigation', title: `Irrigation ${idx + 1}`, date: irr.date || irr, description: irr.description || 'Irrigation scheduled for the crop.' });
        });
    } else if (crop.nextIrrigation) {
        events.push({ type: 'irrigation', title: 'Next Irrigation', date: crop.nextIrrigation, description: 'Scheduled irrigation for the crop.' });
    }
    if (crop.weedingSchedule && Array.isArray(crop.weedingSchedule)) {
        crop.weedingSchedule.forEach((weed, idx) => {
            events.push({ type: 'weeding', title: `Weeding ${idx + 1}`, date: weed.date || weed, description: weed.description || 'Weeding scheduled for the crop.' });
        });
    }
    if (crop.fertilizingSchedule && Array.isArray(crop.fertilizingSchedule)) {
        crop.fertilizingSchedule.forEach((fert, idx) => {
            events.push({ type: 'fertilizing', title: `Fertilizing ${idx + 1}`, date: fert.date || fert, description: fert.description || 'Fertilizer application scheduled.' });
        });
    }
    if (crop.pestControlSchedule && Array.isArray(crop.pestControlSchedule)) {
        crop.pestControlSchedule.forEach((pest, idx) => {
            events.push({ type: 'pest-control', title: `Pest Control ${idx + 1}`, date: pest.date || pest, description: pest.description || 'Pest control treatment scheduled.' });
        });
    }
    if (crop.harvestDate || crop.expectedHarvest) {
        events.push({ type: 'harvesting', title: 'Harvesting', date: crop.harvestDate || crop.expectedHarvest, description: 'Expected harvest date for the crop.' });
    }
    events.sort((a, b) => new Date(a.date) - new Date(b.date));

    if (events[eventIdx]) {
        events[eventIdx].status = isChecked ? 'completed' : 'pending';
    }

    try {
        await api.updateCrop(cropId, { timeline: events });
        crop.timeline = events;
        crop.timelineStatus = 'confirmed';
        if (typeof showToast === 'function') {
            showToast(isChecked ? 'Marked as completed' : 'Marked as upcoming');
        }
        renderTimeline(crop);
    } catch (err) {
        console.error('Failed to update timeline:', err);
        if (typeof showToast === 'function') {
            showToast('Failed to update status. Please try again.', 'error');
        }
    }
};

// Listen for crop updates
if (typeof api !== 'undefined') {
    api.on('crops:change', () => {
        loadCrops();
    });
}
