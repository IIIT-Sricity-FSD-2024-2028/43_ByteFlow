document.addEventListener('DOMContentLoaded', async () => {
    const userId = localStorage.getItem('userId');
    const userRole = localStorage.getItem('userRole');

    // Tab Switching
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabPanes.forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            const target = btn.dataset.tab;
            const pane = document.getElementById(target);
            if (pane) pane.classList.add('active');
        });
    });

    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value || '—';
    };

    let currentUser = null;

    async function loadFarmerFullProfile() {
        if (!userId) return;
        try {
            currentUser = await api.getUser(parseInt(userId, 10));
            console.log('Farmer profile data:', currentUser);
            if (!currentUser) return;

            const name = cleanName(currentUser.name);

            // Personal Info
            setText('fullName', name);
            setText('fullNameDisplay', name || 'Farmer Profile');
            setText('email', currentUser.email);
            setText('phone', currentUser.phone);

            const avatar = document.getElementById('avatar');
            if (avatar && name) {
                const initials = name.split(/\s+/).map(n => n[0]).join('').toUpperCase();
                avatar.textContent = initials;
            }

            const fp = currentUser.farmerProfile || {};

            setText('prefLanguage', fp.preferredLanguage);

            // Farm Info
            setText('farmNameVal', fp.farmName);
            const locParts = [
                fp.location?.villageTown,
                fp.location?.district,
                fp.location?.state,
                fp.location?.pinCode
            ].filter(Boolean);
            setText('farmLocationVal', locParts.length > 0 ? locParts.join(', ') : '—');
            setText('farmAreaVal', fp.farmArea ? `${fp.farmArea} ${fp.farmAreaUnit || 'Acres'}` : '—');
            setText('ownershipVal', fp.ownership || 'Owned');

            // Render Multi-Crops
            const cropsContainer = document.getElementById('cropsDisplayContainer');
            if (cropsContainer) {
                if (Array.isArray(fp.crops) && fp.crops.length > 0) {
                    cropsContainer.innerHTML = fp.crops.map(c => `
                        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center;">
                            <div>
                                <strong style="color: #0F172A; font-size: 14px;">🌾 ${c.cropName || 'Crop'}</strong>
                                ${c.variety ? `<span style="color: #64748B; font-size: 12px; margin-left: 6px;">(${c.variety})</span>` : ''}
                                ${c.soilType ? `<span style="color: #475569; font-size: 12px; margin-left: 6px; background:#F1F5F9; padding:2px 6px; border-radius:4px;">Soil: ${c.soilType}</span>` : ''}
                            </div>
                            <div style="display: flex; gap: 8px; align-items: center;">
                                <span style="background: #E0F2FE; color: #0369A1; font-size: 12px; font-weight: 600; padding: 2px 8px; border-radius: 12px;">${c.season || 'Kharif'}</span>
                                <span style="background: #DCFCE7; color: #15803D; font-size: 13px; font-weight: 700; padding: 4px 10px; border-radius: 6px;">${c.area} Acres</span>
                            </div>
                        </div>
                    `).join('');
                } else if (fp.cropsGrown) {
                    const list = Array.isArray(fp.cropsGrown) ? fp.cropsGrown : fp.cropsGrown.split(',');
                    cropsContainer.innerHTML = list.map(c => `
                        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 8px 12px; font-weight: 600; color: #334155;">
                            🌾 ${c.trim()}
                        </div>
                    `).join('');
                } else {
                    cropsContainer.innerHTML = `<span class="detail-value">&mdash;</span>`;
                }
            }

            // Farming Details
            setText('experienceVal', fp.farmingExperience ? `${fp.farmingExperience} Years` : '—');
            setText('methodVal', fp.farmingMethod);
            setText('irrigationVal', fp.irrigationSource);
            setText('workersVal', fp.workersRequired);

            // Support Requirements
            setText('requirementsVal', Array.isArray(fp.requirements) && fp.requirements.length > 0 ? fp.requirements.join(' • ') : '—');

            // Supervision Details
            await loadSupervisionDetails();

        } catch (err) {
            console.error('Failed to load full farmer profile:', err);
        }
    }

    async function loadSupervisionDetails() {
        try {
            const requests = await api.getMyFarmerSupervisions();
            if (Array.isArray(requests) && requests.length > 0) {
                const activeOrLatest = requests.find(r => r.status === 'accepted') || requests[requests.length - 1];
                setText('subPackage', activeOrLatest.planSnapshot?.title || 'Supervision Plan');
                setText('subTotalPrice', activeOrLatest.planSnapshot?.price ? `₹${activeOrLatest.planSnapshot.price}` : '—');
                setText('subStatus', activeOrLatest.status ? activeOrLatest.status.toUpperCase() : '—');
                setText('subDuration', activeOrLatest.planSnapshot?.duration || '3 Months');
                setText('subCycle', activeOrLatest.billingCycle ? activeOrLatest.billingCycle.toUpperCase() : 'MONTHLY');
                setText('subStartDate', activeOrLatest.startDate || activeOrLatest.requestedStartDate || '—');

                if (activeOrLatest.supervisorName) {
                    setText('supName', activeOrLatest.supervisorName);
                }

                if (activeOrLatest.supervisorId) {
                    try {
                        const supervisor = await api.getUser(activeOrLatest.supervisorId);
                        if (supervisor) {
                            setText('supName', supervisor.name);
                            setText('supEmail', supervisor.email);
                            setText('supPhone', supervisor.phone);
                            setText('supQualification', supervisor.qualification || 'Agricultural Specialist');
                            setText('supExperience', supervisor.experience || '5+ Years');
                            setText('supServiceArea', supervisor.serviceArea || supervisor.district || 'Regional');
                        }
                    } catch (e) {}
                }
            } else if (currentUser?.assignedSupervisorId) {
                try {
                    const supervisor = await api.getUser(currentUser.assignedSupervisorId);
                    if (supervisor) {
                        setText('supName', supervisor.name);
                        setText('supEmail', supervisor.email);
                        setText('supPhone', supervisor.phone);
                        setText('subStatus', 'ACTIVE');
                    }
                } catch (e) {}
            }
        } catch (e) {
            console.error('Failed to load supervision details:', e);
        }
    }

    const cleanName = (n) => {
        if (!n) return '';
        const parts = String(n).trim().split(/\s+/).filter(Boolean);
        if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) {
            return parts[0];
        }
        return n.trim();
    };

    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (window.history.length > 1 && document.referrer && !document.referrer.includes('login') && !document.referrer.includes('register')) {
                window.history.back();
            } else {
                window.location.href = '../farmer-dashboard/index.html';
            }
        });
    }

    const editBtn = document.getElementById('editFullProfileBtn');
    if (editBtn) {
        editBtn.addEventListener('click', () => {
            window.location.href = '../complete-farmer-profile/index.html?edit=true';
        });
    }

    loadFarmerFullProfile();
});
