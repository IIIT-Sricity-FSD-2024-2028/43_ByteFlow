document.addEventListener('DOMContentLoaded', async function() {
    // Current Step State
    let currentStep = 1;
    let currentUser = null;
    let cropsData = [];

    // Check Authentication & User Role
    const userId = localStorage.getItem('userId');
    const userRole = localStorage.getItem('userRole');

    if (!userId || !userRole) {
        window.location.href = '../farmer-login/index.html';
        return;
    }

    if (userRole !== 'Farmer') {
        if (userRole === 'Supervisor') {
            window.location.href = '../supervisor-dashboard/index.html';
        } else if (userRole === 'Worker') {
            window.location.href = '../worker-dashboard/index.html';
        } else if (userRole === 'Superuser') {
            window.location.href = '../superuser-dashboard/index.html';
        }
        return;
    }

    // Name Cleaner Helper: Deduplicate "Ramesh Ramesh" / "Gargi Gargi"
    function cleanName(raw) {
        if (!raw) return '';
        const trimmed = String(raw).trim();
        const parts = trimmed.split(/\s+/).filter(Boolean);
        if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) {
            return parts[0];
        }
        return trimmed;
    }

    // Load User Data & Pre-fill
    async function loadUserData() {
        try {
            currentUser = await api.getUser(parseInt(userId, 10));
            console.log('Loaded user for complete profile:', currentUser);
        } catch (err) {
            console.error('Failed to load user info:', err);
        }

        const regUserRaw = sessionStorage.getItem('registrationUser');
        let regUser = {};
        try {
            if (regUserRaw) regUser = JSON.parse(regUserRaw);
        } catch (e) {}

        // 1. About You Fields
        const fullNameInput = document.getElementById('farmerFullName');
        const phoneInput = document.getElementById('farmerPhone');
        const emailInput = document.getElementById('farmerEmail');
        const languageInput = document.getElementById('preferredLanguage');

        const initialName = cleanName(
            currentUser?.name ||
            (regUser.firstName ? `${regUser.firstName} ${regUser.lastName || ''}` : '') ||
            localStorage.getItem('userName') ||
            ''
        );

        if (fullNameInput) fullNameInput.value = initialName;
        if (phoneInput) phoneInput.value = currentUser?.phone || regUser.phone || '';
        if (emailInput) emailInput.value = currentUser?.email || regUser.email || localStorage.getItem('userEmail') || '';

        // Check if editing existing profile
        const fp = currentUser?.farmerProfile;
        const isEditMode = new URLSearchParams(window.location.search).get('edit') === 'true';

        if (currentUser?.farmerProfileCompleted && !isEditMode) {
            const statusBadge = document.getElementById('headerProfileStatus');
            if (statusBadge) {
                statusBadge.textContent = 'Profile Complete';
                statusBadge.style.background = '#DCFCE7';
                statusBadge.style.color = '#15803D';
                statusBadge.style.borderColor = '#86EFAC';
            }
        }

        if (fp) {
            if (fp.preferredLanguage && languageInput) languageInput.value = fp.preferredLanguage;
            if (fp.farmName) document.getElementById('farmName').value = fp.farmName;
            if (fp.location) {
                if (fp.location.villageTown) document.getElementById('farmVillage').value = fp.location.villageTown;
                if (fp.location.district) document.getElementById('farmDistrict').value = fp.location.district;
                if (fp.location.state) document.getElementById('farmState').value = fp.location.state;
                if (fp.location.pinCode) document.getElementById('farmPinCode').value = fp.location.pinCode;
            }
            if (fp.farmAreaUnit) document.getElementById('farmAreaUnit').value = fp.farmAreaUnit;
            if (fp.ownership) document.getElementById('landOwnership').value = fp.ownership;
            if (fp.farmingMethod) document.getElementById('farmingMethod').value = fp.farmingMethod;
            if (fp.farmingExperience !== undefined) document.getElementById('farmingExperience').value = fp.farmingExperience;
            if (fp.workersRequired) document.getElementById('workersRequired').value = fp.workersRequired;
            if (fp.notes) document.getElementById('farmNotes').value = fp.notes;

            // Crops prefill
            if (Array.isArray(fp.crops) && fp.crops.length > 0) {
                cropsData = JSON.parse(JSON.stringify(fp.crops));
            } else if (fp.cropsGrown) {
                const list = Array.isArray(fp.cropsGrown) ? fp.cropsGrown : fp.cropsGrown.split(',');
                cropsData = list.map(c => ({
                    cropName: c.trim(),
                    area: '',
                    soilType: 'Alluvial Soil',
                    irrigationSource: 'Borewell',
                    variety: '',
                    season: 'Kharif',
                    status: 'growing'
                }));
            }

            // Requirements prefill
            if (Array.isArray(fp.requirements)) {
                document.querySelectorAll('input[name="farmRequirements"]').forEach(cb => {
                    const isChecked = fp.requirements.includes(cb.value);
                    cb.checked = isChecked;
                    const card = cb.closest('.support-option-card');
                    if (card) {
                        if (isChecked) card.classList.add('active');
                        else card.classList.remove('active');
                    }
                });
            }
        }

        // Initialize crops default if empty
        if (!cropsData || cropsData.length === 0) {
            cropsData = [
                { cropName: 'Paddy', area: '3', soilType: 'Clay Loam', irrigationSource: 'Canal', variety: 'Sona Masoori', season: 'Kharif', status: 'growing' },
                { cropName: 'Groundnut', area: '2', soilType: 'Sandy Loam', irrigationSource: 'Borewell', variety: 'TMV-2', season: 'Rabi', status: 'growing' }
            ];
        }

        renderCropCards();
        updateAcreageTracker();
    }

    // =========================================================================
    // Dynamic Crops Management with Soil Type & Irrigation Source per Crop
    // =========================================================================
    const cropsContainer = document.getElementById('cropCardsStackContainer');

    function saveCurrentCropValuesFromDOM() {
        if (!cropsContainer) return;
        const cards = cropsContainer.querySelectorAll('.crop-card-component');
        cropsData = Array.from(cards).map(card => {
            return {
                cropName: card.querySelector('.crop-name-field')?.value.trim() || '',
                area: card.querySelector('.crop-area-field')?.value || '',
                soilType: card.querySelector('.crop-soil-field')?.value || 'Black Soil (Regur)',
                irrigationSource: card.querySelector('.crop-irrigation-field')?.value || 'Borewell',
                variety: card.querySelector('.crop-variety-field')?.value.trim() || '',
                season: card.querySelector('.crop-season-field')?.value || 'Kharif',
                status: card.querySelector('.crop-status-field')?.value || 'growing'
            };
        });
    }

    function renderCropCards() {
        if (!cropsContainer) return;
        const currentUnit = document.getElementById('farmAreaUnit')?.value || 'Acres';

        cropsContainer.innerHTML = cropsData.map((crop, idx) => `
            <div class="crop-card-component" data-index="${idx}">
                <div class="crop-card-top-bar">
                    <div class="crop-card-tag">
                        <span class="crop-badge-pill">🌾 Crop #${idx + 1}</span>
                        <span class="crop-card-name-preview">${escapeHtml(crop.cropName || 'Unnamed Crop')}</span>
                        ${crop.area ? `<span class="crop-card-area-badge">${escapeHtml(crop.area)} ${escapeHtml(currentUnit)}</span>` : ''}
                    </div>
                    ${cropsData.length > 1 ? `
                        <button type="button" class="btn-remove-crop-item" data-index="${idx}" title="Remove this crop">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                                <line x1="18" y1="6" x2="6" y2="18"></line>
                                <line x1="6" y1="6" x2="18" y2="18"></line>
                            </svg>
                            <span>Remove</span>
                        </button>
                    ` : ''}
                </div>

                <!-- Row 1: Crop Name & Land Area -->
                <div class="form-grid-2col">
                    <div class="form-group-field">
                        <label class="field-label">Crop Name <span class="req-indicator">*</span></label>
                        <input type="text" class="field-input crop-name-field" required placeholder="e.g. Paddy, Wheat, Groundnut" value="${escapeHtml(crop.cropName || '')}">
                    </div>
                    <div class="form-group-field">
                        <label class="field-label">Allocated Land (${escapeHtml(currentUnit)}) <span class="req-indicator">*</span></label>
                        <input type="number" step="0.1" min="0.1" class="field-input crop-area-field" required placeholder="e.g. 3.0" value="${crop.area || ''}">
                    </div>
                </div>

                <!-- Row 2: Soil Type & Irrigation Source (Crop-Specific) -->
                <div class="form-grid-2col" style="margin-top: 14px;">
                    <div class="form-group-field">
                        <label class="field-label">Soil Type for this Crop <span class="req-indicator">*</span></label>
                        <div class="select-control-wrap">
                            <select class="field-select crop-soil-field" required>
                                <option value="Black Soil (Regur)" ${crop.soilType === 'Black Soil (Regur)' ? 'selected' : ''}>Black Soil (Regur)</option>
                                <option value="Red Soil" ${crop.soilType === 'Red Soil' ? 'selected' : ''}>Red Soil</option>
                                <option value="Alluvial Soil" ${crop.soilType === 'Alluvial Soil' || !crop.soilType ? 'selected' : ''}>Alluvial Soil</option>
                                <option value="Clay Loam" ${crop.soilType === 'Clay Loam' ? 'selected' : ''}>Clay Loam</option>
                                <option value="Sandy Loam" ${crop.soilType === 'Sandy Loam' ? 'selected' : ''}>Sandy Loam</option>
                                <option value="Laterite Soil" ${crop.soilType === 'Laterite Soil' ? 'selected' : ''}>Laterite Soil</option>
                                <option value="Silty Clay" ${crop.soilType === 'Silty Clay' ? 'selected' : ''}>Silty Clay</option>
                                <option value="Loamy Soil" ${crop.soilType === 'Loamy Soil' ? 'selected' : ''}>Loamy Soil</option>
                                <option value="Other" ${crop.soilType === 'Other' ? 'selected' : ''}>Other</option>
                            </select>
                            <svg class="select-arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M6 9l6 6 6-6"/>
                            </svg>
                        </div>
                    </div>

                    <div class="form-group-field">
                        <label class="field-label">Irrigation Source / Method <span class="req-indicator">*</span></label>
                        <div class="select-control-wrap">
                            <select class="field-select crop-irrigation-field" required>
                                <option value="Borewell" ${crop.irrigationSource === 'Borewell' || !crop.irrigationSource ? 'selected' : ''}>Borewell</option>
                                <option value="Canal" ${crop.irrigationSource === 'Canal' ? 'selected' : ''}>Canal Irrigation</option>
                                <option value="Drip Irrigation" ${crop.irrigationSource === 'Drip Irrigation' ? 'selected' : ''}>Drip Irrigation System</option>
                                <option value="Sprinkler System" ${crop.irrigationSource === 'Sprinkler System' ? 'selected' : ''}>Sprinkler System</option>
                                <option value="Open Well" ${crop.irrigationSource === 'Open Well' ? 'selected' : ''}>Open Well</option>
                                <option value="Rain-fed" ${crop.irrigationSource === 'Rain-fed' ? 'selected' : ''}>Rain-fed (Monsoon)</option>
                                <option value="River / Stream" ${crop.irrigationSource === 'River / Stream' ? 'selected' : ''}>River / Stream</option>
                                <option value="Farm Pond / Tank" ${crop.irrigationSource === 'Farm Pond / Tank' ? 'selected' : ''}>Farm Pond / Tank</option>
                                <option value="Other" ${crop.irrigationSource === 'Other' ? 'selected' : ''}>Other</option>
                            </select>
                            <svg class="select-arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M6 9l6 6 6-6"/>
                            </svg>
                        </div>
                    </div>
                </div>

                <!-- Row 3: Variety, Season, Status -->
                <div class="form-grid-3col" style="margin-top: 14px;">
                    <div class="form-group-field">
                        <label class="field-label">Variety / Cultivar <span class="opt-indicator">(Optional)</span></label>
                        <input type="text" class="field-input crop-variety-field" placeholder="e.g. Sona Masoori, HD-2967" value="${escapeHtml(crop.variety || '')}">
                    </div>

                    <div class="form-group-field">
                        <label class="field-label">Growing Season <span class="req-indicator">*</span></label>
                        <div class="select-control-wrap">
                            <select class="field-select crop-season-field" required>
                                <option value="Kharif" ${crop.season === 'Kharif' || !crop.season ? 'selected' : ''}>Kharif (Monsoon)</option>
                                <option value="Rabi" ${crop.season === 'Rabi' ? 'selected' : ''}>Rabi (Winter)</option>
                                <option value="Zaid" ${crop.season === 'Zaid' ? 'selected' : ''}>Zaid (Summer)</option>
                                <option value="Year-round" ${crop.season === 'Year-round' ? 'selected' : ''}>Year-round</option>
                            </select>
                            <svg class="select-arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M6 9l6 6 6-6"/>
                            </svg>
                        </div>
                    </div>

                    <div class="form-group-field">
                        <label class="field-label">Crop Status <span class="req-indicator">*</span></label>
                        <div class="select-control-wrap">
                            <select class="field-select crop-status-field" required>
                                <option value="growing" ${crop.status === 'growing' || !crop.status ? 'selected' : ''}>Active / Growing</option>
                                <option value="planned" ${crop.status === 'planned' ? 'selected' : ''}>Planned / Upcoming</option>
                                <option value="ready" ${crop.status === 'ready' ? 'selected' : ''}>Ready for Harvest</option>
                            </select>
                            <svg class="select-arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M6 9l6 6 6-6"/>
                            </svg>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');

        // Attach dynamic event handlers
        cropsContainer.querySelectorAll('.btn-remove-crop-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                saveCurrentCropValuesFromDOM();
                cropsData.splice(idx, 1);
                renderCropCards();
                updateAcreageTracker();
            });
        });

        cropsContainer.querySelectorAll('.crop-name-field').forEach((input) => {
            input.addEventListener('input', (e) => {
                const preview = e.target.closest('.crop-card-component').querySelector('.crop-card-name-preview');
                if (preview) preview.textContent = e.target.value.trim() || 'Unnamed Crop';
            });
        });

        cropsContainer.querySelectorAll('.crop-area-field').forEach(input => {
            input.addEventListener('input', () => {
                const card = input.closest('.crop-card-component');
                const badge = card?.querySelector('.crop-card-area-badge');
                const val = parseFloat(input.value) || 0;
                if (badge) {
                    badge.textContent = val > 0 ? `${val} ${currentUnit}` : '';
                }
                updateAcreageTracker();
            });
        });

        cropsContainer.querySelectorAll('.crop-soil-field, .crop-irrigation-field, .crop-season-field, .crop-status-field').forEach(el => {
            el.addEventListener('change', saveCurrentCropValuesFromDOM);
        });

        updateAcreageTracker();
    }

    // Automatic calculation of total land area from individual crops
    function updateAcreageTracker() {
        const unit = document.getElementById('farmAreaUnit')?.value || 'Acres';

        let totalCalculatedArea = 0;
        if (cropsContainer) {
            cropsContainer.querySelectorAll('.crop-area-field').forEach(input => {
                const val = parseFloat(input.value) || 0;
                totalCalculatedArea += val;
            });
        }

        const allocatedEl = document.getElementById('trackerAllocatedVal');
        const unitEl = document.getElementById('trackerUnitVal');
        const badgeEl = document.getElementById('trackerBadgeStatus');

        const formattedTotal = totalCalculatedArea.toFixed(1).replace(/\.0$/, '');

        if (allocatedEl) allocatedEl.textContent = formattedTotal;
        if (unitEl) unitEl.textContent = unit;

        if (badgeEl) {
            const count = cropsContainer ? cropsContainer.querySelectorAll('.crop-card-component').length : cropsData.length;
            if (totalCalculatedArea > 0) {
                badgeEl.innerHTML = `<span>✓ Total Farm Area: <strong>${formattedTotal} ${unit}</strong> automatically calculated across ${count} crop${count > 1 ? 's' : ''}</span>`;
            } else {
                badgeEl.innerHTML = `<span>Enter allocated area for each crop below to calculate total farm size</span>`;
            }
        }
    }

    const addCropBtn = document.getElementById('btnAddCropCard');
    if (addCropBtn) {
        addCropBtn.addEventListener('click', () => {
            saveCurrentCropValuesFromDOM();
            cropsData.push({
                cropName: '',
                area: '',
                soilType: 'Alluvial Soil',
                irrigationSource: 'Borewell',
                variety: '',
                season: 'Kharif',
                status: 'growing'
            });
            renderCropCards();
            const newCards = cropsContainer.querySelectorAll('.crop-card-component');
            const lastCard = newCards[newCards.length - 1];
            if (lastCard) {
                lastCard.querySelector('.crop-name-field')?.focus();
            }
        });
    }

    // Quick Crop Chips One-Tap Action
    document.querySelectorAll('.crop-chip').forEach(chip => {
        chip.addEventListener('click', (e) => {
            const cropName = e.currentTarget.dataset.crop;
            saveCurrentCropValuesFromDOM();

            const emptyIdx = cropsData.findIndex(c => !c.cropName);
            if (emptyIdx !== -1) {
                cropsData[emptyIdx].cropName = cropName;
            } else {
                cropsData.push({
                    cropName,
                    area: '',
                    soilType: 'Alluvial Soil',
                    irrigationSource: 'Borewell',
                    variety: '',
                    season: 'Kharif',
                    status: 'growing'
                });
            }
            renderCropCards();
            updateAcreageTracker();
        });
    });

    const areaUnitSelect = document.getElementById('farmAreaUnit');
    if (areaUnitSelect) {
        areaUnitSelect.addEventListener('change', () => {
            renderCropCards();
            updateAcreageTracker();
        });
    }

    // =========================================================================
    // Support Option Cards Checkboxes
    // =========================================================================
    document.querySelectorAll('.support-option-card input[type="checkbox"]').forEach(cb => {
        cb.addEventListener('change', () => {
            const card = cb.closest('.support-option-card');
            if (card) {
                if (cb.checked) {
                    card.classList.add('active');
                } else {
                    card.classList.remove('active');
                }
            }
        });
    });

    // =========================================================================
    // Multi-Step Stepper Navigation & Validation
    // =========================================================================
    function setStep(step) {
        currentStep = step;

        // Toggle Panes
        for (let i = 1; i <= 4; i++) {
            const pane = document.getElementById(`paneStep${i}`);
            if (pane) {
                pane.style.display = i === currentStep ? 'block' : 'none';
            }
            const indicator = document.getElementById(`stepIndicator${i}`);
            if (indicator) {
                indicator.classList.remove('active', 'completed');
                if (i === currentStep) {
                    indicator.classList.add('active');
                } else if (i < currentStep) {
                    indicator.classList.add('completed');
                }
            }
        }

        // Scroll smoothly to top of form card
        const card = document.querySelector('.form-sheet-card');
        if (card) {
            const rect = card.getBoundingClientRect();
            if (rect.top < 0 || rect.top > 200) {
                card.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }
    }

    function validateStep(step) {
        if (step === 1) {
            const name = document.getElementById('farmerFullName')?.value.trim();
            const phone = document.getElementById('farmerPhone')?.value.trim();
            if (!name) {
                document.getElementById('farmerFullName')?.focus();
                showToast('Please enter your full name.', 'error');
                return false;
            }
            if (!phone) {
                document.getElementById('farmerPhone')?.focus();
                showToast('Please enter your phone number.', 'error');
                return false;
            }
            const phoneClean = phone.replace(/[\s\-]/g, '');
            if (!/^[0-9]{10,15}$/.test(phoneClean)) {
                document.getElementById('farmerPhone')?.focus();
                showToast('Please enter a valid 10 to 15 digit mobile number.', 'error');
                return false;
            }
            return true;
        }

        if (step === 2) {
            const farmName = document.getElementById('farmName')?.value.trim();
            const village = document.getElementById('farmVillage')?.value.trim();
            const district = document.getElementById('farmDistrict')?.value.trim();
            const state = document.getElementById('farmState')?.value.trim();
            const pinCode = document.getElementById('farmPinCode')?.value.trim();
            const exp = document.getElementById('farmingExperience')?.value;

            if (!farmName) {
                document.getElementById('farmName')?.focus();
                showToast('Please enter your farm or estate name.', 'error');
                return false;
            }
            if (!village) {
                document.getElementById('farmVillage')?.focus();
                showToast('Please enter your village or town name.', 'error');
                return false;
            }
            if (!district) {
                document.getElementById('farmDistrict')?.focus();
                showToast('Please enter your district.', 'error');
                return false;
            }
            if (!state) {
                document.getElementById('farmState')?.focus();
                showToast('Please enter your state.', 'error');
                return false;
            }
            if (!pinCode || !/^[0-9]{6}$/.test(pinCode)) {
                document.getElementById('farmPinCode')?.focus();
                showToast('Please enter a valid 6-digit postal PIN code.', 'error');
                return false;
            }
            if (exp === '' || exp === null || parseInt(exp, 10) < 0) {
                document.getElementById('farmingExperience')?.focus();
                showToast('Please enter your years of farming experience.', 'error');
                return false;
            }
            return true;
        }

        if (step === 3) {
            saveCurrentCropValuesFromDOM();
            if (!cropsData || cropsData.length === 0) {
                showToast('Please add at least one crop grown on your farm.', 'error');
                return false;
            }
            for (let i = 0; i < cropsData.length; i++) {
                const c = cropsData[i];
                if (!c.cropName || !c.cropName.trim()) {
                    showToast(`Please enter the name for Crop #${i + 1}`, 'error');
                    return false;
                }
                const areaNum = parseFloat(c.area);
                if (!c.area || isNaN(areaNum) || areaNum <= 0) {
                    showToast(`Please enter a valid allocated area (> 0) for Crop #${i + 1} (${c.cropName})`, 'error');
                    return false;
                }
                if (!c.soilType) {
                    showToast(`Please select a soil type for Crop #${i + 1} (${c.cropName})`, 'error');
                    return false;
                }
                if (!c.irrigationSource) {
                    showToast(`Please select an irrigation source for Crop #${i + 1} (${c.cropName})`, 'error');
                    return false;
                }
            }
            return true;
        }

        return true;
    }

    // Step 1 -> Step 2
    const btnContinue1 = document.getElementById('btnContinueStep1');
    if (btnContinue1) {
        btnContinue1.addEventListener('click', () => {
            if (validateStep(1)) setStep(2);
        });
    }

    // Step 2 -> Step 3
    const btnContinue2 = document.getElementById('btnContinueStep2');
    if (btnContinue2) {
        btnContinue2.addEventListener('click', () => {
            if (validateStep(2)) setStep(3);
        });
    }
    const btnBack2 = document.getElementById('btnBackStep2');
    if (btnBack2) {
        btnBack2.addEventListener('click', () => setStep(1));
    }

    // Step 3 -> Step 4
    const btnContinue3 = document.getElementById('btnContinueStep3');
    if (btnContinue3) {
        btnContinue3.addEventListener('click', () => {
            if (validateStep(3)) setStep(4);
        });
    }
    const btnBack3 = document.getElementById('btnBackStep3');
    if (btnBack3) {
        btnBack3.addEventListener('click', () => setStep(2));
    }

    // Step 4 Back
    const btnBack4 = document.getElementById('btnBackStep4');
    if (btnBack4) {
        btnBack4.addEventListener('click', () => setStep(3));
    }

    // =========================================================================
    // Final Form Submission
    // =========================================================================
    const profileForm = document.getElementById('completeProfileForm');
    const submitBtn = document.getElementById('btnSubmitCompleteProfile');

    if (profileForm) {
        profileForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            // Validate all 4 steps
            for (let s = 1; s <= 3; s++) {
                if (!validateStep(s)) {
                    setStep(s);
                    return;
                }
            }

            saveCurrentCropValuesFromDOM();

            const rawFullName = document.getElementById('farmerFullName')?.value.trim() || '';
            const finalFullName = cleanName(rawFullName);
            const cropsList = cropsData.map(c => c.cropName.trim()).filter(Boolean);
            const selectedReqs = Array.from(document.querySelectorAll('input[name="farmRequirements"]:checked')).map(cb => cb.value);

            // Calculate total farm area automatically from crops
            const calculatedTotalArea = cropsData.reduce((acc, c) => acc + (parseFloat(c.area) || 0), 0);

            const profilePayload = {
                fullName: finalFullName,
                phone: document.getElementById('farmerPhone')?.value.trim() || '',
                email: document.getElementById('farmerEmail')?.value.trim() || '',
                preferredLanguage: document.getElementById('preferredLanguage')?.value || 'English',
                farmName: document.getElementById('farmName')?.value.trim() || '',
                location: {
                    villageTown: document.getElementById('farmVillage')?.value.trim() || '',
                    district: document.getElementById('farmDistrict')?.value.trim() || '',
                    state: document.getElementById('farmState')?.value.trim() || '',
                    pinCode: document.getElementById('farmPinCode')?.value.trim() || '',
                },
                farmArea: calculatedTotalArea,
                farmAreaUnit: document.getElementById('farmAreaUnit')?.value || 'Acres',
                ownership: document.getElementById('landOwnership')?.value || 'Owned',
                farmingMethod: document.getElementById('farmingMethod')?.value || 'Conventional',
                farmingExperience: parseInt(document.getElementById('farmingExperience')?.value || '0', 10),
                workersRequired: parseInt(document.getElementById('workersRequired')?.value || '0', 10) || 0,
                crops: cropsData,
                cropsGrown: cropsList,
                primaryCrop: cropsList[0] || '',
                requirements: selectedReqs,
                notes: document.getElementById('farmNotes')?.value.trim() || ''
            };

            console.log('Submitting complete farmer profile:', profilePayload);

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = `
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="spin-icon">
                        <line x1="12" y1="2" x2="12" y2="6"></line>
                        <line x1="12" y1="18" x2="12" y2="22"></line>
                        <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
                        <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
                        <line x1="2" y1="12" x2="6" y2="12"></line>
                        <line x1="18" y1="12" x2="22" y2="12"></line>
                        <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line>
                        <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line>
                    </svg>
                    <span>Saving Profile & Synchronizing Crops...</span>
                `;
            }

            try {
                const updatedUser = await api.updateFarmerProfile(parseInt(userId, 10), profilePayload);
                console.log('Farmer profile successfully saved:', updatedUser);

                // Update local storage
                localStorage.setItem('userName', finalFullName);
                localStorage.setItem('farmerProfileCompleted', 'true');
                sessionStorage.removeItem('registrationUser');

                showToast('Farmer profile completed! Your farm and crops are now ready.', 'success');

                setTimeout(() => {
                    window.location.href = '../farmer-dashboard/index.html';
                }, 1200);

            } catch (error) {
                console.error('Failed to complete farmer profile:', error);
                showToast(error.message || 'Failed to save farmer profile. Please check your data and retry.', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = `
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                            <polyline points="22 4 12 14.01 9 11.01"></polyline>
                        </svg>
                        <span>Complete Farmer Profile</span>
                    `;
                }
            }
        });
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

    // Initialize Page
    await loadUserData();
});
