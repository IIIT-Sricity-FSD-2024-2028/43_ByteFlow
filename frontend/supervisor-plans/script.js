/**
 * Supervisor Plans Page
 * Shows all service plans with full details and farmer allocation per plan
 */

let supervisorId = null;
let plans = [];
let supervisions = [];

document.addEventListener('DOMContentLoaded', async function() {
    supervisorId = parseInt(localStorage.getItem('userId'));
    if (!supervisorId) {
        window.location.href = '../global/index.html';
        return;
    }

    await Promise.all([loadPlans(), loadSupervisions()]);
    renderAll();
});

async function loadPlans() {
    try {
        plans = await api.getSupervisorPlans(supervisorId);
    } catch (error) {
        console.error('Failed to load plans:', error);
        plans = [];
    }
}

async function loadSupervisions() {
    try {
        const res = await api.getMySupervisorSupervisions();
        const raw = Array.isArray(res) ? res : (res?.supervisions || []);
        supervisions = raw;
    } catch (error) {
        console.error('Failed to load supervisions:', error);
        supervisions = [];
    }
}

function renderAll() {
    renderCapacityBar();
    renderPlanCards();
    renderFarmersPerPlan();
}

function renderCapacityBar() {
    const totalFarmers = supervisions.filter(s => s.status === 'accepted').length;
    const maxCapacity = 9;
    const pct = Math.min(100, Math.round((totalFarmers / maxCapacity) * 100));

    const badge = document.getElementById('totalFarmersCount');
    if (badge) badge.textContent = `${totalFarmers} / ${maxCapacity} Farmers`;

    const fill = document.getElementById('capacityBarFill');
    const stats = document.getElementById('capacityBarStats');

    if (fill) {
        fill.style.width = `${pct}%`;
        if (pct >= 100) fill.className = 'capacity-bar-fill full';
        else if (pct >= 70) fill.className = 'capacity-bar-fill warning';
        else fill.className = 'capacity-bar-fill';
    }

    if (stats) {
        stats.textContent = `${totalFarmers} of ${maxCapacity} farmer slots used (${pct}% capacity)`;
    }
}

