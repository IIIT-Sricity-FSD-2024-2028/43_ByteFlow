document.addEventListener('DOMContentLoaded', async function() {
    const userId = localStorage.getItem('userId');
    const backBtn = document.getElementById('backBtn');

    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = '../farmer-dashboard/index.html';
        });
    }

    const renewBtn = document.getElementById('renewSubscriptionBtn');
    if (renewBtn) {
        renewBtn.addEventListener('click', () => {
            window.location.href = '../select-subscription/index.html?supervisorId=28';
        });
    }

    try {
        const user = await api.getUser(userId);
        if (user) {
            const fullNameEl = document.getElementById('fullName');
            const emailEl = document.getElementById('email');
            const phoneEl = document.getElementById('phone');
            const avatar = document.getElementById('avatar');

            if (fullNameEl) fullNameEl.textContent = user.name || 'Raman Patel';
            if (emailEl) emailEl.textContent = user.email || 'ramanPatel@farm.com';
            if (phoneEl) phoneEl.textContent = user.phone || '+91 98765 43210';
            if (avatar && user.name) {
                const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase();
                avatar.textContent = initials;
            }
        }
    } catch (err) {
        console.error('Failed to load profile:', err);
    }

    function getFarmDetails() {
        try {
            const raw = localStorage.getItem('farmDetails');
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            console.error('Failed to parse farm details:', err);
            return null;
        }
    }

    async function loadFarmDetailsFromServer() {
        const farmerId = localStorage.getItem('farmerId');
        if (!farmerId) return null;
        try {
            const farmer = await api.getFarmer(farmerId);
            if (!farmer) return null;
            return {
                location: farmer.location,
                landSize: farmer.land_area,
                soilType: farmer.soil_type,
                pastCrop: farmer.past_crop,
                waterSupply: farmer.water_source,
                ownership: farmer.land_ownership,
                landProblem: farmer.land_problem
            };
        } catch (err) {
            console.error('Failed to load farm details from server:', err);
            return null;
        }
    }

    function renderFarmDetails(farm) {
        if (!farm) return;
        const fields = {
            farmLocation: farm.location,
            farmLandSize: farm.landSize ? `${farm.landSize} acres` : null,
            farmSoilType: farm.soilType,
            farmPastCrop: farm.pastCrop,
            farmFinancialCondition: farm.financialCondition,
            farmWaterSupply: farm.waterSupply,
            farmOwnership: farm.ownership,
            farmSoilColour: farm.soilColour,
            farmLandProblem: farm.landProblem
        };
        for (const [id, value] of Object.entries(fields)) {
            const el = document.getElementById(id);
            if (el && value) el.textContent = value;
        }
    }

    renderFarmDetails(getFarmDetails());

    (async function initFarmDetails() {
        const local = getFarmDetails() || {};
        const server = await loadFarmDetailsFromServer() || {};
        renderFarmDetails({ ...server, ...local });
    })();

    function getSubscriptionDetails() {
        try {
            const raw = localStorage.getItem('subscriptionDetails');
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            console.error('Failed to parse subscription details:', err);
            return null;
        }
    }

    async function loadSubscriptionFromServer() {
        const farmerId = localStorage.getItem('farmerId');
        if (!farmerId) return null;
        try {
            const farmer = await api.getFarmer(farmerId);
            return (farmer && farmer.subscription) ? farmer.subscription : null;
        } catch (err) {
            console.error('Failed to load subscription from server:', err);
            return null;
        }
    }

    const CYCLE_LABELS = { monthly: 'Monthly', yearly: 'Yearly', '5-years': '5 Years' };

    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    function renderSubscription(sub) {
        if (!sub) {
            setText('subPackage', 'No subscription selected yet');
            setText('subDescription', '—');
            setText('subDuration', '—');
            setText('subFeatures', '—');
            setText('subCycle', '—');
            setText('subFarmSize', '—');
            setText('subTotalPrice', '—');
            setText('subStartDate', '—');
            setText('subStatus', '—');
            setText('subNotes', '—');
            return;
        }
        const plan = sub.planSnapshot || {};
        setText('subPackage', sub.packageName || plan.title || 'Supervision Package');
        setText('subDescription', plan.description || sub.description || '—');
        setText('subDuration', plan.duration || sub.duration || '—');
        setText('subFeatures', Array.isArray(plan.services) ? plan.services.join(', ') : (Array.isArray(sub.features) ? sub.features.join(', ') : (plan.services || '—')));
        setText('subCycle', CYCLE_LABELS[sub.billingCycle] || sub.cycleLabel || sub.billingCycle || '—');
        setText('subFarmSize', sub.farmSize ? `${sub.farmSize}` : '—');
        setText('subTotalPrice', sub.totalPrice != null ? `₹${Number(sub.totalPrice).toLocaleString('en-IN')}` : '—');
        setText('subStartDate', sub.requestedStartDate || '—');
        setText('subStatus', sub.status ? sub.status.charAt(0).toUpperCase() + sub.status.slice(1) : '—');
        setText('subNotes', sub.notes || '—');
    }

    function renderSupervisor(sup) {
        const box = document.getElementById('supervisorDetailsBox');
        if (!box) return;
        if (!sup) {
            setText('supName', 'No supervisor assigned yet');
            setText('supEmail', '—');
            setText('supPhone', '—');
            setText('supQualification', '—');
            setText('supExperience', '—');
            setText('supServiceArea', '—');
            return;
        }
        setText('supName', sup.name || sup.supervisorName || '—');
        setText('supEmail', sup.email || sup.supervisorEmail || '—');
        setText('supPhone', sup.phone || sup.supervisorPhone || '—');
        setText('supQualification', sup.qualification || '—');
        setText('supExperience', sup.experience || '—');
        setText('supServiceArea', sup.serviceArea || sup.location || sup.district || '—');
    }

    renderSubscription(getSubscriptionDetails());
    renderSupervisor(null);

    (async function initSubscription() {
        const local = getSubscriptionDetails();
        const server = await loadSubscriptionFromServer();
        renderSubscription(server || local);

        try {
            const requests = await api.getMyFarmerSupervisions();
            if (Array.isArray(requests) && requests.length > 0) {
                const latest = requests[requests.length - 1];
                renderSubscription({
                    packageName: latest.planSnapshot?.title,
                    planSnapshot: latest.planSnapshot,
                    billingCycle: latest.billingCycle,
                    farmSize: latest.farmSize,
                    totalPrice: latest.totalPrice,
                    requestedStartDate: latest.requestedStartDate,
                    status: latest.status,
                    notes: latest.notes,
                });

                if (latest.supervisorId) {
                    try {
                        const profile = await api.getSupervisorProfile(latest.supervisorId);
                        renderSupervisor(profile || latest);
                    } catch (e) {
                        renderSupervisor(latest);
                    }
                } else {
                    renderSupervisor(latest);
                }
            }
        } catch (err) {
            console.error('Failed to load supervision requests:', err);
        }
    })();

    const modal = document.getElementById('farmDetailsModal');
    const editBtn = document.getElementById('editFarmDetailsBtn');
    const closeFarmModal = document.getElementById('closeFarmModal');
    const cancelFarmModal = document.getElementById('cancelFarmModal');
    const farmDetailsForm = document.getElementById('farmDetailsForm');

    function openModal() {
        const farm = getFarmDetails() || {};
        const formValues = {
            editLocation: farm.location,
            editLandSize: farm.landSize,
            editSoilType: farm.soilType,
            editWaterSupply: farm.waterSupply,
            editOwnership: farm.ownership,
            editPastCrop: farm.pastCrop,
            editFinancialCondition: farm.financialCondition,
            editSoilColour: farm.soilColour,
            editLandProblem: farm.landProblem
        };
        for (const [id, value] of Object.entries(formValues)) {
            const el = document.getElementById(id);
            if (el && value) el.value = value;
        }
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeModal() {
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    }

    if (editBtn) {
        editBtn.addEventListener('click', openModal);
    }

    if (closeFarmModal) {
        closeFarmModal.addEventListener('click', closeModal);
    }

    if (cancelFarmModal) {
        cancelFarmModal.addEventListener('click', closeModal);
    }

    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                closeModal();
            }
        });
    }

    if (farmDetailsForm) {
        farmDetailsForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            const farmDetails = {
                location: document.getElementById('editLocation').value.trim(),
                landSize: document.getElementById('editLandSize').value,
                soilType: document.getElementById('editSoilType').value,
                pastCrop: document.getElementById('editPastCrop').value.trim(),
                financialCondition: document.getElementById('editFinancialCondition').value.trim(),
                waterSupply: document.getElementById('editWaterSupply').value,
                ownership: document.getElementById('editOwnership').value,
                soilColour: document.getElementById('editSoilColour').value.trim(),
                landProblem: document.getElementById('editLandProblem').value.trim() || 'None'
            };

            localStorage.setItem('farmDetails', JSON.stringify(farmDetails));
            renderFarmDetails(farmDetails);

            const farmerId = localStorage.getItem('farmerId');
            if (farmerId) {
                const farmerData = {
                    location: farmDetails.location,
                    land_area: farmDetails.landSize,
                    land_ownership: farmDetails.ownership,
                    soil_type: farmDetails.soilType,
                    water_source: farmDetails.waterSupply,
                    past_crop: farmDetails.pastCrop,
                    land_problem: farmDetails.landProblem
                };

                try {
                    await api.updateFarmer(farmerId, farmerData);
                    console.log('Farmer details updated on server:', farmerData);
                } catch (err) {
                    console.error('Failed to update farmer details on server:', err);
                }
            } else {
                console.warn('No farmerId found, farm details saved locally only.');
            }

            closeModal();
        });
    }
});
