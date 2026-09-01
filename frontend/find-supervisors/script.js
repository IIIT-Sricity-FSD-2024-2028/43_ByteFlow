document.addEventListener('DOMContentLoaded', async () => {
    let cachedSupervisors = [];
    let selectedSupervisorId = null;

    // Element Selectors
    const searchInput = document.getElementById('searchInput');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const cropFilter = document.getElementById('cropFilter');
    const expFilter = document.getElementById('expFilter');
    const sortFilter = document.getElementById('sortFilter');
    const resetFiltersBtn = document.getElementById('resetFiltersBtn');
    const resultsCountText = document.getElementById('resultsCountText');
    const activeFiltersTags = document.getElementById('activeFiltersTags');
    const supervisorGrid = document.getElementById('supervisorGrid');

    const selectedSupervisorName = document.getElementById('selectedSupervisorName');
    const selectedSupervisorHint = document.getElementById('selectedSupervisorHint');
    const nextBtn = document.getElementById('nextBtn');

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
    expFilter?.addEventListener('change', applyFiltersAndRender);
    sortFilter?.addEventListener('change', applyFiltersAndRender);

    resetFiltersBtn?.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        if (cropFilter) cropFilter.value = '';
        if (expFilter) expFilter.value = '';
        if (sortFilter) sortFilter.value = 'default';
        clearSearchBtn?.classList.remove('active');
        applyFiltersAndRender();
    });

    // Next Button → new subscription selection page
    nextBtn?.addEventListener('click', () => {
        if (!selectedSupervisorId) {
            showToast('Please select a supervisor first.', 'error');
            return;
        }
        const sup = cachedSupervisors.find(s => Number(s.id) === Number(selectedSupervisorId));
        if (sup && sup.isFullyBooked) {
            showToast('This supervisor has reached maximum capacity across all plans.', 'error');
            return;
        }
        window.location.href = `../select-subscription/index.html?supervisorId=${selectedSupervisorId}`;
    });

    function updateSelectionBar() {
        if (!nextBtn || !selectedSupervisorName || !selectedSupervisorHint) return;
        if (selectedSupervisorId == null) {
            selectedSupervisorName.textContent = 'No supervisor selected';
            selectedSupervisorHint.textContent = 'Tap a supervisor card to select it';
            nextBtn.disabled = true;
            nextBtn.style.opacity = '0.5';
        } else {
            const sup = cachedSupervisors.find(s => Number(s.id) === Number(selectedSupervisorId));
            if (sup && sup.isFullyBooked) {
                selectedSupervisorName.textContent = `Selected: ${sup.name} (Fully Booked)`;
                selectedSupervisorHint.textContent = 'This supervisor has no open slots. Please choose another.';
                nextBtn.disabled = true;
                nextBtn.style.opacity = '0.5';
            } else {
                selectedSupervisorName.textContent = sup ? `Selected: ${sup.name}` : 'Supervisor selected';
                selectedSupervisorHint.textContent = 'Continue to choose from available subscription plans';
                nextBtn.disabled = false;
                nextBtn.style.opacity = '1';
            }
        }
    }

    function selectSupervisor(id) {
        const sup = cachedSupervisors.find(s => Number(s.id) === Number(id));
        if (sup && sup.isFullyBooked) {
            showToast('This supervisor is at full capacity (9/9 farmers). Please select another supervisor.', 'error');
            return;
        }

        selectedSupervisorId = Number(id);
        if (supervisorGrid) {
            supervisorGrid.querySelectorAll('.supervisor-card').forEach(card => {
                card.classList.toggle('selected', Number(card.dataset.id) === selectedSupervisorId);
            });
        }
        updateSelectionBar();
    }

    // Fetch Supervisors from API
    async function loadSupervisors() {
        try {
            supervisorGrid.innerHTML = `
                <div class="loading-state" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px;">
                    <div class="spinner"></div>
                    <p style="margin-top: 12px; color: #475569; font-weight: 500;">Searching verified agricultural supervisors...</p>
                </div>
            `;

            const fetchPromise = api.discoverSupervisors({});
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Request timed out while contacting server')), 30000)
            );
            cachedSupervisors = await Promise.race([fetchPromise, timeoutPromise]);
            applyFiltersAndRender();
        } catch (error) {
            console.error('Failed to discover supervisors:', error);
            supervisorGrid.innerHTML = `
                <div class="no-data" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px;">
                    <p style="color: #EF4444; font-size: 16px; font-weight: 700; margin-bottom: 6px;">Failed to load supervisors</p>
                    <p style="margin-bottom: 16px; font-size: 13px; color: #64748B;">${escapeHtml(error.message || 'Please check backend connectivity and try again.')}</p>
                    <button class="reset-filters-btn" id="retrySupervisorsBtn" style="padding: 8px 18px; font-size: 13px; font-weight: 600; cursor: pointer;">↺ Retry</button>
                </div>
            `;
            const retryBtn = document.getElementById('retrySupervisorsBtn');
            if (retryBtn) {
                retryBtn.addEventListener('click', () => loadSupervisors());
            }
        }
    }
    window.loadSupervisors = loadSupervisors;

    // Client-side Filtering and Rendering
    function applyFiltersAndRender() {
        if (!cachedSupervisors) return;

        const q = (searchInput?.value || '').toLowerCase().trim();
        const selectedCrop = (cropFilter?.value || '').toLowerCase();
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

            // Search query filter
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

            // Experience filter
            if (selectedExp > 0) {
                const years = parseInt(exp, 10) || 5;
                if (years < selectedExp) return false;
            }

            return true;
        });

        // Sorting
        if (selectedSort === 'rating') {
            filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        } else if (selectedSort === 'experience') {
            filtered.sort((a, b) => (parseInt(b.experience, 10) || 0) - (parseInt(a.experience, 10) || 0));
        }

        // Update Results Count & Active Tags
        if (resultsCountText) {
            resultsCountText.textContent = `Showing ${filtered.length} of ${cachedSupervisors.length} verified supervisors`;
        }

        updateActiveFilterTags(q, selectedCrop, selectedExp);

        // Render Cards Grid
        renderSupervisorGrid(filtered);
    }

    function updateActiveFilterTags(q, crop, exp) {
        if (!activeFiltersTags) return;
        let tags = [];
        if (q) tags.push(`Search: "${q}"`);
        if (crop) tags.push(`Crop: ${crop.charAt(0).toUpperCase() + crop.slice(1)}`);
        if (exp) tags.push(`Experience: ${exp}+ Yrs`);

        activeFiltersTags.innerHTML = tags.map(t => `<span class="filter-tag">${escapeHtml(t)}</span>`).join('');
    }

    // Render 3-Column Selectable Cards Grid
    function renderSupervisorGrid(supervisors) {
        if (!supervisorGrid) return;

        if (supervisors.length === 0) {
            supervisorGrid.innerHTML = `
                <div class="no-data">
                    <p style="font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 6px;">No supervisors found</p>
                    <p style="font-size: 14px; color: #64748B; margin-bottom: 16px;">We couldn't find any supervisors matching your criteria.</p>
                    <button class="reset-filters-btn" onclick="document.getElementById('resetFiltersBtn').click()">↺ Reset Filters</button>
                </div>
            `;
            return;
        }

        supervisorGrid.innerHTML = supervisors.map(sup => {
            const plans = sup.plans || sup.activePlans || [];
            const avatarInitial = (sup.name || 'S').charAt(0).toUpperCase();
            const totalFarmers = sup.totalFarmersCount || 0;
            const maxCap = sup.maxCapacity || 9;
            const isFullyBooked = sup.isFullyBooked || totalFarmers >= maxCap;

            // Format compact plan price entries for the card preview with individual plan capacities
            let compactPlansHtml = '';
            if (plans.length > 0) {
                const planItems = plans.slice(0, 3).map(p => {
                    const current = p.currentFarmers || 0;
                    const cap = p.capacity || 3;
                    const isPlanFull = p.isFull || current >= cap;
                    const availSlots = p.availableSlots !== undefined ? p.availableSlots : Math.max(0, cap - current);

                    const badgeClass = isPlanFull ? 'plan-cap-full' : 'plan-cap-avail';
                    const badgeText = isPlanFull ? '3/3 Full' : `${availSlots}/3 slots open`;

                    return `
                        <li class="compact-plan-item ${isPlanFull ? 'plan-item-full' : ''}">
                            <div class="compact-plan-main">
                                <span class="compact-plan-name">• ${escapeHtml(p.title)}</span>
                                <span class="compact-plan-price">₹${p.price} <span style="font-size:10px; font-weight:400; color:#64748B;">/ ${escapeHtml(p.duration || '3 mo')}</span></span>
                            </div>
                            <span class="plan-capacity-pill ${badgeClass}">${badgeText}</span>
                        </li>
                    `;
                }).join('');

                const minPrice = Math.min(...plans.map(p => Number(p.price) || 0));

                compactPlansHtml = `
                    <div class="compact-plans-box">
                        <div class="compact-plans-title">
                            <span>Plan Categories (${plans.length})</span>
                            <span style="color:#00A955; font-weight:600;">From ₹${minPrice}</span>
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
            const expertiseList = (sup.expertise || '')
                .split(',')
                .map(s => s.trim())
                .filter(Boolean);

            return `
                <div class="supervisor-card ${isFullyBooked ? 'card-fully-booked' : ''}" data-id="${sup.id}">
                    <div class="supervisor-card-select">
                        <span class="select-circle"></span>
                        <span class="select-label">${isFullyBooked ? 'Full' : 'Select'}</span>
                    </div>
                    <div>
                        <div class="supervisor-card-header">
                            <div class="supervisor-avatar">${avatarInitial}</div>
                            <div class="supervisor-info">
                                <div class="supervisor-name-row">
                                    <h3 class="supervisor-name">${escapeHtml(sup.name)}</h3>
                                    <span class="verified-badge">✓ Verified</span>
                                </div>
                                <div class="supervisor-qual">${escapeHtml(sup.qualification || 'Qualification not provided')}</div>
                            </div>
                        </div>

                        <div class="supervisor-stats-pills">
                            <span class="stat-pill">⭐ ${sup.rating ? sup.rating + ' Rating' : 'New'}</span>
                            <span class="stat-pill">💼 ${sup.experience ? sup.experience + ' Exp' : 'Experience n/a'}</span>
                            <span class="stat-pill">📍 ${escapeHtml(sup.serviceArea || sup.district || 'Location n/a')}</span>
                            <span class="stat-pill capacity-stat-pill ${isFullyBooked ? 'full' : ''}">👥 ${totalFarmers} / ${maxCap} Farmers</span>
                        </div>

                        <div class="crop-tags-row">
                            ${expertiseList.length > 0
                                ? expertiseList.slice(0, 3).map(e => `<span class="crop-tag">🌱 ${escapeHtml(e)}</span>`).join('')
                                : '<span class="crop-tag" style="opacity:0.6;">No specializations listed</span>'}
                        </div>

                        <p class="supervisor-bio-short">${escapeHtml(sup.bio || 'No biography provided yet.')}</p>

                        ${compactPlansHtml}
                    </div>

                    <button class="view-profile-btn ${isFullyBooked ? 'disabled' : ''}" data-id="${sup.id}" ${isFullyBooked ? 'disabled' : ''}>
                        ${isFullyBooked ? 'Fully Booked (9/9)' : 'Select Supervisor & View Plans →'}
                    </button>
                </div>
            `;
        }).join('');

        // Attach Click Event Listeners to Cards
        supervisorGrid.querySelectorAll('.supervisor-card').forEach(card => {
            card.addEventListener('click', (e) => {
                const btn = e.target.closest('button');
                if (btn) {
                    const btnId = btn.dataset.id;
                    if (btnId) selectSupervisor(btnId);
                    return;
                }
                selectSupervisor(card.dataset.id);
            });
        });

        updateSelectionBar();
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
    await loadSupervisors();
});
