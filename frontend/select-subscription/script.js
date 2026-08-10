document.addEventListener('DOMContentLoaded', async () => {
    const farmSizeBanner = document.getElementById('farmSizeBanner');
    const plansSectionSubtitle = document.getElementById('plansSectionSubtitle');
    const supervisorPlansGrid = document.getElementById('supervisorPlansGrid');
    const requestBox = document.getElementById('requestBox');
    const requestedStartDateInput = document.getElementById('requestedStartDateInput');
    const requestNotesInput = document.getElementById('requestNotesInput');
    const selectedPlanSummary = document.getElementById('selectedPlanSummary');
    const selectedPlanHint = document.getElementById('selectedPlanHint');
    const submitBtn = document.getElementById('submitBtn');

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

    // Subscription packages — cost depends ONLY on farm size + billing cycle
    const PACKAGES = [
        {
            planId: 1,
            name: 'Basic Package',
            price: 800,
            description: 'Essential crop monitoring, pest identification, and soil fertilizer guidance for your farm.',
            features: ['Weekly Farming Advice', 'Crop Health Monitoring', 'Fertilizer Recommendations', 'Pest & Disease Guidance', '1 Monthly On-Site Farm Visit'],
            frequency: 'Weekly advice & 1 monthly farm visit',
            crops: ['Wheat', 'Rice', 'Maize', 'Cotton'],
            limitations: 'Max farm area 10 acres.',
        },
        {
            planId: 3,
            name: 'Standard Package',
            price: 1500,
            description: 'Expert agronomic advisory with soil analysis, precision irrigation, and pest management.',
            features: ['Soil Nutrient Analysis', 'Precision Irrigation', 'Integrated Pest Management', 'Monthly Progress Reports', 'Bi-Weekly Farm Visits'],
            frequency: 'Weekly check-ins & 2 farm visits/month',
            crops: ['Sugarcane', 'Mustard', 'Potato', 'Vegetables'],
            limitations: 'Standard service region only.',
        },
        {
            planId: 2,
            name: 'Premium Package',
            price: 2500,
            description: 'End-to-end supervision with soil health restoration, drip irrigation setup, and bi-weekly site visits.',
            features: ['Bi-Weekly Farm Visits', 'Organic Certification Guidance', 'Custom Drip Irrigation Plan', 'Yield Maximization Strategy', 'Priority 24/7 Chat Support'],
            frequency: 'Bi-weekly visits & daily messaging support',
            crops: ['Vegetables', 'Fruits', 'Organic Wheat', 'Pulses'],
            limitations: 'Covers up to 25 acres.',
        },
    ];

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
        if (plansSectionSubtitle) {
            plansSectionSubtitle.textContent = 'Pick a package, then choose your billing cycle. Costs are based on your farm size.';
        }

        supervisorPlansGrid.innerHTML = PACKAGES.map(pkg => {
            const yourMonthly = pkgMonthlyForFarm(pkg);

            const cycleHtml = Object.entries(BILLING_CYCLES).map(([key, cycle]) => {
                const total = cycleTotal(pkg, cycle);
                const perMonth = cycleMonthlyRate(pkg, cycle);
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
                    <button type="button" class="plan-billing-option" data-cycle="${key}">
                        <span class="pb-main">
                            <span class="pb-name">${cycle.label}</span>
                            <span class="pb-price">${priceLine}</span>
                        </span>
                        <span class="pb-note">${note} • ${perMonth}/mo effective</span>
                    </button>
                `;
            }).join('');

            return `
                <div class="full-plan-card selectable-plan" data-plan-id="${pkg.planId}" data-cycle="monthly">
                    <div class="plan-select-row">
                        <span class="select-circle"></span>
                        <span class="select-label">Select this package</span>
                    </div>
                    <div class="plan-card-top">
                        <h3 class="plan-title">${escapeHtml(pkg.name)}</h3>
                        <div class="plan-price-tag">₹${formatCurrency(yourMonthly)} <span>/ month for your farm</span></div>
                        <p class="plan-description">${escapeHtml(pkg.description)}</p>
                        <div class="plan-features-list">
                            ${pkg.features.map(s => `<div class="feature-item"><span class="check">✓</span><span>${escapeHtml(s)}</span></div>`).join('')}
                        </div>
                        <div class="plan-meta-box">
                            <div><strong>Advice Frequency:</strong> ${escapeHtml(pkg.frequency)}</div>
                            <div><strong>Target Crops:</strong> ${pkg.crops.map(c => escapeHtml(c)).join(', ')}</div>
                            ${pkg.limitations ? `<div><strong>Conditions:</strong> ${escapeHtml(pkg.limitations)}</div>` : ''}
                        </div>
                        <div class="plan-billing-label">Choose billing cycle</div>
                        <div class="plan-billing-options">
                            ${cycleHtml}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        supervisorPlansGrid.querySelectorAll('.selectable-plan').forEach(card => {
            card.addEventListener('click', (e) => {
                const cycleBtn = e.target.closest('.plan-billing-option');
                const planId = Number(card.dataset.planId);
                const pkg = PACKAGES.find(p => Number(p.planId) === planId) || null;
                if (!pkg) return;

                if (cycleBtn) {
                    selectPackage(pkg, cycleBtn.dataset.cycle, card);
                } else {
                    selectPackage(pkg, card.dataset.cycle || 'monthly', card);
                }
            });

            card.querySelectorAll('.plan-billing-option').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const planId = Number(card.dataset.planId);
                    const pkg = PACKAGES.find(p => Number(p.planId) === planId) || null;
                    if (pkg) selectPackage(pkg, btn.dataset.cycle, card);
                });
            });
        });
    }

    function selectPackage(pkg, cycleKey, cardEl) {
        selectedPackage = pkg;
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
            selectedPlanSummary.textContent = `Selected: ${escapeHtml(selectedPackage.name)} — ₹${formatCurrency(total)} (${cycle.label})`;
            selectedPlanHint.textContent = 'Fill in the details below, then submit.';
            submitBtn.disabled = false;
            if (requestBox) requestBox.style.display = 'block';
            requestBox?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            updatePriceSummary();
        } else {
            selectedPlanSummary.textContent = 'No package selected';
            selectedPlanHint.textContent = 'Choose a package and billing cycle above to continue';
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

        const requestedStartDate = requestedStartDateInput?.value;
        const notes = requestNotesInput?.value.trim() || '';

        if (!requestedStartDate) {
            showToast('Please select a requested start date.', 'error');
            return;
        }

        const cycle = BILLING_CYCLES[selectedCycle];
        const farmCfg = FARM_SIZE_CONFIG[farmSize] || { label: farmSize };

        const subscriptionDetails = {
            packageName: selectedPackage.name,
            planId: selectedPackage.planId,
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
            submitBtn.textContent = 'Submitting...';

            // Ensure we authenticate as a real Farmer user account before requesting.
            const identity = await api.ensureFarmerUser();
            if (!identity || !identity.userId) {
                throw new Error('Could not resolve your farmer account. Please register first.');
            }

            await api.requestSupervision({
                planId: selectedPackage.planId,
                requestedStartDate,
                notes,
                billingCycle: selectedCycle,
                farmSize: farmCfg.label,
                farmSizeMultiplier,
                calculatedPrice: pkgMonthlyForFarm(selectedPackage),
                totalPrice: cycleTotal(selectedPackage, cycle),
            });

            // Save subscription with the farmer & farm details (localStorage + backend farmer record)
            localStorage.setItem('subscriptionDetails', JSON.stringify(subscriptionDetails));

            const farmerId = localStorage.getItem('farmerId');
            if (farmerId) {
                try {
                    await api.updateFarmer(farmerId, { subscription: subscriptionDetails });
                    console.log('Subscription saved to farmer record:', farmerId);
                } catch (err) {
                    console.error('Failed to save subscription to farmer record:', err);
                }
            }

            showToast('Subscription details saved! Redirecting to login...');
            setTimeout(() => {
                window.location.href = '../unified-login/index.html';
            }, 1200);
        } catch (error) {
            console.error('Failed to submit supervision request:', error);
            showToast('Failed to submit request: ' + (error.message || 'Unknown error'), 'error');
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

    renderFarmSizeBanner();
    renderPlansGrid();
});