function renderPlanCards() {
    const container = document.getElementById('plansGrid');
    if (!container) return;

    if (!plans || plans.length === 0) {
        container.innerHTML = '<div class="no-data">No service plans configured.</div>';
        return;
    }

    container.innerHTML = plans.map((plan, index) => {
        const services = Array.isArray(plan.services) ? plan.services : [];
        const crops = Array.isArray(plan.targetCrops) ? plan.targetCrops : [];
        const currentFarmers = Number(plan.currentFarmers) || 0;
        const capacity = Number(plan.capacity) || 3;
        const isFull = Boolean(plan.isFull);
        const availSlots = plan.availableSlots !== undefined
            ? plan.availableSlots
            : Math.max(0, capacity - currentFarmers);
        const pct = capacity > 0 ? Math.round((currentFarmers / capacity) * 100) : 0;

        // Determine plan tier class
        const planTitleLower = (plan.title || '').toLowerCase();
        let tierClass = 'plan-standard';
        let tierLabel = 'Standard';
        if (planTitleLower.includes('premium')) {
            tierClass = 'plan-premium';
            tierLabel = 'Premium';
        } else if (planTitleLower.includes('advanced')) {
            tierClass = 'plan-advanced';
            tierLabel = 'Advanced';
        } else if (planTitleLower.includes('standard')) {
            tierClass = 'plan-standard';
            tierLabel = 'Standard';
        }

        return `
            <div class="plan-card ${tierClass}">
                <div class="plan-header">
                    <div>
                        <h2 class="plan-name">${escapeHtml(plan.title)}</h2>
                        <span style="font-size:12px; font-weight:600; color:#64748B; text-transform:uppercase; letter-spacing:0.5px;">${tierLabel} Plan</span>
                    </div>
                    <div class="plan-price">
                        <div class="amount">₹${plan.price}</div>
                        <div class="period">/ ${escapeHtml(plan.duration || '3 Months')}</div>
                    </div>
                </div>

                <p class="plan-description">${escapeHtml(plan.description)}</p>

                <div class="plan-section-label">Included Services</div>
                <div class="services-list">
                    ${services.map(s => `<span class="service-tag">✓ ${escapeHtml(s)}</span>`).join('')}
                </div>

                <div class="plan-section-label">Plan Details</div>
                <div class="plan-info-grid">
                    <div class="plan-info-item">
                        <div class="label">Frequency</div>
                        <div class="value">${escapeHtml(plan.frequency || 'Weekly')}</div>
                    </div>
                    <div class="plan-info-item">
                        <div class="label">Duration</div>
                        <div class="value">${escapeHtml(plan.duration || '3 Months')}</div>
                    </div>
                    <div class="plan-info-item" style="grid-column: 1 / -1;">
                        <div class="label">Suitable Crops</div>
                        <div class="value">${crops.length > 0 ? crops.map(c => escapeHtml(c)).join(', ') : 'All crops'}</div>
                    </div>
                    ${plan.limitations ? `
                    <div class="plan-info-item" style="grid-column: 1 / -1;">
                        <div class="label">Limitations</div>
                        <div class="value">${escapeHtml(plan.limitations)}</div>
                    </div>` : ''}
                </div>

                <div class="plan-capacity">
                    <div class="plan-capacity-header">
                        <span class="plan-capacity-text">Farmer Allocation</span>
                        <span class="plan-capacity-badge ${isFull ? 'full' : 'available'}">
                            ${isFull ? '🔴 Full' : `🟢 ${availSlots} Slot${availSlots !== 1 ? 's' : ''} Open`}
                        </span>
                    </div>
                    <div class="plan-capacity-bar">
                        <div class="plan-capacity-fill ${isFull ? 'full' : ''}" style="width: ${pct}%;"></div>
                    </div>
                    <div class="plan-capacity-footer">
                        <span>${currentFarmers} of ${capacity} farmers assigned</span>
                        <span>${pct}% filled</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function renderFarmersPerPlan() {
    const section = document.getElementById('farmersPerPlanSection');
    const grid = document.getElementById('farmersPerPlanGrid');
    if (!section || !grid) return;

    const acceptedSupervisions = supervisions.filter(s => s.status === 'accepted');

    if (acceptedSupervisions.length === 0) {
        section.style.display = 'none';
        return;
    }

    section.style.display = 'block';

    // Group farmers by plan
    const planGroups = {};
    plans.forEach(plan => {
        planGroups[plan.id] = {
            title: plan.title,
            farmers: []
        };
    });

    acceptedSupervisions.forEach(s => {
        const planId = s.planId;
        const snap = s.planSnapshot || {};
        const planTitle = snap.title || 'Unknown Plan';

        if (planGroups[planId]) {
            planGroups[planId].farmers.push(s);
        } else {
            // Plan not in the plans list — add it dynamically
            if (!planGroups[planId]) {
                planGroups[planId] = { title: planTitle, farmers: [] };
            }
            planGroups[planId].farmers.push(s);
        }
    });

    // Render each plan group
    grid.innerHTML = Object.entries(planGroups).map(([planId, group]) => {
        if (group.farmers.length === 0) {
            return `
                <div class="farmer-plan-group">
                    <div class="farmer-plan-group-header">
                        <span class="farmer-plan-group-name">${escapeHtml(group.title)}</span>
                        <span class="farmer-plan-group-count">0 Farmers</span>
                    </div>
                    <div class="no-farmers-msg">No farmers assigned to this plan yet.</div>
                </div>
            `;
        }

        return `
            <div class="farmer-plan-group">
                <div class="farmer-plan-group-header">
                    <span class="farmer-plan-group-name">${escapeHtml(group.title)}</span>
                    <span class="farmer-plan-group-count">${group.farmers.length} Farmer${group.farmers.length !== 1 ? 's' : ''}</span>
                </div>
                <div class="farmer-list">
                    ${group.farmers.map(s => {
                        const avatarInitial = (s.farmerName || 'F').charAt(0).toUpperCase();
                        return `
                            <div class="farmer-item">
                                <div class="farmer-item-left">
                                    <div class="farmer-avatar">${avatarInitial}</div>
                                    <div>
                                        <div class="farmer-name">${escapeHtml(s.farmerName || 'Unknown')}</div>
                                        <div class="farmer-email">${escapeHtml(s.farmerEmail || '')}</div>
                                    </div>
                                </div>
                                <span class="farmer-status active">Active</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }).join('');
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
