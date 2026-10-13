/**
 * Farmer Details Page for Supervisor
 * Dynamically loads and displays full farmer profile, supervisor relationship,
 * subscription plan, payment distribution, and crops.
 */

async function initFarmerDetails() {
    const urlParams = new URLSearchParams(window.location.search);
    const farmerIdStr = urlParams.get('id');
    const farmerId = parseInt(farmerIdStr, 10);

    if (!farmerId) {
        showError('Invalid Farmer ID', 'No valid farmer identifier was provided in the request URL.');
        return;
    }

    try {
        await loadFarmerDetails(farmerId);
    } catch (err) {
        console.error('Failed to load farmer details:', err);
        showError('Could Not Load Farmer', err.message || 'An unexpected error occurred while fetching farmer data.');
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFarmerDetails);
} else {
    initFarmerDetails();
}

async function loadFarmerDetails(farmerId) {
    const supervisorId = parseInt(localStorage.getItem('userId'), 10);

    // Fetch in parallel
    const [userRes, connectedListRes, cropsRes] = await Promise.allSettled([
        api.getUser(farmerId),
        api.getSupervisorConnectedFarmers(),
        api.getCrops(),
    ]);

    const farmerUser = userRes.status === 'fulfilled' ? userRes.value : null;
    const connectedList = connectedListRes.status === 'fulfilled' && Array.isArray(connectedListRes.value) ? connectedListRes.value : [];
    const allCrops = cropsRes.status === 'fulfilled' && Array.isArray(cropsRes.value) ? cropsRes.value : [];

    if (!farmerUser && connectedList.length === 0) {
        showError('Farmer Not Found', `No profile or supervisor allocation found for Farmer #${farmerId}.`);
        return;
    }

    // Match connected farmer item
    const connectedInfo = connectedList.find(f => Number(f.farmerId) === Number(farmerId)) || null;

    // Filter crops created by this farmer
    const farmerCrops = allCrops.filter(c => Number(c.createdBy) === Number(farmerId));

    renderDetails({ farmerUser, connectedInfo, farmerCrops, farmerId });
}

