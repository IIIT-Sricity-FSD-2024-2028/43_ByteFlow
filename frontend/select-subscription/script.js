document.addEventListener('DOMContentLoaded', async () => {
    const supervisorHeaderBox = document.getElementById('supervisorHeaderBox');
    const farmSizeBanner = document.getElementById('farmSizeBanner');
    const plansSectionSubtitle = document.getElementById('plansSectionSubtitle');
    const supervisorPlansGrid = document.getElementById('supervisorPlansGrid');
    const requestBox = document.getElementById('requestBox');
    const requestedStartDateInput = document.getElementById('requestedStartDateInput');
    const requestNotesInput = document.getElementById('requestNotesInput');
    const selectedPlanSummary = document.getElementById('selectedPlanSummary');
    const selectedPlanHint = document.getElementById('selectedPlanHint');
    const submitBtn = document.getElementById('submitBtn');

    let currentSupervisor = null;
    let supervisorPlans = [];
    let selectedPackage = null;
    let selectedCycle = 'monthly';

    // Farm size config (matches farm-details landSize values)
    const FARM_SIZE_CONFIG = {
        '1-2': { label: '1-2 acres', multiplier: 1.0 },
        '2-5': { label: '2-5 acres', multiplier: 1.2 },
        '5-10': { label: '5-10 acres', multiplier: 1.5 },
        '10-50': { label: '10-50 acres', multiplier: 2.0 },
        '50+': { label: '50+ acres', multiplier: 2.5 },
    };

    // Billing cycle options
    const BILLING_CYCLES = {
        'monthly': { label: 'Monthly', months: 1, discount: 0 },
        'yearly': { label: 'Yearly', months: 12, discount: 0.10 },
        '5-years': { label: '5 Years', months: 60, discount: 0.25 },
    };

    // Read farm size from localStorage.farmDetails
    let farmSize = '1-2';
    let farmSizeMultiplier = 1;
    try {
        const farmDetails = JSON.parse(localStorage.getItem('farmDetails') || '{}');
        if (farmDetails && farmDetails.landSize && FARM_SIZE_CONFIG[farmDetails.landSize]) {
            farmSize = farmDetails.landSize;
            farmSizeMultiplier = FARM_SIZE_CONFIG[farmSize].multiplier;
        }
    } catch (error) {
        console.error('Failed to read farm details:', error);
    }

    if (requestedStartDateInput) {
        const today = new Date().toISOString().split('T')[0];
        requestedStartDateInput.value = today;
        requestedStartDateInput.min = today;
    }

    submitBtn?.addEventListener('click', submitRequest);

    function round2(n) {
        return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
    }

    function formatCurrency(n) {
        return Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
    }

    function pkgMonthlyForFarm(pkg) {
        return round2(pkg.price * farmSizeMultiplier);
    }

    function cycleMonthlyRate(pkg, cycle) {
        return round2(pkgMonthlyForFarm(pkg) * (1 - cycle.discount));
    }

    function cycleTotal(pkg, cycle) {
        return round2(cycleMonthlyRate(pkg, cycle) * cycle.months);
    }

    // Load supervisor and their 3 plans
    async function loadSupervisorAndPlans() {
        const urlParams = new URLSearchParams(window.location.search);
        let supervisorId = urlParams.get('supervisorId');

        try {
            supervisorPlansGrid.innerHTML = `
                <div class="loading-state" style="grid-column: 1 / -1; text-align: center; padding: 40px;">
                    <div class="spinner" style="width:32px; height:32px; border:3px solid #E2E8F0; border-top-color:#00A955; border-radius:50%; margin:0 auto 10px auto; animation:spin 0.8s linear infinite;"></div>
                    <p style="color:#64748B; font-size:14px;">Loading supervisor plans and slot availability...</p>
                </div>
            `;

            if (supervisorId) {
                currentSupervisor = await api.getSupervisorProfile(parseInt(supervisorId, 10));
            } else {
                // Find first verified supervisor with open slots
                const supervisors = await api.discoverSupervisors({});
                const availableSup = supervisors.find(s => !s.isFullyBooked) || supervisors[0];
                if (availableSup) {
                    currentSupervisor = availableSup;
                    supervisorId = availableSup.id;
                }
            }

            if (!currentSupervisor) {
                supervisorPlansGrid.innerHTML = `
                    <div class="no-data" style="grid-column: 1 / -1; text-align: center; padding: 40px;">
                        <p style="color:#EF4444; font-weight:700;">No verified supervisor found.</p>
                        <button onclick="window.location.href='../find-supervisors/index.html'" style="margin-top:10px; padding:8px 16px; background:#00A955; color:white; border:none; border-radius:8px; cursor:pointer;">
                            Browse Supervisors
                        </button>
                    </div>
                `;
                return;
            }

            // Get plans (up to 3 plan categories)
            supervisorPlans = currentSupervisor.plans || [];
            if (supervisorPlans.length === 0) {
                const fetchedPlans = await api.getSupervisorPlans(currentSupervisor.id);
                supervisorPlans = fetchedPlans || [];
            }

            renderSupervisorHeader();
            renderFarmSizeBanner();
            renderPlansGrid();

        } catch (error) {
            console.error('Failed to load supervisor plans:', error);
            supervisorPlansGrid.innerHTML = `
                <div class="no-data" style="grid-column: 1 / -1; text-align: center; padding: 40px;">
                    <p style="color:#EF4444; font-weight:700;">Failed to load plans for supervisor.</p>
                    <p style="color:#64748B; font-size:13px; margin-top:4px;">${escapeHtml(error.message || '')}</p>
                </div>
            `;
        }
    }

    function renderSupervisorHeader() {
        if (!supervisorHeaderBox || !currentSupervisor) return;

        const totalFarmers = currentSupervisor.totalFarmersCount || 0;
        const maxCap = currentSupervisor.maxCapacity || 9;
        const isFullyBooked = currentSupervisor.isFullyBooked || totalFarmers >= maxCap;

        supervisorHeaderBox.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px 22px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
                <div style="display: flex; align-items: center; gap: 14px;">
                    <div style="width: 50px; height: 50px; border-radius: 50%; background: #00A955; color: white; font-weight: 700; font-size: 20px; display: flex; align-items: center; justify-content: center;">
                        ${(currentSupervisor.name || 'S').charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <h2 style="font-size: 18px; font-weight: 700; color: #0F172A; margin: 0;">${escapeHtml(currentSupervisor.name)}</h2>
                            <span style="background: #DCFCE7; color: #166534; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 10px;">✓ Verified Supervisor</span>
                        </div>
                        <p style="font-size: 13px; color: #64748B; margin: 2px 0 0 0;">${escapeHtml(currentSupervisor.qualification || 'Agricultural Specialist')} • 📍 ${escapeHtml(currentSupervisor.serviceArea || currentSupervisor.district || 'Regional')}</p>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="background: ${isFullyBooked ? '#FEF2F2' : '#EFF6FF'}; border: 1px solid ${isFullyBooked ? '#FECACA' : '#BFDBFE'}; border-radius: 8px; padding: 8px 14px; text-align: right;">
                        <span style="font-size: 12px; color: ${isFullyBooked ? '#DC2626' : '#1E40AF'}; font-weight: 600; display: block;">Total Supervised Capacity</span>
                        <strong style="font-size: 15px; color: ${isFullyBooked ? '#991B1B' : '#1D4ED8'};">${totalFarmers} / ${maxCap} Farmers</strong>
                    </div>
                    <button onclick="window.location.href='../find-supervisors/index.html'" style="padding: 8px 14px; font-size: 13px; font-weight: 600; background: #F1F5F9; border: 1px solid #CBD5E1; border-radius: 8px; color: #334155; cursor: pointer;">
                        Change Supervisor
                    </button>
                </div>
            </div>
        `;
    }

    function renderFarmSizeBanner() {
        if (!farmSizeBanner) return;
        const cfg = FARM_SIZE_CONFIG[farmSize] || { label: farmSize, multiplier: 1 };
        farmSizeBanner.innerHTML = `
            <div class="farm-size-banner-content">
                <span class="farm-size-icon">🌾</span>
                <div>
                    <strong>Your Farm Size: ${escapeHtml(cfg.label)}</strong>
                    <span>Package costs are multiplied by ×${cfg.multiplier} to match your farm area.</span>
                </div>
            </div>
        `;
    }

    function renderPlansGrid() {
        if (!supervisorPlansGrid) return;

        if (plansSectionSubtitle) {
            plansSectionSubtitle.textContent = 'Each supervisor manages up to 3 plans (maximum 3 farmers per plan). Pick an available plan below:';
        }

        if (!supervisorPlans || supervisorPlans.length === 0) {
            supervisorPlansGrid.innerHTML = `
                <div class="no-data" style="grid-column: 1 / -1; text-align: center; padding: 32px;">
                    <p style="color:#64748B;">No supervision plans are currently active for this supervisor.</p>
                </div>
            `;
            return;
        }

        supervisorPlansGrid.innerHTML = supervisorPlans.map(plan => {
            const currentFarmers = plan.currentFarmers || 0;
            const capacity = plan.capacity || 3;
            const isPlanFull = plan.isFull || currentFarmers >= capacity;
            const availableSlots = plan.availableSlots !== undefined ? plan.availableSlots : Math.max(0, capacity - currentFarmers);

            const yourMonthly = pkgMonthlyForFarm(plan);
            const services = Array.isArray(plan.services) ? plan.services : (plan.services ? [plan.services] : []);
            const crops = Array.isArray(plan.targetCrops) ? plan.targetCrops : (plan.targetCrops ? [plan.targetCrops] : []);

            const cycleHtml = Object.entries(BILLING_CYCLES).map(([key, cycle]) => {
                const total = cycleTotal(plan, cycle);
                const perMonth = cycleMonthlyRate(plan, cycle);
                let priceLine;
                if (key === 'monthly') {
                    priceLine = `₹${formatCurrency(total)}/mo`;
                } else if (key === 'yearly') {
                    priceLine = `₹${formatCurrency(total)}/yr`;
                } else {
                    priceLine = `₹${formatCurrency(total)}`;
                }
                const note = cycle.discount > 0
                    ? `Save ${Math.round(cycle.discount * 100)}%`
                    : 'No discount';

                return `
                    <button type="button" class="plan-billing-option" data-cycle="${key}" ${isPlanFull ? 'disabled' : ''}>
                        <span class="pb-main">
                            <span class="pb-name">${cycle.label}</span>
                            <span class="pb-price">${priceLine}</span>
                        </span>
                        <span class="pb-note">${note} • ₹${formatCurrency(perMonth)}/mo effective</span>
                    </button>
                `;
            }).join('');

            return `
                <div class="full-plan-card selectable-plan ${isPlanFull ? 'plan-card-full' : ''}" data-plan-id="${plan.id}" data-cycle="monthly">
                    <div class="plan-select-row" style="display: flex; justify-content: space-between; align-items: center;">
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <span class="select-circle"></span>
                            <span class="select-label">${isPlanFull ? 'Plan Full' : 'Select this plan'}</span>
                        </div>
                        <span class="plan-capacity-badge ${isPlanFull ? 'full' : 'available'}">
                            ${isPlanFull ? '❌ Full (3/3 Farmers)' : `✓ ${availableSlots} of 3 Slots Open`}
                        </span>
                    </div>
                    <div class="plan-card-top">
                        <h3 class="plan-title">${escapeHtml(plan.title)}</h3>
                        <div class="plan-price-tag">₹${formatCurrency(yourMonthly)} <span>/ month for your farm</span></div>
                        <p class="plan-description">${escapeHtml(plan.description)}</p>
                        <div class="plan-features-list">
                            ${services.map(s => `<div class="feature-item"><span class="check">✓</span><span>${escapeHtml(s)}</span></div>`).join('')}
                        </div>
                        <div class="plan-meta-box">
                            <div><strong>Advice Frequency:</strong> ${escapeHtml(plan.frequency || 'Weekly Advice')}</div>
                            <div><strong>Target Crops:</strong> ${crops.map(c => escapeHtml(c)).join(', ')}</div>
                            ${plan.limitations ? `<div><strong>Conditions:</strong> ${escapeHtml(plan.limitations)}</div>` : ''}
                        </div>
                        ${!isPlanFull ? `
                            <div class="plan-billing-label">Choose billing cycle</div>
                            <div class="plan-billing-options">
                                ${cycleHtml}
                            </div>
                        ` : `
                            <div style="background: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 12px; text-align: center; margin-top: 14px;">
                                <strong style="color: #DC2626; font-size: 13px;">Plan Capacity Reached (3/3)</strong>
                                <p style="color: #991B1B; font-size: 12px; margin: 4px 0 0 0;">This plan cannot accept new farmers until a slot opens.</p>
                            </div>
                        `}
                    </div>
                </div>
            `;
        }).join('');

        supervisorPlansGrid.querySelectorAll('.selectable-plan').forEach(card => {
            const planId = Number(card.dataset.planId);
            const plan = supervisorPlans.find(p => Number(p.id) === planId) || null;
            if (!plan || plan.isFull || (plan.currentFarmers >= 3)) {
                return; // cannot select full plans
            }

            card.addEventListener('click', (e) => {
                const cycleBtn = e.target.closest('.plan-billing-option');
                if (cycleBtn) {
                    selectPackage(plan, cycleBtn.dataset.cycle, card);
                } else {
                    selectPackage(plan, card.dataset.cycle || 'monthly', card);
                }
            });

            card.querySelectorAll('.plan-billing-option').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    selectPackage(plan, btn.dataset.cycle, card);
                });
            });
        });
    }

    function selectPackage(plan, cycleKey, cardEl) {
        if (plan.isFull || (plan.currentFarmers >= 3)) {
            showToast('This plan is full (3/3 farmers). Please choose another available plan.', 'error');
            return;
        }

        selectedPackage = plan;
        selectedCycle = BILLING_CYCLES[cycleKey] ? cycleKey : 'monthly';
        cardEl.dataset.cycle = selectedCycle;

        supervisorPlansGrid.querySelectorAll('.selectable-plan').forEach(card => {
            const isSelected = card === cardEl;
            card.classList.toggle('selected', isSelected);
            card.querySelectorAll('.plan-billing-option').forEach(btn => {
                btn.classList.toggle('selected', isSelected && btn.dataset.cycle === selectedCycle);
            });
        });

        updateSelectionState();
    }

    function updateSelectionState() {
        if (selectedPackage) {
            const cycle = BILLING_CYCLES[selectedCycle];
            const total = cycleTotal(selectedPackage, cycle);
            selectedPlanSummary.textContent = `Selected: ${escapeHtml(selectedPackage.title)} — ₹${formatCurrency(total)} (${cycle.label})`;
            selectedPlanHint.textContent = 'Review notes & requested start date below, then submit your request.';
            submitBtn.disabled = false;
            if (requestBox) requestBox.style.display = 'block';
            requestBox?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            updatePriceSummary();
        } else {
            selectedPlanSummary.textContent = 'No package selected';
            selectedPlanHint.textContent = 'Choose an available plan and billing cycle above to continue';
            submitBtn.disabled = true;
            if (requestBox) requestBox.style.display = 'none';
        }
    }

    function updatePriceSummary() {
        if (!selectedPackage) return;
        const cycle = BILLING_CYCLES[selectedCycle];

        const monthly = pkgMonthlyForFarm(selectedPackage);
        const rate = cycleMonthlyRate(selectedPackage, cycle);
        const total = cycleTotal(selectedPackage, cycle);

        const setText = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        };

        setText('summaryBaseMonthly', `₹${formatCurrency(selectedPackage.price)}/mo`);
        setText('summaryFarmMultiplier', `×${farmSizeMultiplier}`);
        setText('summaryMonthlyRate', `₹${formatCurrency(rate)}/mo`);
        setText('summaryCycleLabel', `Total for ${cycle.label} (${cycle.months} month${cycle.months > 1 ? 's' : ''})`);
        setText('summaryTotalPrice', `₹${formatCurrency(total)}`);

        const savingsEl = document.getElementById('summarySavings');
        if (savingsEl) {
            if (cycle.discount > 0) {
                const original = round2(monthly * cycle.months);
                const saved = round2(original - total);
                savingsEl.textContent = `🎉 You save ₹${formatCurrency(saved)} (${Math.round(cycle.discount * 100)}% off)`;
                savingsEl.style.display = 'block';
            } else {
                savingsEl.style.display = 'none';
            }
        }
    }

    async function submitRequest() {
        if (!selectedPackage) return;

        if (selectedPackage.isFull || (selectedPackage.currentFarmers >= 3)) {
            showToast('This plan is full (3/3 farmers). Please select another plan.', 'error');
            return;
        }

        const requestedStartDate = requestedStartDateInput?.value;
        const notes = requestNotesInput?.value.trim() || '';

        if (!requestedStartDate) {
            showToast('Please select a requested start date.', 'error');
            return;
        }

        const cycle = BILLING_CYCLES[selectedCycle];
        const farmCfg = FARM_SIZE_CONFIG[farmSize] || { label: farmSize };

        const subscriptionDetails = {
            packageName: selectedPackage.title,
            planId: selectedPackage.id,
            billingCycle: selectedCycle,
            cycleLabel: cycle.label,
            farmSize: farmCfg.label,
            farmSizeMultiplier,
            calculatedPrice: pkgMonthlyForFarm(selectedPackage),
            totalPrice: cycleTotal(selectedPackage, cycle),
            requestedStartDate,
            notes,
            status: 'pending',
            createdAt: new Date().toISOString(),
        };

        try {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting Request...';

            const identity = await api.ensureFarmerUser();
            if (!identity || !identity.userId) {
                throw new Error('Could not resolve your farmer account. Please register first.');
            }

            await api.requestSupervision({
                planId: selectedPackage.id,
                supervisorId: currentSupervisor.id,
                requestedStartDate,
                notes,
                billingCycle: selectedCycle,
                farmSize: farmCfg.label,
                farmSizeMultiplier,
                calculatedPrice: pkgMonthlyForFarm(selectedPackage),
                totalPrice: cycleTotal(selectedPackage, cycle),
            });

            localStorage.setItem('subscriptionDetails', JSON.stringify(subscriptionDetails));

            showToast('Supervision request sent successfully! Awaiting supervisor acceptance.', 'success');
            setTimeout(() => {
                window.location.href = '../farmer-dashboard/index.html';
            }, 1200);
        } catch (error) {
            console.error('Failed to submit supervision request:', error);
            showToast(error.message || 'Failed to submit request.', 'error');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Submit Request';
        }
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

    function showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        if (!toast) return;
        toast.textContent = message;
        toast.style.background = type === 'error' ? '#EF4444' : '#00A955';
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3500);
    }

    await loadSupervisorAndPlans();
});
