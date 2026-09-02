// State management
let selectedWorker = null;
let selectedWorkerPayment = null;
let currentCalculation = null;
let allWorkers = [];
let pendingPayments = [];

// Initialize page
document.addEventListener('DOMContentLoaded', async () => {
    await loadSummary();
    await loadWorkers();
    await loadPendingPayments();
    setupAutoRefresh();
});

function setupAutoRefresh() {
    api.on('worker-payment:created', (data) => {
        showToast('New payment created', 'success');
        loadSummary();
        loadPendingPayments();
    });
    api.on('worker-payment:confirmed', (data) => {
        showToast('Payment confirmed successfully!', 'success');
        loadSummary();
        loadPendingPayments();
        if (selectedWorkerPayment && selectedWorkerPayment.id === data.data.id) {
            selectedWorkerPayment = data.data;
        }
    });
    api.on('worker-payment:cancelled', (data) => {
        showToast('Payment cancelled', 'info');
        loadSummary();
        loadPendingPayments();
    });
}

// Load summary data
async function loadSummary() {
    try {
        const summary = await api.getWorkerPaymentSummary();
        document.getElementById('pendingCount').textContent = summary.totalPending || 0;
        document.getElementById('workersPaid').textContent = summary.totalWorkersPaid || 0;
        document.getElementById('totalPaid').textContent = `₹${(summary.totalPaid || 0).toLocaleString()}`;
        document.getElementById('thisMonthPaid').textContent = `₹${(summary.thisMonthPaid || 0).toLocaleString()}`;
    } catch (error) {
        console.error('Failed to load summary:', error);
        document.getElementById('pendingCount').textContent = '0';
        document.getElementById('workersPaid').textContent = '0';
        document.getElementById('totalPaid').textContent = '₹0';
        document.getElementById('thisMonthPaid').textContent = '₹0';
    }
}

// Load workers assigned to this farmer
async function loadWorkers() {
    try {
        api.invalidateCacheFor('/users');
        const users = await api.getUsers();
        const userId = parseInt(localStorage.getItem('userId'));
        
        // Filter workers assigned to this farmer
        allWorkers = users.filter(u => 
            u.role === 'Worker' && 
            u.assignedFarmerId === userId
        );

        renderPaymentWorkers(allWorkers);
    } catch (error) {
        console.error('Failed to load workers:', error);
        document.getElementById('workersList').innerHTML = `
            <div class="empty-state">
                <p>Failed to load workers</p>
            </div>
        `;
    }
}

