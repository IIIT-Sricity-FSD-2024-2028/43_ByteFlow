/**
 * Supervisor Plans Page
 * Shows capacity, connected farmers + subscriptions + payment distribution, and the 3 system plans.
 */

let supervisorId = null;
let plans = [];
let connectedFarmers = [];
let capacityStats = null;

document.addEventListener('DOMContentLoaded', async function() {
    supervisorId = parseInt(localStorage.getItem('userId'), 10);
    if (!supervisorId) {
        window.location.href = '../global/index.html';
        return;
    }

    await Promise.all([loadPlans(), loadConnectedFarmers()]);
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

async function loadConnectedFarmers() {
    try {
        const res = await api.getSupervisorConnectedFarmers();
        connectedFarmers = Array.isArray(res) ? res : [];
    } catch (error) {
        console.error('Failed to load connected farmers:', error);
        // Fallback to incoming supervisions if payments endpoint fails
        try {
            const rawSupervisions = await api.getMySupervisorSupervisions();
            const list = Array.isArray(rawSupervisions) ? rawSupervisions : (rawSupervisions?.supervisions || []);
            connectedFarmers = list.filter(s => s.status === 'accepted').map(s => {
                const gross = Number(s.totalPrice || s.planSnapshot?.price || 0);
                const org = Math.round(gross * 0.10 * 100) / 100;
                const sup = Math.round((gross - org) * 100) / 100;
                return {
                    farmerId: s.farmerId,
                    farmerName: s.farmerName || `Farmer #${s.farmerId}`,
                    farmerEmail: s.farmerEmail,
                    farmerPhone: s.farmerPhone,
                    farmerLocation: s.farmerLocation || 'N/A',
                    farmerType: 'Standard Farmer',
                    planTitle: s.planSnapshot?.title || 'Supervision Plan',
                    planCode: s.planCode || 'standard',
                    paymentAmount: gross,
                    grossAmount: gross,
                    supervisorAmount: sup,
                    organizationAmount: org,
                    organizationDeduction: org,
                    paymentStatus: 'paid',
                    txnId: null,
                    startDate: s.startDate || s.requestedStartDate,
                    createdAt: s.createdAt,
                };
            });
        } catch (e) {
            connectedFarmers = [];
        }
    }
}

function renderAll() {
    renderCapacityBar();
    renderConnectedFarmers();
    renderPlanCards();
}

function renderCapacityBar() {
    const totalFarmers = connectedFarmers.length;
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

function renderConnectedFarmers() {
    const container = document.getElementById('connectedFarmersList');
    const earningsPill = document.getElementById('totalEarningsPill');
    const creditedAmountElem = document.getElementById('totalCreditedAmount');
    if (!container) return;

    if (!connectedFarmers || connectedFarmers.length === 0) {
        container.innerHTML = `
            <div class="empty-farmers-state">
                <div class="empty-icon">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                        <circle cx="9" cy="7" r="4"/>
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                        <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                    </svg>
                </div>
                <h3>No Connected Farmers Yet</h3>
                <p>When farmers select your supervision plan and their requests are accepted, their profiles, subscriptions, and credited payments (90% share) will appear here.</p>
            </div>
        `;
        if (earningsPill) earningsPill.style.display = 'none';
        return;
    }

    // Calculate total earnings received by supervisor
    const totalCredited = connectedFarmers.reduce((sum, f) => {
        if (f.paymentStatus === 'paid' || f.paymentStatus === 'completed') {
            return sum + Number(f.supervisorAmount || (f.grossAmount ? f.grossAmount * 0.9 : 0));
        }
        return sum;
    }, 0);

    if (earningsPill && creditedAmountElem) {
        creditedAmountElem.textContent = `₹${totalCredited.toLocaleString('en-IN')}`;
        earningsPill.style.display = 'inline-flex';
    }

    container.innerHTML = connectedFarmers.map(farmer => {
        const avatarInitial = (farmer.farmerName || 'F').charAt(0).toUpperCase();
        const gross = Number(farmer.grossAmount || farmer.paymentAmount || 0);
        const supervisorShare = Number(farmer.supervisorAmount !== undefined ? farmer.supervisorAmount : Math.round(gross * 0.90 * 100) / 100);
        const orgShare = Number(farmer.organizationAmount !== undefined ? farmer.organizationAmount : Math.round(gross * 0.10 * 100) / 100);
        const isPaid = farmer.paymentStatus === 'paid' || farmer.paymentStatus === 'completed';
        const dateStr = farmer.paidAt || farmer.startDate || farmer.createdAt || '';
        const formattedDate = dateStr ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recent';

        return `
            <div class="connected-farmer-card" onclick="openFarmerDetails(${farmer.farmerId})" title="Click to view full farmer profile, subscription, payments & crops">
                <div class="farmer-card-main">
                    <div class="farmer-avatar-badge">${avatarInitial}</div>
                    <div class="farmer-info-col">
                        <div class="farmer-name-row">
                            <h3 class="farmer-name-text">${escapeHtml(farmer.farmerName)}</h3>
                            <span class="farmer-id-tag">ID: #${farmer.farmerId}</span>
                            <span class="farmer-type-tag">${escapeHtml(farmer.farmerType || 'Standard Farmer')}</span>
                        </div>
                        <div class="farmer-meta-row">
                            <span class="meta-item">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                                ${escapeHtml(farmer.farmerLocation || 'Location not specified')}
                            </span>
                            ${farmer.farmerPhone ? `
                            <span class="meta-item">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                                ${escapeHtml(farmer.farmerPhone)}
                            </span>` : ''}
                        </div>
                    </div>
                </div>

                <div class="farmer-plan-col">
                    <div class="col-label">Subscribed Plan</div>
                    <div class="plan-badge-title">${escapeHtml(farmer.planTitle || 'Supervision Plan')}</div>
                    <div class="col-subtext">Billing: ${escapeHtml(farmer.billingCycle || 'Monthly')}</div>
                </div>

                <div class="farmer-payment-col">
                    <div class="col-label">Payment & Distribution</div>
                    <div class="gross-amount-row">
                        <span class="gross-val">Gross: ₹${gross.toLocaleString('en-IN')}</span>
                        <span class="status-badge ${isPaid ? 'paid' : 'pending'}">${isPaid ? '✓ Paid' : '⏳ Pending'}</span>
                    </div>
                    <div class="split-pills-row">
                        <span class="supervisor-share-pill" title="90% credited to supervisor">
                            Supervisor (90%): <strong>₹${supervisorShare.toLocaleString('en-IN')}</strong>
                        </span>
                        <span class="org-share-pill" title="10% organization fee">
                            Org Fee (10%): ₹${orgShare.toLocaleString('en-IN')}
                        </span>
                    </div>
                    ${farmer.txnId ? `
                    <div class="txn-ref-text" title="Transaction ID">
                        <strong>Txn:</strong> ${escapeHtml(farmer.txnId)}
                    </div>` : ''}
                </div>

                <div class="farmer-card-arrow">
                    <span class="view-details-cta">View Details</span>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="9 18 15 12 9 6"/>
                    </svg>
                </div>
            </div>
        `;
    }).join('');
}

function openFarmerDetails(farmerId) {
    if (!farmerId) return;
    window.location.href = `farmer-details.html?id=${farmerId}`;
}

function renderPlanCards() {
    const container = document.getElementById('plansGrid');
    if (!container) return;

    if (!plans || plans.length === 0) {
        container.innerHTML = '<div class="no-data">No service plans configured.</div>';
        return;
    }

    container.innerHTML = plans.map((plan) => {
        const services = Array.isArray(plan.services) ? plan.services : [];
        const crops = Array.isArray(plan.targetCrops) ? plan.targetCrops : [];
        const currentFarmers = Number(plan.currentFarmers) || 0;
        const capacity = Number(plan.capacity) || 3;
        const isFull = Boolean(plan.isFull);
        const availSlots = plan.availableSlots !== undefined
            ? plan.availableSlots
            : Math.max(0, capacity - currentFarmers);
        const pct = capacity > 0 ? Math.round((currentFarmers / capacity) * 100) : 0;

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

        const grossPrice = Number(plan.price || 0);
        const supShare = Math.round(grossPrice * 0.90 * 100) / 100;
        const orgShare = Math.round(grossPrice * 0.10 * 100) / 100;

        return `
            <div class="plan-card ${tierClass}">
                <div class="plan-header">
                    <div>
                        <h3 class="plan-name">${escapeHtml(plan.title)}</h3>
                        <span class="plan-tier-label">${tierLabel} Plan</span>
                    </div>
                    <div class="plan-price">
                        <div class="amount">₹${grossPrice.toLocaleString('en-IN')}</div>
                        <div class="period">/ ${escapeHtml(plan.duration || '3 Months')}</div>
                    </div>
                </div>

                <div class="plan-payout-info">
                    <span>Supervisor receives (90%): <strong>₹${supShare.toLocaleString('en-IN')}</strong></span>
                    <span>Org share (10%): ₹${orgShare.toLocaleString('en-IN')}</span>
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

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
