/**
 * Worker My Wages - Personal Wage History
 * Loads wage data from backend API
 */

let wageData = [];
let workerId = null;
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const backBtn = document.getElementById('backBtn');
    const downloadBtn = document.getElementById('downloadBtn');

    workerId = parseInt(localStorage.getItem('userId'));
    
    await loadWages();
    attachEventHandlers();

    async function loadWages() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            if (workerId) {
                wageData = await api.getWages(workerId) || [];
            }
            
            renderWages();
            updateSummary();
        } catch (error) {
            console.error('Failed to load wages:', error);
            wageData = [];
            renderWages();
        } finally {
            isLoading = false;
        }
    }

    function formatCurrency(amount) {
        return '₹' + (amount || 0).toLocaleString('en-IN');
    }

    function calculateTotals() {
        const total = wageData.reduce((sum, item) => sum + (item.amount || 0), 0);
        const thisMonth = wageData
            .filter(item => {
                const date = new Date(item.createdAt || item.date);
                const now = new Date();
                return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
            })
            .reduce((sum, item) => sum + (item.amount || 0), 0);
        const pending = wageData
            .filter(item => item.status === 'pending')
            .reduce((sum, item) => sum + (item.amount || 0), 0);

        return { total, thisMonth, pending };
    }

    function updateSummary() {
        const { total, thisMonth, pending } = calculateTotals();
        
        const totalEl = document.getElementById('totalEarnings');
        const thisMonthEl = document.getElementById('thisMonth');
        const pendingEl = document.getElementById('pendingAmount');

        if (totalEl) totalEl.textContent = formatCurrency(total);
        if (thisMonthEl) thisMonthEl.textContent = formatCurrency(thisMonth);
        if (pendingEl) pendingEl.textContent = formatCurrency(pending);
    }

    function createWageCard(item) {
        const card = document.createElement('div');
        card.className = 'wage-card';
        card.dataset.status = item.status || 'pending';

        const date = item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN', { 
            day: 'numeric', 
            month: 'long', 
            year: 'numeric' 
        }) : (item.date || 'N/A');

        const daysWorked = item.daysWorked || item.workingDays || 0;
        const dailyRate = item.dailyRate || 0;
        const amount = item.amount || 0;
        const status = item.status || 'pending';

        card.innerHTML = `
            <div class="wage-card-top">
                <span class="wage-date">${date}</span>
                <span class="status-badge ${status}">${status}</span>
            </div>
            <div class="wage-details">
                <div class="wage-info">
                    <span class="wage-days">${daysWorked} days</span>
                    <span class="wage-breakdown">₹${dailyRate} × ${daysWorked} days</span>
                </div>
                <div class="wage-amount">
                    <span class="amount">${formatCurrency(amount)}</span>
                </div>
            </div>
            <div class="wage-action">
                <button class="btn-view-details" onclick="viewDetails(${item.id || 0}, '${date}', ${daysWorked}, ${dailyRate}, ${amount}, '${status}')">
                    View Details
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                </button>
            </div>
        `;

        return card;
    }

    function renderWages(filter = 'all') {
        const wageList = document.getElementById('wageList');
        if (!wageList) return;

        wageList.innerHTML = '';

        let filteredData = wageData;
        if (filter !== 'all') {
            filteredData = wageData.filter(item => item.status === filter);
        }

        if (filteredData.length === 0) {
            wageList.innerHTML = `
                <div class="empty-state">
                    <p>No payment records found</p>
                </div>
            `;
            return;
        }

        filteredData.forEach(item => {
            wageList.appendChild(createWageCard(item));
        });
    }

    window.viewDetails = function(id, date, days, rate, amount, status) {
        const detailDate = document.getElementById('detailDate');
        const detailDays = document.getElementById('detailDays');
        const detailRate = document.getElementById('detailRate');
        const detailAmount = document.getElementById('detailAmount');
        const detailStatus = document.getElementById('detailStatus');
        const detailsModal = document.getElementById('detailsModal');

        if (detailDate) detailDate.textContent = date;
        if (detailDays) detailDays.textContent = days + ' days';
        if (detailRate) detailRate.textContent = '₹' + rate;
        if (detailAmount) detailAmount.textContent = '₹' + amount;
        if (detailStatus) {
            detailStatus.textContent = status.charAt(0).toUpperCase() + status.slice(1);
            detailStatus.className = 'status-badge ' + status;
        }
        
        if (detailsModal) detailsModal.classList.add('active');
    };

    function attachEventHandlers() {
        if (backBtn) {
            backBtn.addEventListener('click', function() {
                window.location.href = '../index.html';
            });
        }

        if (downloadBtn) {
            downloadBtn.addEventListener('click', function() {
                dialog.info('Downloading wage report...', { title: 'Info' });
            });
        }

        const filterTabs = document.querySelectorAll('.filter-tab');
        filterTabs.forEach(tab => {
            tab.addEventListener('click', function() {
                filterTabs.forEach(t => t.classList.remove('active'));
                this.classList.add('active');
                const currentFilter = this.dataset.filter || 'all';
                renderWages(currentFilter);
            });
        });

        const closeModal = document.getElementById('closeModal');
        const closeModalBtn = document.getElementById('closeModalBtn');
        const detailsModal = document.getElementById('detailsModal');

        closeModal?.addEventListener('click', () => detailsModal?.classList.remove('active'));
        closeModalBtn?.addEventListener('click', () => detailsModal?.classList.remove('active'));
        
        detailsModal?.addEventListener('click', function(e) {
            if (e.target === this) this.classList.remove('active');
        });

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') detailsModal?.classList.remove('active');
        });
    }

    api.registerSocket('Worker', workerId);
    api.on('wages:change', () => loadWages());
    
    setInterval(loadWages, 30000);
});