// Render payment workers list (selectable for payment)
function renderPaymentWorkers(workers) {
    const container = document.getElementById('workersList');
    if (!container) return;
    
    if (workers.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                    <circle cx="9" cy="7" r="4"/>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                </svg>
                <p>No workers assigned to you</p>
            </div>
        `;
        return;
    }

    container.innerHTML = workers.map(worker => `
        <div class="worker-card" onclick="selectWorker(${worker.id})" id="worker-${worker.id}">
            <div class="worker-avatar">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                    <circle cx="12" cy="7" r="4"/>
                </svg>
            </div>
            <div class="worker-info">
                <span class="worker-name">${worker.name || 'Worker'}</span>
                <span class="worker-phone">${worker.phone || 'No phone'}</span>
            </div>
            <div class="worker-wage">
                <span class="wage-label">Daily Rate</span>
                <span class="wage-value">₹${worker.dailyRate || 500}</span>
            </div>
        </div>
    `).join('');
}

// Filter workers by search
function filterWorkers() {
    const searchTerm = document.getElementById('workerSearch').value.toLowerCase();
    const filtered = allWorkers.filter(w => 
        (w.name && w.name.toLowerCase().includes(searchTerm)) ||
        (w.phone && w.phone.includes(searchTerm))
    );
    renderPaymentWorkers(filtered);
}

// Select a worker
async function selectWorker(workerId) {
    try {
        // Highlight selected worker
        document.querySelectorAll('.worker-card').forEach(card => {
            card.classList.remove('selected');
        });
        document.getElementById(`worker-${workerId}`).classList.add('selected');

        // Get worker details
        selectedWorker = allWorkers.find(w => w.id === workerId);
        
        // Show payment section
        document.getElementById('paymentSection').style.display = 'block';
        document.getElementById('selectedWorkerName').textContent = selectedWorker.name || 'Worker';
        document.getElementById('selectedWorkerPhone').textContent = selectedWorker.phone || '';

        // Set default period (current month)
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        document.getElementById('periodStart').value = firstDay.toISOString().split('T')[0];
        document.getElementById('periodEnd').value = now.toISOString().split('T')[0];

        // Reset calculation
        document.getElementById('calculationResults').style.display = 'none';
        currentCalculation = null;

        // Scroll to payment section
        document.getElementById('paymentSection').scrollIntoView({ behavior: 'smooth' });

        // Auto-calculate if dates are set
        await calculatePayment();

    } catch (error) {
        console.error('Failed to select worker:', error);
        showToast('Failed to select worker', 'error');
    }
}

// Calculate payment
async function calculatePayment() {
    if (!selectedWorker) return;

    const periodStart = document.getElementById('periodStart').value;
    const periodEnd = document.getElementById('periodEnd').value;

    if (!periodStart || !periodEnd) {
        document.getElementById('calculationResults').style.display = 'none';
        return;
    }

    try {
        const calculation = await api.calculateWorkerPayment({
            workerId: selectedWorker.id,
            periodStart,
            periodEnd
        });

        currentCalculation = calculation;

        // Update UI with calculation results
        document.getElementById('calcWageRate').textContent = `₹${calculation.wageRate}`;
        document.getElementById('calcEligibleDays').textContent = calculation.eligibleDays;
        document.getElementById('calcHoursWorked').textContent = calculation.totalHoursWorked.toFixed(1);
        document.getElementById('calcAmount').textContent = `₹${calculation.calculatedAmount.toLocaleString()}`;

        // Render attendance records
        const attendanceList = document.getElementById('attendanceRecordsList');
        if (calculation.attendanceRecords && calculation.attendanceRecords.length > 0) {
            attendanceList.innerHTML = calculation.attendanceRecords.map(a => `
                <div class="attendance-item">
                    <span class="attendance-date">${a.date}</span>
                    <span class="attendance-status">Present</span>
                    <span class="attendance-hours">${a.checkIn} - ${a.checkOut}</span>
                </div>
            `).join('');
        } else {
            attendanceList.innerHTML = '<p style="text-align:center;color:#9CA3AF;padding:12px;">No attendance records for this period</p>';
        }

        document.getElementById('calculationResults').style.display = 'block';

    } catch (error) {
        console.error('Failed to calculate payment:', error);
        showToast(error.message || 'Failed to calculate payment', 'error');
        document.getElementById('calculationResults').style.display = 'none';
    }
}

// Toggle attendance details visibility
function toggleAttendanceDetails() {
    const details = document.getElementById('attendanceDetails');
    const btn = document.querySelector('.toggle-attendance-btn');
    if (details.style.display === 'none') {
        details.style.display = 'block';
        btn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
            </svg>
            Hide Attendance Details
        `;
    } else {
        details.style.display = 'none';
        btn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
            </svg>
            View Attendance Details
        `;
    }
}

// Create payment record
async function createPayment() {
    if (!currentCalculation || currentCalculation.eligibleDays === 0) {
        showToast('Cannot create payment: No eligible days', 'error');
        return;
    }

    try {
        const payment = await api.createWorkerPayment({
            workerId: selectedWorker.id,
            periodStart: document.getElementById('periodStart').value,
            periodEnd: document.getElementById('periodEnd').value
        });

        selectedWorkerPayment = payment;
        showToast(`Payment of ₹${Number(payment.calculatedAmount).toLocaleString()} created for ${selectedWorker.name || 'Worker'}!`, 'success');
        
        // Immediately show confirmation modal
        showConfirmModal(payment);
        
        // Reload pending payments
        await loadPendingPayments();
        await loadSummary();

    } catch (error) {
        console.error('Failed to create payment:', error);
        showToast(error.message || 'Failed to create payment', 'error');
    }
}

// Show confirmation modal
function showConfirmModal(payment) {
    selectedWorkerPayment = payment;
    
    const summary = document.getElementById('modalPaymentSummary');
    summary.innerHTML = `
        <div class="payment-summary-row">
            <span class="summary-label">Worker</span>
            <span class="summary-value">${selectedWorker?.name || payment.worker?.name || 'Worker'}</span>
        </div>
        <div class="payment-summary-row">
            <span class="summary-label">Period</span>
            <span class="summary-value">${formatDate(payment.periodStart)} - ${formatDate(payment.periodEnd)}</span>
        </div>
        <div class="payment-summary-row">
            <span class="summary-label">Wage Rate</span>
            <span class="summary-value">₹${payment.wageRate}/day</span>
        </div>
        <div class="payment-summary-row">
            <span class="summary-label">Eligible Days</span>
            <span class="summary-value">${payment.eligibleDays}</span>
        </div>
        <div class="payment-summary-row total">
            <span class="summary-label">Amount</span>
            <span class="summary-value">₹${Number(payment.calculatedAmount).toLocaleString()}</span>
        </div>
    `;

    document.getElementById('confirmModal').classList.add('active');
}

// Confirm payment
async function confirmPayment() {
    if (!selectedWorkerPayment) return;

    try {
        const paymentMethod = document.getElementById('paymentMethod').value;
        const transactionRef = document.getElementById('transactionRef').value;
        const notes = document.getElementById('paymentNotes').value;

        const confirmed = await api.confirmWorkerPayment(selectedWorkerPayment.id, {
            paymentMethod,
            transactionRef,
            notes
        });

        const workerName = selectedWorker?.name || 'Worker';
        const amount = Number(confirmed.calculatedAmount || confirmed.actualAmount || 0).toLocaleString();
        showToast(`Payment of ₹${amount} to ${workerName} completed successfully!`, 'success');
        closeConfirmModal();
        
        // Reset UI
        hidePaymentSection();
        await loadPendingPayments();
        await loadSummary();

    } catch (error) {
        console.error('Failed to confirm payment:', error);
        showToast(error.message || 'Failed to confirm payment', 'error');
    }
}

// Close confirmation modal
function closeConfirmModal() {
    document.getElementById('confirmModal').classList.remove('active');
    document.getElementById('transactionRef').value = '';
    document.getElementById('paymentNotes').value = '';
}

// Load pending payments
async function loadPendingPayments() {
    try {
        pendingPayments = await api.getWorkerPaymentsPending();
        renderPendingPayments();
    } catch (error) {
        console.error('Failed to load pending payments:', error);
        pendingPayments = [];
        renderPendingPayments();
    }
}

// Render pending payments
function renderPendingPayments() {
    const container = document.getElementById('pendingPaymentsList');

    if (pendingPayments.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                </svg>
                <p>No pending payments</p>
            </div>
        `;
        return;
    }

    container.innerHTML = pendingPayments.map(payment => {
        const worker = allWorkers.find(w => w.id === payment.workerId);
        return `
            <div class="payment-item">
                <div class="payment-item-info">
                    <div class="worker-avatar">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                            <circle cx="12" cy="7" r="4"/>
                        </svg>
                    </div>
                    <div class="payment-item-details">
                        <span class="payment-worker-name">${worker?.name || payment.worker?.name || 'Worker'}</span>
                        <span class="payment-period">${formatDate(payment.periodStart)} - ${formatDate(payment.periodEnd)}</span>
                    </div>
                </div>
                <div>
                    <div class="payment-amount">₹${Number(payment.calculatedAmount).toLocaleString()}</div>
                    <span class="payment-status ${payment.status}">${payment.status}</span>
                </div>
            </div>
        `;
    }).join('');
}

