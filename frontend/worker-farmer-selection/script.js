document.addEventListener('DOMContentLoaded', async function() {
    let allFarmers = [];
    let myRequests = [];
    let isLoading = true;
    const searchInput = document.getElementById('searchInput');

    async function loadData() {
        const farmersList = document.getElementById('farmersList');
        farmersList.innerHTML = `
            <div class="loading-state">
                <div class="spinner"></div>
                <p>Loading available farmers...</p>
            </div>
        `;

        try {
            const [farmers, requests] = await Promise.all([
                api.getUsersByRole('Farmer'),
                api.getWorkerRequests().catch(() => [])
            ]);

            isLoading = false;
            allFarmers = (farmers || []).filter(f => f.farmerProfileCompleted);
            myRequests = requests || [];

            if (allFarmers.length === 0) {
                farmersList.innerHTML = `
                    <div class="empty-state">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                            <circle cx="9" cy="7" r="4"/>
                            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                        </svg>
                        <h3>No farmers available</h3>
                        <p>There are no registered farmers available at the moment.</p>
                    </div>
                `;
                return;
            }

            renderFarmers(allFarmers);
        } catch (error) {
            console.error('Failed to load data:', error);
            isLoading = false;
            farmersList.innerHTML = `
                <div class="empty-state">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="12" y1="8" x2="12" y2="12"/>
                        <line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <h3>Unable to load farmers</h3>
                    <p>Please check your connection and try again.</p>
                    <button onclick="loadData()">Retry</button>
                </div>
            `;
        }
    }

    function renderFarmers(farmers) {
        const list = document.getElementById('farmersList');

        if (!farmers || farmers.length === 0) {
            list.innerHTML = `
                <div class="empty-state">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <circle cx="11" cy="11" r="8"/>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"/>
                    </svg>
                    <h3>No farmers match your search</h3>
                    <p>Try a different search term.</p>
                </div>
            `;
            return;
        }

        list.innerHTML = farmers.map(farmer => {
            const request = myRequests.find(r => Number(r.farmerId) === Number(farmer.id));
            const status = request ? request.status : null;
            const initials = (farmer.name || 'F').split(' ').map(n => n[0] || '').join('').toUpperCase().slice(0, 2);

            let btnText = 'Request to Join';
            let btnClass = 'request-btn';
            let disabled = false;

            if (status === 'pending') {
                btnText = 'Pending...';
                btnClass = 'request-btn pending';
                disabled = true;
            } else if (status === 'accepted') {
                btnText = 'Assigned';
                btnClass = 'request-btn assigned';
                disabled = true;
            } else if (status === 'rejected') {
                btnText = 'Request to Join';
                btnClass = 'request-btn rejected';
                disabled = false;
            }

            const location = farmer.farmerProfile?.location
                ? [farmer.farmerProfile.location.villageTown, farmer.farmerProfile.location.district].filter(Boolean).join(', ')
                : (farmer.field || farmer.location || 'Location not specified');

            const farmName = farmer.farmerProfile?.farmName || farmer.farmerProfile?.fullName || '';

            return `
                <div class="farmer-card" data-id="${farmer.id}">
                    <div class="farmer-card-header">
                        <div class="farmer-avatar">${initials}</div>
                        <div class="farmer-info">
                            <div class="farmer-name">${escapeHtml(farmer.name || 'Unknown Farmer')}</div>
                            <div class="farmer-location">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                                    <circle cx="12" cy="10" r="3"/>
                                </svg>
                                ${escapeHtml(location)}
                            </div>
                        </div>
                    </div>
                    <div class="farmer-details">
                        ${farmName ? `
                        <div class="farmer-detail-row">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                                <polyline points="9 22 9 12 15 12 15 22"/>
                            </svg>
                            ${escapeHtml(farmName)}
                        </div>
                        ` : ''}
                        ${farmer.phone ? `
                        <div class="farmer-detail-row">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                            </svg>
                            ${escapeHtml(farmer.phone)}
                        </div>
                        ` : ''}
                    </div>
                    <button class="${btnClass}" data-farmer-id="${farmer.id}" ${disabled ? 'disabled' : ''}>
                        ${btnText}
                    </button>
                </div>
            `;
        }).join('');

        list.querySelectorAll('.request-btn:not([disabled])').forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const farmerId = parseInt(this.dataset.farmerId);
                await sendRequest(farmerId, this);
            });
        });
    }

    async function sendRequest(farmerId, btn) {
        btn.disabled = true;
        btn.textContent = 'Sending...';

        try {
            const result = await api.requestFarmer(farmerId);
            showToast('Request sent successfully!', 'success');
            btn.textContent = 'Pending...';
            btn.classList.remove('request-btn', 'rejected');
            btn.classList.add('request-btn', 'pending');
            myRequests.push(result);
        } catch (error) {
            console.error('Failed to send request:', error);
            showToast(error.message || 'Failed to send request. Please try again.', 'error');
            btn.disabled = false;
            btn.textContent = 'Request to Join';
        }
    }

    searchInput.addEventListener('input', function() {
        if (isLoading) return;
        const query = this.value.toLowerCase().trim();
        if (!query) {
            renderFarmers(allFarmers);
            return;
        }
        const filtered = allFarmers.filter(f => {
            const name = (f.name || '').toLowerCase();
            const farmName = (f.farmerProfile?.farmName || '').toLowerCase();
            const location = ((f.farmerProfile?.location?.villageTown || '') + ' ' + (f.farmerProfile?.location?.district || '')).toLowerCase();
            return name.includes(query) || farmName.includes(query) || location.includes(query);
        });
        renderFarmers(filtered);
    });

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
        toast.className = 'toast ' + type;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3500);
    }

    await loadData();
});