function renderDetails({ farmerUser, connectedInfo, farmerCrops, farmerId }) {
    const farmerName = farmerUser?.name || connectedInfo?.farmerName || `Farmer #${farmerId}`;
    const farmerEmail = farmerUser?.email || connectedInfo?.farmerEmail || 'N/A';
    const farmerPhone = farmerUser?.phone || connectedInfo?.farmerPhone || 'N/A';
    const profile = farmerUser?.farmerProfile || {};
    const landDetails = profile?.landDetails || profile?.farmDetails || {};

    const locationStr = profile?.location
        ? [profile.location.villageTown, profile.location.district, profile.location.state].filter(Boolean).join(', ')
        : (farmerUser?.location || connectedInfo?.farmerLocation || 'Location not specified');

    const farmerType = profile?.farmerType || landDetails?.ownershipType || connectedInfo?.farmerType || 'Standard Farmer';
    const totalAcreage = landDetails?.totalAcreage || landDetails?.area || farmerUser?.totalAcreage || 'N/A';
    const soilType = landDetails?.soilType || farmerUser?.soilType || 'Alluvial / Standard';
    const irrigationType = landDetails?.irrigationSource || landDetails?.irrigationType || 'Drip / Canal';

    // Header info
    document.getElementById('farmerHeaderName').textContent = farmerName;
    document.getElementById('farmerHeaderMeta').textContent = `Farmer ID: #${farmerId} • ${locationStr}`;

    const isPaid = connectedInfo?.paymentStatus === 'paid' || farmerUser?.paymentStatus === 'paid';
    const statusPill = document.getElementById('paymentStatusPill');
    if (statusPill) {
        statusPill.textContent = isPaid ? '✓ Access Paid' : '⏳ Payment Pending';
        statusPill.className = `status-pill ${isPaid ? 'paid' : 'pending'}`;
    }

    // Financial split
    const grossAmount = Number(connectedInfo?.grossAmount || connectedInfo?.paymentAmount || connectedInfo?.planPrice || 0);
    const supAmount = Number(connectedInfo?.supervisorAmount !== undefined ? connectedInfo.supervisorAmount : Math.round(grossAmount * 0.90 * 100) / 100);
    const orgAmount = Number(connectedInfo?.organizationAmount !== undefined ? connectedInfo.organizationAmount : Math.round(grossAmount * 0.10 * 100) / 100);
    const txnId = connectedInfo?.txnId || 'N/A (Pending confirmation)';
    const paidDate = connectedInfo?.paidAt ? new Date(connectedInfo.paidAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : (isPaid ? 'Completed' : 'Pending');

    const planTitle = connectedInfo?.planTitle || farmerUser?.activePlanTitle || 'Supervision Plan';
    const planDuration = connectedInfo?.planDuration || '3 Months';
    const planFrequency = connectedInfo?.planFrequency || 'Weekly';
    const planServices = Array.isArray(connectedInfo?.planServices) ? connectedInfo.planServices : ['Soil Analysis', 'Crop Planning', 'Advisory Visits'];

    const content = document.getElementById('detailsContent');
    content.innerHTML = `
        <div class="details-grid">
            <!-- Left Column: Profile & Crops -->
            <div class="details-col">
                <!-- Farmer Profile Card -->
                <div class="card detail-card">
                    <div class="card-header">
                        <div class="card-title-group">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                            <h2>Farmer Profile</h2>
                        </div>
                        <span class="badge-type">${escapeHtml(farmerType)}</span>
                    </div>
                    <div class="card-body">
                        <div class="info-table">
                            <div class="info-row">
                                <span class="info-label">Full Name</span>
                                <span class="info-value font-bold">${escapeHtml(farmerName)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Farmer ID</span>
                                <span class="info-value">#${farmerId}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Phone</span>
                                <span class="info-value">${escapeHtml(farmerPhone)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Email</span>
                                <span class="info-value">${escapeHtml(farmerEmail)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Location</span>
                                <span class="info-value">${escapeHtml(locationStr)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Farm Size</span>
                                <span class="info-value">${escapeHtml(String(totalAcreage))} Acres</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Soil Type</span>
                                <span class="info-value">${escapeHtml(soilType)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Irrigation</span>
                                <span class="info-value">${escapeHtml(irrigationType)}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Crops & Crop Planning Card -->
                <div class="card detail-card">
                    <div class="card-header">
                        <div class="card-title-group">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                            <h2>Crops & Farm Planning (${farmerCrops.length})</h2>
                        </div>
                    </div>
                    <div class="card-body">
                        ${farmerCrops.length === 0 ? `
                            <div class="no-crops-msg">No active crop records registered for this farmer yet.</div>
                        ` : `
                            <div class="crops-list">
                                ${farmerCrops.map(crop => {
                                    const health = crop.health !== undefined ? crop.health : 85;
                                    return `
                                        <div class="crop-item">
                                            <div class="crop-header">
                                                <div>
                                                    <strong class="crop-name">${escapeHtml(crop.name)}</strong>
                                                    <span class="crop-variety">(${escapeHtml(crop.variety || 'Standard')})</span>
                                                </div>
                                                <span class="crop-status-badge ${crop.status || 'growing'}">${escapeHtml(crop.status || 'Growing')}</span>
                                            </div>
                                            <div class="crop-meta-grid">
                                                <div><span>Field:</span> <strong>${escapeHtml(crop.field || 'Field A')}</strong></div>
                                                <div><span>Season:</span> <strong>${escapeHtml(crop.season || 'Kharif')}</strong></div>
                                                <div><span>Area:</span> <strong>${escapeHtml(String(crop.area || 0))} Acres</strong></div>
                                                <div><span>Sowing:</span> <strong>${escapeHtml(crop.sowingDate || 'N/A')}</strong></div>
                                            </div>
                                            <div class="crop-health-row">
                                                <span>Health Score: <strong>${health}%</strong></span>
                                                <div class="health-bar"><div class="health-fill" style="width: ${health}%;"></div></div>
                                            </div>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        `}
                    </div>
                </div>
            </div>

            <!-- Right Column: Subscription & Payment Distribution -->
            <div class="details-col">
                <!-- Payment & Distribution Card (Single Source of Truth) -->
                <div class="card detail-card payment-highlight-card">
                    <div class="card-header">
                        <div class="card-title-group">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#16A34A" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
                            <h2>Payment & Financial Distribution</h2>
                        </div>
                        <span class="status-badge ${isPaid ? 'paid' : 'pending'}">${isPaid ? '✓ Paid' : '⏳ Pending'}</span>
                    </div>
                    <div class="card-body">
                        <div class="payout-summary-box">
                            <div class="payout-box-header">
                                <span>Gross Farmer Payment (100%)</span>
                                <span class="gross-amount-big">₹${grossAmount.toLocaleString('en-IN')}</span>
                            </div>
                            <div class="payout-split-grid">
                                <div class="payout-split-card supervisor-split">
                                    <div class="split-label">Supervisor Credit (90%)</div>
                                    <div class="split-amount">₹${supAmount.toLocaleString('en-IN')}</div>
                                    <div class="split-desc">Direct earnings credited to supervisor</div>
                                </div>
                                <div class="payout-split-card org-split">
                                    <div class="split-label">Organization Share (10%)</div>
                                    <div class="split-amount">₹${orgAmount.toLocaleString('en-IN')}</div>
                                    <div class="split-desc">Platform and administrative deduction</div>
                                </div>
                            </div>
                        </div>

                        <div class="info-table" style="margin-top: 16px;">
                            <div class="info-row">
                                <span class="info-label">Transaction ID</span>
                                <span class="info-value font-mono">${escapeHtml(txnId)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Payment Status</span>
                                <span class="info-value ${isPaid ? 'text-green' : 'text-amber'} font-bold">
                                    ${isPaid ? 'Completed & Verified' : 'Awaiting Payment'}
                                </span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Payment Date</span>
                                <span class="info-value">${escapeHtml(paidDate)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Currency</span>
                                <span class="info-value">INR (₹)</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Subscribed Plan Details -->
                <div class="card detail-card">
                    <div class="card-header">
                        <div class="card-title-group">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                            <h2>Subscribed Plan & Agreement</h2>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="plan-hero-box">
                            <h3 class="plan-hero-title">${escapeHtml(planTitle)}</h3>
                            <div class="plan-hero-price">₹${grossAmount.toLocaleString('en-IN')} <span>/ ${escapeHtml(planDuration)}</span></div>
                        </div>

                        <div class="info-table" style="margin-top: 14px;">
                            <div class="info-row">
                                <span class="info-label">Visit Frequency</span>
                                <span class="info-value">${escapeHtml(planFrequency)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Start Date</span>
                                <span class="info-value">${escapeHtml(connectedInfo?.startDate || 'Active')}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">End Date</span>
                                <span class="info-value">${escapeHtml(connectedInfo?.endDate || 'Open / Recurring')}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Billing Cycle</span>
                                <span class="info-value">${escapeHtml(connectedInfo?.billingCycle || 'Monthly')}</span>
                            </div>
                        </div>

                        <div class="services-subhead">Included Plan Services</div>
                        <div class="services-tag-list">
                            ${planServices.map(s => `<span class="service-pill">✓ ${escapeHtml(s)}</span>`).join('')}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function showError(title, message) {
    const content = document.getElementById('detailsContent');
    if (!content) return;
    content.innerHTML = `
        <div class="error-box">
            <div class="error-icon">⚠️</div>
            <h2>${escapeHtml(title)}</h2>
            <p>${escapeHtml(message)}</p>
            <button class="back-link-btn" onclick="window.location.href='index.html'">← Return to Plans</button>
        </div>
    `;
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
