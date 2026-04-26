/**
 * Farmer Wage Management - Payment Processing
 * Uses backend API for wage calculations
 */

let wagesData = [];
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    await loadWages();
    attachEventHandlers();

    async function loadWages() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            const users = await api.getUsers();
            const workers = users.filter(u => u.role === 'WORKER');
            
            const wagesPromises = workers.map(async worker => {
                try {
                    const wages = await api.getWages(worker.id);
                    return { worker, wages: wages || [] };
                } catch {
                    return { worker, wages: [] };
                }
            });
            
            const results = await Promise.all(wagesPromises);
            wagesData = results;
            
            renderPaymentHistory();
            renderEarnings();
        } catch (error) {
            console.error('Failed to load wages:', error);
        } finally {
            isLoading = false;
        }
    }

    function renderPaymentHistory() {
        const list = document.getElementById('historyList');
        if (!list) return;

        if (wagesData.length === 0) {
            list.innerHTML = '<div class="no-data">No payment history</div>';
            return;
        }

        list.innerHTML = wagesData.slice(0, 10).map((item, index) => {
            const totalAmount = item.wages.reduce((sum, w) => sum + (w.amount || 0), 0);
            const month = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            
            return `
                <div class="history-card ${index === 0 ? 'latest' : ''}">
                    <div class="history-info">
                        <span class="history-month">${month}</span>
                        <span class="history-date">${new Date().toLocaleDateString()} • ${item.wages.length} workers</span>
                    </div>
                    <div style="text-align: right;">
                        <div class="history-amount">₹${totalAmount.toLocaleString()}</div>
                        <span class="history-status paid">paid</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderEarnings() {
        const list = document.getElementById('earningsList');
        if (!list) return;

        const totalWages = wagesData.reduce((sum, w) => sum + (w.wages?.length || 0), 0);
        const totalAmount = wagesData.reduce((sum, w) => 
            sum + w.wages?.reduce((s, wage) => s + (wage.amount || 0), 0) || 0, 0);

        const earningsData = [
            { label: "Base Salary", value: `₹${(totalAmount * 0.7).toLocaleString()}` },
            { label: "Overtime", value: `₹${(totalAmount * 0.15).toLocaleString()}` },
            { label: "Bonuses", value: `₹${(totalAmount * 0.1).toLocaleString()}` },
            { label: "Deductions", value: `-₹${(totalAmount * 0.05).toLocaleString()}`, positive: false },
            { label: "Total Payout", value: `₹${totalAmount.toLocaleString()}`, positive: true }
        ];

        list.innerHTML = earningsData.map(item => `
            <div class="earning-item">
                <span class="earning-label">${item.label}</span>
                <span class="earning-value ${item.positive ? 'positive' : ''}">${item.value}</span>
            </div>
        `).join('');
    }

    function attachEventHandlers() {
        const paymentForm = document.getElementById('paymentForm');
        
        if (paymentForm) {
            paymentForm.addEventListener('submit', async function(e) {
                e.preventDefault();
                
                const month = document.getElementById('paymentMonth')?.value;
                const type = document.getElementById('paymentType')?.value;
                const amount = document.getElementById('totalAmount')?.value;
                const method = document.getElementById('paymentMethod')?.value;

                if (!month || !amount) {
                    showToast('Please fill in all fields', 'error');
                    return;
                }

                try {
                    const calculateData = {
                        month,
                        type,
                        amount: parseFloat(amount),
                        method
                    };

                    await api.calculateWage(calculateData);
                    showToast('Payment processed successfully!');
                    
                    const modal = document.getElementById('paymentModal');
                    if (modal) modal.classList.remove('show');
                    
                    paymentForm.reset();
                    await loadWages();
                } catch (error) {
                    console.error('Failed to process payment:', error);
                    showToast('Failed to process payment', 'error');
                }
            });
        }

        const paymentModal = document.getElementById('paymentModal');
        if (paymentModal) {
            paymentModal.addEventListener('click', function(e) {
                if (e.target === this) {
                    closePaymentModal();
                }
            });
        }
    }

    function openPaymentModal() {
        const modal = document.getElementById('paymentModal');
        if (modal) modal.classList.add('show');
    }

    function closePaymentModal() {
        const modal = document.getElementById('paymentModal');
        const form = document.getElementById('paymentForm');
        
        if (modal) modal.classList.remove('show');
        if (form) form.reset();
    }

    function showToast(message, type = 'success') {
        const toast = document.getElementById('successToast');
        if (toast) {
            if (type === 'error') toast.classList.add('error');
            toast.classList.add('show');
            setTimeout(() => {
                toast.classList.remove('show');
                if (type === 'error') toast.classList.remove('error');
            }, 3000);
        }
    }

    api.on('wages:change', () => loadWages());
    api.registerSocket('Farmer');
    
    setInterval(loadWages, 30000);
});