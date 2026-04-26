/**
 * Worker My Wages v2 - Personal Wage History
 * Loads wage data from backend API
 */

let wageData = [];
let workerId = null;
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const backBtn = document.getElementById('backBtn');
    const monthFilter = document.getElementById('monthFilter');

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
        return { total };
    }

    function updateSummary() {
        const { total } = calculateTotals();
        
        const totalEl = document.getElementById('totalEarnings');
        if (totalEl) totalEl.textContent = formatCurrency(total);
    }

    function renderWages() {
        const wageList = document.getElementById('wageList');
        if (!wageList) return;

        if (wageData.length === 0) {
            wageList.innerHTML = '<div class="no-data">No payment records found</div>';
            return;
        }

        wageList.innerHTML = wageData.map(item => {
            const date = item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'N/A';
            const daysWorked = item.daysWorked || 0;
            const dailyRate = item.dailyRate || 0;
            const amount = item.amount || 0;
            const status = item.status || 'pending';

            return `
                <div class="wage-card">
                    <div class="wage-card-top">
                        <span class="wage-date">${date}</span>
                        <span class="status-badge ${status}">${status}</span>
                    </div>
                    <div class="wage-details">
                        <div class="wage-info">
                            <span class="wage-days">${daysWorked} days</span>
                        </div>
                        <div class="wage-amount">
                            <span class="amount">${formatCurrency(amount)}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function attachEventHandlers() {
        if (backBtn) {
            backBtn.addEventListener('click', function() {
                window.location.href = '../index.html';
            });
        }

        if (monthFilter) {
            monthFilter.addEventListener('change', function() {
                console.log('Filter changed to:', this.value);
                loadWages();
            });
        }
    }

    api.registerSocket('Worker', workerId);
    api.on('wages:change', () => loadWages());
    
    setInterval(loadWages, 30000);
});