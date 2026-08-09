document.addEventListener('DOMContentLoaded', async () => {
    let cachedSupervisors = [];
    let selectedSupervisor = null;
    let selectedPlan = null;

    // Element Selectors
    const searchInput = document.getElementById('searchInput');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const cropFilter = document.getElementById('cropFilter');
    const priceFilter = document.getElementById('priceFilter');
    const expFilter = document.getElementById('expFilter');
    const sortFilter = document.getElementById('sortFilter');
    const resetFiltersBtn = document.getElementById('resetFiltersBtn');
    const resultsCountText = document.getElementById('resultsCountText');
    const activeFiltersTags = document.getElementById('activeFiltersTags');
    const supervisorGrid = document.getElementById('supervisorGrid');

    const gridViewSection = document.getElementById('supervisorGridViewSection');
    const profileViewSection = document.getElementById('supervisorProfileViewSection');
    const breadcrumbCurrent = document.getElementById('breadcrumbCurrent');
    const backToDashboardBtn = document.getElementById('backToDashboardBtn');
    const backToGridBtn = document.getElementById('backToGridBtn');
    const viewMyRequestsBtn = document.getElementById('viewMyRequestsBtn');

    const profileHeroCard = document.getElementById('profileHeroCard');
    const supervisorPlansGrid = document.getElementById('supervisorPlansGrid');

    const confirmModal = document.getElementById('confirmPlanModal');
    const closeConfirmPlanModal = document.getElementById('closeConfirmPlanModal');
    const cancelPlanRequestBtn = document.getElementById('cancelPlanRequestBtn');
    const planRequestForm = document.getElementById('planRequestForm');
    const modalPlanSummaryBox = document.getElementById('modalPlanSummaryBox');
    const requestedStartDateInput = document.getElementById('requestedStartDateInput');

    // Default Start Date to Today
    if (requestedStartDateInput) {
        const today = new Date().toISOString().split('T')[0];
        requestedStartDateInput.value = today;
        requestedStartDateInput.min = today;
    }

    // Navigation Handlers
    backToDashboardBtn?.addEventListener('click', () => {
        window.location.href = '../farmer-dashboard/index.html';
    });

    viewMyRequestsBtn?.addEventListener('click', () => {
        window.location.href = '../farmer-dashboard/index.html';
    });

    backToGridBtn?.addEventListener('click', () => {
        showGridView();
    });

    function showGridView() {
        profileViewSection?.classList.remove('active');
        gridViewSection?.classList.add('active');
        if (breadcrumbCurrent) breadcrumbCurrent.textContent = 'Find Supervisors';
        // Clear query param without full page reload
        window.history.pushState({}, '', window.location.pathname);
    }

    function showProfileView(supervisorName) {
        gridViewSection?.classList.remove('active');
        profileViewSection?.classList.add('active');
        if (breadcrumbCurrent) breadcrumbCurrent.textContent = `Supervisor Profile: ${supervisorName || 'Details'}`;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Initialize Page & Load Data
    async function init() {
        await loadSupervisors();

        // Check if supervisor ID passed in URL e.g. ?id=2
        const urlParams = new URLSearchParams(window.location.search);
        const supId = urlParams.get('id');
        if (supId) {
            openSupervisorProfile(parseInt(supId, 10));
        }
    }

    // Search and Filter Listeners
    searchInput?.addEventListener('input', () => {
        if (searchInput.value.trim() !== '') {
            clearSearchBtn?.classList.add('active');
        } else {
            clearSearchBtn?.classList.remove('active');
        }
        applyFiltersAndRender();
    });

    clearSearchBtn?.addEventListener('click', () => {
        searchInput.value = '';
        clearSearchBtn.classList.remove('active');
        applyFiltersAndRender();
    });

    cropFilter?.addEventListener('change', applyFiltersAndRender);
    priceFilter?.addEventListener('change', applyFiltersAndRender);
    expFilter?.addEventListener('change', applyFiltersAndRender);
    sortFilter?.addEventListener('change', applyFiltersAndRender);

    resetFiltersBtn?.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        if (cropFilter) cropFilter.value = '';
        if (priceFilter) priceFilter.value = '';
        if (expFilter) expFilter.value = '';
        if (sortFilter) sortFilter.value = 'default';
        clearSearchBtn?.classList.remove('active');
        applyFiltersAndRender();
    });

    // Fetch Supervisors from API
    async function loadSupervisors() {
        try {
            supervisorGrid.innerHTML = `
                <div class="loading-state">
                    <div class="spinner"></div>
                    <p>Searching verified agricultural supervisors...</p>
                </div>
            `;

            cachedSupervisors = await api.discoverSupervisors({});
            applyFiltersAndRender();
        } catch (error) {
            console.error('Failed to discover supervisors:', error);
            supervisorGrid.innerHTML = `
                <div class="no-data">
                    <p style="color: #EF4444; font-weight: 600;">Failed to load supervisors.</p>
                    <p style="margin-top: 4px; font-size: 13px;">Please check backend connectivity and try again.</p>
                </div>
            `;
        }
    }

    // Client-side Filtering and Rendering
    function applyFiltersAndRender() {
        if (!cachedSupervisors) return;

        const q = (searchInput?.value || '').toLowerCase().trim();
        const selectedCrop = (cropFilter?.value || '').toLowerCase();
        const selectedPrice = priceFilter?.value || '';
        const selectedExp = parseInt(expFilter?.value || '0', 10);
        const selectedSort = sortFilter?.value || 'default';

        let filtered = cachedSupervisors.filter(sup => {
            const name = (sup.name || '').toLowerCase();
            const qual = (sup.qualification || '').toLowerCase();
            const exp = (sup.experience || '').toLowerCase();
            const area = (sup.serviceArea || sup.district || '').toLowerCase();
            const bio = (sup.bio || '').toLowerCase();
            const expertise = (sup.expertise || '').toLowerCase();
            const plans = sup.plans || sup.activePlans || [];

            // Search query filter (matches name, qualification, expertise, area, bio, or plan services)
            if (q !== '') {
                const matchesName = name.includes(q);
                const matchesQual = qual.includes(q);
                const matchesExp = exp.includes(q);
                const matchesArea = area.includes(q);
                const matchesBio = bio.includes(q);
                const matchesExpertise = expertise.includes(q);
                const matchesPlanService = plans.some(p => 
                    (p.title || '').toLowerCase().includes(q) ||
                    (p.services || []).some(s => s.toLowerCase().includes(q))
                );

                if (!matchesName && !matchesQual && !matchesExp && !matchesArea && !matchesBio && !matchesExpertise && !matchesPlanService) {
                    return false;
                }
            }

            // Crop specialization filter
            if (selectedCrop !== '') {
                const matchesExp = expertise.includes(selectedCrop);
                const matchesBio = bio.includes(selectedCrop);
                const matchesPlans = plans.some(p =>
                    (p.targetCrops || []).some(c => c.toLowerCase().includes(selectedCrop))
                );
                if (!matchesExp && !matchesBio && !matchesPlans) return false;
            }

            // Experience filter (extract number from e.g. "8+ Years" or numeric)
            if (selectedExp > 0) {
                const years = parseInt(exp, 10) || 5;
                if (years < selectedExp) return false;
            }

            // Price range filter
            if (selectedPrice !== '') {
                const minPrice = plans.length > 0 ? Math.min(...plans.map(p => Number(p.price) || 0)) : 0;
                if (selectedPrice === 'under1000' && minPrice >= 1000) return false;
                if (selectedPrice === '1000to2500' && (minPrice < 1000 || minPrice > 2500)) return false;
                if (selectedPrice === 'above2500' && minPrice <= 2500) return false;
            }

            return true;
        });

        // Sorting
        if (selectedSort === 'price-asc') {
            filtered.sort((a, b) => (a.minPrice || 0) - (b.minPrice || 0));
        } else if (selectedSort === 'price-desc') {
            filtered.sort((a, b) => (b.minPrice || 0) - (a.minPrice || 0));
        } else if (selectedSort === 'rating') {
            filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        } else if (selectedSort === 'experience') {
            filtered.sort((a, b) => (parseInt(b.experience, 10) || 0) - (parseInt(a.experience, 10) || 0));
        }

        // Update Results Count & Active Tags
        if (resultsCountText) {
            resultsCountText.textContent = `Showing ${filtered.length} of ${cachedSupervisors.length} supervisors`;
        }

        updateActiveFilterTags(q, selectedCrop, selectedPrice, selectedExp);

        // Render Cards Grid
        renderSupervisorGrid(filtered);
    }

    function updateActiveFilterTags(q, crop, price, exp) {
        if (!activeFiltersTags) return;
        let tags = [];
        if (q) tags.push(`Search: "${q}"`);
        if (crop) tags.push(`Crop: ${crop.charAt(0).toUpperCase() + crop.slice(1)}`);
        if (price) {
            if (price === 'under1000') tags.push('Price: < ₹1,000');
            if (price === '1000to2500') tags.push('Price: ₹1,000 - ₹2,500');
            if (price === 'above2500') tags.push('Price: > ₹2,500');
        }
        if (exp) tags.push(`Experience: ${exp}+ Yrs`);

        activeFiltersTags.innerHTML = tags.map(t => `<span class="filter-tag">${escapeHtml(t)}</span>`).join('');
    }

    // Render 3-Column Cards Grid
    function renderSupervisorGrid(supervisors) {
        if (!supervisorGrid) return;

        if (supervisors.length === 0) {
            supervisorGrid.innerHTML = `
                <div class="no-data">
                    <p style="font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 6px;">No supervisors found</p>
                    <p style="font-size: 14px; color: #64748B; margin-bottom: 16px;">We couldn't find any supervisors matching your current search and filter criteria.</p>
                    <button class="reset-filters-btn" onclick="document.getElementById('resetFiltersBtn').click()">↺ Reset Filters</button>
                </div>
            `;
            return;
        }

        supervisorGrid.innerHTML = supervisors.map(sup => {
            const plans = sup.plans || sup.activePlans || [];
            const avatarInitial = (sup.name || 'S').charAt(0).toUpperCase();

            // Format compact plan price entries for the card preview
            let compactPlansHtml = '';
            if (plans.length > 0) {
                const planItems = plans.slice(0, 3).map(p => `
                    <li class="compact-plan-item">
                        <span class="compact-plan-name">• ${escapeHtml(p.title)}</span>
                        <span class="compact-plan-price">₹${p.price} <span style="font-size:10px; font-weight:400; color:#64748B;">/ ${escapeHtml(p.duration || '3 mo')}</span></span>
                    </li>
                `).join('');

                const minPrice = Math.min(...plans.map(p => Number(p.price) || 0));

                compactPlansHtml = `
                    <div class="compact-plans-box">
                        <div class="compact-plans-title">
                            <span>Available Schemes (${plans.length})</span>
                            <span style="color:#00A955;">From ₹${minPrice}/mo</span>
                        </div>
                        <ul class="compact-plans-list">
                            ${planItems}
                        </ul>
                    </div>
                `;
            } else {
                compactPlansHtml = `
                    <div class="compact-plans-box" style="text-align: center; color: #64748B; font-size: 12px;">
                        No active schemes published yet
                    </div>
                `;
            }

            // Extract tags for crop expertise
            const expertiseList = (sup.expertise || 'Crop Guidance, Soil Health, Pest Control').split(',').map(s => s.trim());

            return `
                <div class="supervisor-card">
                    <div>
                        <div class="supervisor-card-header">
                            <div class="supervisor-avatar">${avatarInitial}</div>
                            <div class="supervisor-info">
                                <div class="supervisor-name-row">
                                    <h3 class="supervisor-name">${escapeHtml(sup.name)}</h3>
                                    <span class="verified-badge">✓ Verified</span>
                                </div>
                                <div class="supervisor-qual">${escapeHtml(sup.qualification || 'Agricultural Specialist')}</div>
                            </div>
                        </div>

                        <div class="supervisor-stats-pills">
                            <span class="stat-pill">⭐ ${sup.rating || 4.8} Rating</span>
                            <span class="stat-pill">💼 ${sup.experience || '5+ Years'} Exp</span>
                            <span class="stat-pill">📍 ${escapeHtml(sup.serviceArea || sup.district || 'Regional')}</span>
                        </div>

                        <div class="crop-tags-row">
                            ${expertiseList.slice(0, 3).map(e => `<span class="crop-tag">🌱 ${escapeHtml(e)}</span>`).join('')}
                        </div>

                        <p class="supervisor-bio-short">${escapeHtml(sup.bio || 'Provides expert agricultural guidance, periodic crop inspection, soil health monitoring, and yield optimization.')}</p>

                        ${compactPlansHtml}
                    </div>

                    <button class="view-profile-btn" data-id="${sup.id}">
                        View Profile & Choose Plan →
                    </button>
                </div>
            `;
        }).join('');

        // Attach Click Event Listeners to View Profile Buttons
        supervisorGrid.querySelectorAll('.view-profile-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const supId = parseInt(btn.dataset.id, 10);
                openSupervisorProfile(supId);
            });
        });
    }

    // DEDICATED SUPERVISOR PROFILE & PLANS VIEW
    async function openSupervisorProfile(supervisorId) {
        try {
            profileHeroCard.innerHTML = `
                <div class="loading-state">
                    <div class="spinner"></div>
                    <p>Loading supervisor profile details...</p>
                </div>
            `;
            supervisorPlansGrid.innerHTML = `
                <div class="loading-state">
                    <div class="spinner"></div>
                    <p>Loading supervision plans...</p>
                </div>
            `;

            const data = await api.getSupervisorProfile(supervisorId);
            selectedSupervisor = (data && data.supervisor) ? data.supervisor : data;
            const plans = (data && data.plans && data.plans.length) ? data.plans : (selectedSupervisor.plans || selectedSupervisor.activePlans || []);

            showProfileView(selectedSupervisor.name);

            // Update URL query string
            window.history.pushState({ id: supervisorId }, '', `?id=${supervisorId}`);

            // Render Profile Hero Card
            const avatarInitial = (selectedSupervisor.name || 'S').charAt(0).toUpperCase();

            profileHeroCard.innerHTML = `
                <div class="profile-hero-content">
                    <div class="profile-avatar-large">${avatarInitial}</div>
                    <div class="profile-main-details">
                        <div class="profile-name">
                            ${escapeHtml(selectedSupervisor.name)}
                            <span class="verified-badge">✓ Verified Agricultural Supervisor</span>
                        </div>
                        <div class="profile-subheading">
                            ${escapeHtml(selectedSupervisor.qualification || 'B.Sc Agriculture / Agronomy Specialist')} • ${escapeHtml(selectedSupervisor.serviceArea || 'Regional Farm District')}
                        </div>

                        <div class="profile-meta-row">
                            <span class="profile-meta-item">⭐ ${selectedSupervisor.rating || 4.8} Rating (${selectedSupervisor.reviewCount || 14} reviews)</span>
                            <span class="profile-meta-item">💼 ${selectedSupervisor.experience || '5+ Years'} Experience</span>
                            <span class="profile-meta-item">👨‍🌾 ${selectedSupervisor.activeFarmersCount || 12} Farmers Supervised</span>
                            <span class="profile-meta-item">📧 ${escapeHtml(selectedSupervisor.email || 'supervisor@farmops.com')}</span>
                        </div>

                        <p class="profile-bio">
                            ${escapeHtml(selectedSupervisor.bio || 'Certified agricultural supervisor specializing in crop guidance, sustainable farming practices, pest management, and regular farm visits to maximize yield and soil health.')}
                        </p>
                    </div>
                </div>
            `;

            // Render Full Supervision Plans Grid
            renderFullPlansGrid(plans, selectedSupervisor);

        } catch (error) {
            console.error('Failed to load supervisor profile:', error);
            showToast('Failed to load supervisor profile', 'error');
            showGridView();
        }
    }

    function renderFullPlansGrid(plans, supervisor) {
        if (!supervisorPlansGrid) return;

        if (!plans || plans.length === 0) {
            supervisorPlansGrid.innerHTML = `
                <div class="no-data">
                    <p style="font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 6px;">No Active Schemes Created</p>
                    <p style="font-size: 14px; color: #64748B;">This supervisor has not created any active supervision plans yet.</p>
                </div>
            `;
            return;
        }

        supervisorPlansGrid.innerHTML = plans.map(plan => {
            const services = Array.isArray(plan.services) ? plan.services : (plan.services ? [plan.services] : ['Weekly farming advice', 'Crop health monitoring', 'Pest guidance']);
            const crops = Array.isArray(plan.targetCrops) ? plan.targetCrops : (plan.targetCrops ? [plan.targetCrops] : ['All Crops']);

            return `
                <div class="full-plan-card">
                    <div class="plan-card-top">
                        <h3 class="plan-title">${escapeHtml(plan.title)}</h3>
                        <div class="plan-price-tag">
                            ₹${plan.price} <span>/ ${escapeHtml(plan.duration || '3 Months')}</span>
                        </div>
                        <p class="plan-description">${escapeHtml(plan.description || 'Comprehensive supervision plan tailored for optimal crop guidance and disease prevention.')}</p>

                        <div class="plan-features-list">
                            ${services.map(s => `
                                <div class="feature-item">
                                    <span class="check">✓</span>
                                    <span>${escapeHtml(s)}</span>
                                </div>
                            `).join('')}
                        </div>

                        <div class="plan-meta-box">
                            <div><strong>Advice Frequency:</strong> ${escapeHtml(plan.frequency || 'Weekly check-ins')}</div>
                            <div><strong>Target Crops:</strong> ${crops.map(c => escapeHtml(c)).join(', ')}</div>
                            ${plan.limitations ? `<div><strong>Conditions:</strong> ${escapeHtml(plan.limitations)}</div>` : ''}
                        </div>
                    </div>

                    <button class="choose-plan-btn" data-plan-id="${plan.id}">
                        Choose Plan & Request Supervision →
                    </button>
                </div>
            `;
        }).join('');

        // Attach Listener to Choose Plan Buttons
        supervisorPlansGrid.querySelectorAll('.choose-plan-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const planId = parseInt(btn.dataset.planId, 10);
                const planObj = plans.find(p => p.id === planId);
                if (planObj) {
                    openConfirmPlanModal(planObj, supervisor);
                }
            });
        });
    }

    // PLAN SELECTION CONFIRMATION MODAL WORKFLOW
    function openConfirmPlanModal(plan, supervisor) {
        selectedPlan = plan;
        selectedSupervisor = supervisor;

        if (!confirmModal || !modalPlanSummaryBox) return;

        const services = Array.isArray(plan.services) ? plan.services : [plan.services];

        modalPlanSummaryBox.innerHTML = `
            <div class="summary-title">${escapeHtml(plan.title)}</div>
            <div class="summary-price">₹${plan.price} <span style="font-size:14px; font-weight:500; color:#64748B;">/ ${escapeHtml(plan.duration || '3 Months')}</span></div>
            <div class="summary-details">
                <strong>Supervisor:</strong> ${escapeHtml(supervisor.name)} (${escapeHtml(supervisor.qualification || 'Agronomist')})<br>
                <strong>Advice Frequency:</strong> ${escapeHtml(plan.frequency)}<br>
                <strong>Services Included:</strong> ${services.map(s => `✓ ${escapeHtml(s)}`).join(', ')}
            </div>
        `;

        document.getElementById('selectedPlanIdInput').value = plan.id;
        document.getElementById('selectedSupervisorIdInput').value = supervisor.id;

        confirmModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeConfirmModal() {
        confirmModal?.classList.remove('active');
        document.body.style.overflow = '';
    }

    closeConfirmPlanModal?.addEventListener('click', closeConfirmModal);
    cancelPlanRequestBtn?.addEventListener('click', closeConfirmModal);

    if (planRequestForm) {
        planRequestForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const planId = parseInt(document.getElementById('selectedPlanIdInput').value, 10);
            const requestedStartDate = document.getElementById('requestedStartDateInput').value;
            const notes = document.getElementById('requestNotesInput').value.trim();

            try {
                const submitBtn = document.getElementById('submitPlanRequestBtn');
                if (submitBtn) submitBtn.disabled = true;

                await api.requestSupervision({
                    planId,
                    requestedStartDate,
                    notes,
                });

                showToast('Supervision request sent successfully! Awaiting supervisor acceptance.');
                closeConfirmModal();

                setTimeout(() => {
                    window.location.href = '../farmer-dashboard/index.html';
                }, 1500);

            } catch (error) {
                console.error('Failed to submit supervision request:', error);
                showToast('Failed to submit request: ' + (error.message || 'Unknown error'), 'error');
                const submitBtn = document.getElementById('submitPlanRequestBtn');
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }

    // Helper Utility Functions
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

    // Run Initialization
    await init();
});