// Show payment history modal
async function showPaymentHistory() {
    document.getElementById('historyModal').classList.add('active');
    
    // Populate worker filter
    const workerFilter = document.getElementById('historyFilterWorker');
    workerFilter.innerHTML = '<option value="">All Workers</option>' + 
        allWorkers.map(w => `<option value="${w.id}">${w.name}</option>`).join('');
    
    await loadPaymentHistory();
}

// Load payment history
async function loadPaymentHistory() {
    const status = document.getElementById('historyFilterStatus').value;
    const workerId = document.getElementById('historyFilterWorker').value;
    const month = document.getElementById('historyFilterMonth').value;

    let fromDate = '', toDate = '';
    if (month) {
        const [year, monthNum] = month.split('-');
        fromDate = `${year}-${monthNum}-01`;
        const lastDay = new Date(year, monthNum, 0).getDate();
        toDate = `${year}-${monthNum}-${lastDay}`;
    }

    try {
        const payments = await api.getWorkerPayments({
            status: status || undefined,
            workerId: workerId || undefined,
            fromDate: fromDate || undefined,
            toDate: toDate || undefined
        });

        renderHistory(payments);
    } catch (error) {
        console.error('Failed to load payment history:', error);
        document.getElementById('historyList').innerHTML = '<div class="loading">Failed to load history</div>';
    }
}

// Render history
function renderHistory(payments) {
    const container = document.getElementById('historyList');

    if (!payments || payments.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>No payments found</p>
            </div>
        `;
        return;
    }

    container.innerHTML = payments.map(payment => {
        const worker = allWorkers.find(w => w.id === payment.workerId);
        return `
            <div class="history-item">
                <span class="history-date">${formatDate(payment.paymentDate || payment.createdAt)}</span>
                <span class="history-worker">${worker?.name || payment.worker?.name || 'Worker'}</span>
                <span class="history-amount">₹${Number(payment.actualAmount || payment.calculatedAmount).toLocaleString()}</span>
                <span class="history-status">
                    <span class="payment-status ${payment.status}">${payment.status}</span>
                </span>
            </div>
        `;
    }).join('');
}

// Close history modal
function closeHistoryModal() {
    document.getElementById('historyModal').classList.remove('active');
}

// Hide payment section
function hidePaymentSection() {
    document.getElementById('paymentSection').style.display = 'none';
    document.querySelectorAll('.worker-card').forEach(card => {
        card.classList.remove('selected');
    });
    selectedWorker = null;
    selectedWorkerPayment = null;
    currentCalculation = null;
}

// Helper: Format date
function formatDate(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
}

// Helper: Show toast - use global showToast from toast.js if available
function showToast(message, type = 'info') {
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
    } else {
        alert(message);
    }
}
