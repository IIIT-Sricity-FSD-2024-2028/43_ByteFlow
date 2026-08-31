document.addEventListener('DOMContentLoaded', async function() {
    let currentUser = null;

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
        } else if (userRole === 'Admin') {
            window.location.href = '../admin-dashboard/index.html';
        }
        return;
    }

    function cleanName(raw) {
        if (!raw) return '';
        const trimmed = String(raw).trim();
        const parts = trimmed.split(/\s+/).filter(Boolean);
        if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) {
            return parts[0];
        }
        return trimmed;
    }

    async function loadUserData() {
        try {
            currentUser = await api.getUser(parseInt(userId, 10));
        } catch (err) {
            console.error('Failed to load user info:', err);
        }

        const regUserRaw = sessionStorage.getItem('registrationUser');
        let regUser = {};
        try {
            if (regUserRaw) regUser = JSON.parse(regUserRaw);
        } catch (e) {}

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
        }
    }

    const profileForm = document.getElementById('completeProfileForm');
    const submitBtn = document.getElementById('btnSubmitCompleteProfile');

    if (profileForm) {
        profileForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            const profilePayload = {
                fullName: cleanName(document.getElementById('farmerFullName')?.value.trim() || ''),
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
                farmAreaUnit: document.getElementById('farmAreaUnit')?.value || 'Acres',
                ownership: document.getElementById('landOwnership')?.value || 'Owned',
                farmingMethod: document.getElementById('farmingMethod')?.value || 'Conventional',
                farmingExperience: parseInt(document.getElementById('farmingExperience')?.value || '0', 10),
                workersRequired: parseInt(document.getElementById('workersRequired')?.value || '0', 10) || 0,
                notes: document.getElementById('farmNotes')?.value.trim() || ''
            };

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
                    <span>Saving Profile...</span>
                `;
            }

            try {
                await api.updateFarmerProfile(parseInt(userId, 10), profilePayload);

                localStorage.setItem('userName', profilePayload.fullName);
                localStorage.setItem('farmerProfileCompleted', 'true');
                sessionStorage.removeItem('registrationUser');

                showToast('Farmer profile saved successfully!', 'success');

                const urlParams = new URLSearchParams(window.location.search);
                const isEdit = urlParams.get('edit') === 'true';
                const redirectUrl = isEdit
                    ? '../profile-settings-farmer/index.html'
                    : '../farmer-dashboard/index.html';

                window.location.href = redirectUrl;
            } catch (error) {
                console.error('Failed to complete farmer profile:', error);
                
                const isSessionExpired = error.name === 'SessionExpiredError' || 
                    (error.message && error.message.includes('session expired'));
                
                if (isSessionExpired) {
                    localStorage.setItem('farmerProfileCompleted', 'true');
                    sessionStorage.removeItem('registrationUser');
                    showToast('Profile saved. Please log in again.', 'warning');
                    setTimeout(() => {
                        window.location.href = '../farmer-login/index.html';
                    }, 1500);
                } else {
                    showToast(error.message || 'Failed to save farmer profile. Please try again.', 'error');
                }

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

    const backBtn = document.getElementById('profileBackBtn');
    if (backBtn) {
        backBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const urlParams = new URLSearchParams(window.location.search);
            const isEdit = urlParams.get('edit') === 'true';
            if (isEdit) {
                window.location.href = '../profile-settings-farmer/index.html';
            } else if (currentUser && currentUser.farmerProfileCompleted) {
                window.location.href = '../farmer-dashboard/index.html';
            } else if (window.history.length > 1 && document.referrer && !document.referrer.includes('complete-farmer-profile')) {
                window.history.back();
            } else {
                window.location.href = '../farmer-dashboard/index.html';
            }
        });
    }

    await loadUserData();
});
