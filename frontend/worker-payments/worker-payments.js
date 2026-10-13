// Payment state
let selectedWorker = null;
let selectedWorkerPayment = null;
let currentCalculation = null;
let allWorkers = [];
let pendingPayments = [];

function showToast(message, type) {
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
    } else {
        alert(message);
    }
}

async function loadSummary() {
    try {
        const summary = await api.getWorkerPaymentSummary();
        const el = (id) => document.getElementById(id);
        if (el('pendingCount')) el('pendingCount').textContent = summary.totalPending || 0;
        if (el('workersPaid')) el('workersPaid').textContent = summary.totalWorkersPaid || 0;
        if (el('totalPaid')) el('totalPaid').textContent = '\u20B9' + (summary.totalPaid || 0).toLocaleString();
        if (el('thisMonthPaid')) el('thisMonthPaid').textContent = '\u20B9' + (summary.thisMonthPaid || 0).toLocaleString();
    } catch (error) {
        console.error('Failed to load summary:', error);
    }
}

async function loadWorkers() {
    try {
        api.invalidateCacheFor('/users');
        const users = await api.getUsers();
        const userId = parseInt(localStorage.getItem('userId'));
        allWorkers = users.filter(u => u.role === 'Worker' && u.assignedFarmerId === userId);
        renderPaymentWorkers(allWorkers);
    } catch (error) {
        console.error('Failed to load workers:', error);
        const container = document.getElementById('workersList');
        if (container) container.innerHTML = '<div class="empty-state"><p>Failed to load workers</p></div>';
    }
}

function renderPaymentWorkers(workers) {
    const container = document.getElementById('workersList');
    if (!container) return;
    if (workers.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No workers assigned to you</p></div>';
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
                <span class="wage-value">\u20B9${worker.dailyRate || 500}</span>
            </div>
        </div>
    `).join('');
}

function filterWorkers() {
    const searchTerm = document.getElementById('workerSearch').value.toLowerCase();
    const filtered = allWorkers.filter(w =>
        (w.name && w.name.toLowerCase().includes(searchTerm)) ||
        (w.phone && w.phone.includes(searchTerm))
    );
    renderPaymentWorkers(filtered);
}

async function selectWorker(workerId) {
    try {
        document.querySelectorAll('.worker-card').forEach(card => card.classList.remove('selected'));
        const card = document.getElementById('worker-' + workerId);
        if (card) card.classList.add('selected');

        selectedWorker = allWorkers.find(w => w.id === workerId);

        document.getElementById('paymentSection').style.display = 'block';
        document.getElementById('selectedWorkerName').textContent = selectedWorker.name || 'Worker';
        document.getElementById('selectedWorkerPhone').textContent = selectedWorker.phone || '';

        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        document.getElementById('periodStart').value = firstDay.toISOString().split('T')[0];
        document.getElementById('periodEnd').value = now.toISOString().split('T')[0];

        document.getElementById('calculationResults').style.display = 'none';
        currentCalculation = null;

        document.getElementById('paymentSection').scrollIntoView({ behavior: 'smooth' });

        await calculatePayment();
    } catch (error) {
        console.error('Failed to select worker:', error);
        showToast('Failed to select worker', 'error');
    }
}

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
        document.getElementById('calcWageRate').textContent = '\u20B9' + calculation.wageRate;
        document.getElementById('calcEligibleDays').textContent = calculation.eligibleDays;
        document.getElementById('calcHoursWorked').textContent = calculation.totalHoursWorked.toFixed(1);
        document.getElementById('calcAmount').textContent = '\u20B9' + calculation.calculatedAmount.toLocaleString();

        const attendanceList = document.getElementById('attendanceRecordsList');
        if (calculation.attendanceRecords && calculation.attendanceRecords.length > 0) {
            attendanceList.innerHTML = calculation.attendanceRecords.map(a =>
                '<div class="attendance-item"><span class="attendance-date">' + a.date + '</span><span class="attendance-status">Present</span><span class="attendance-hours">' + a.checkIn + ' - ' + a.checkOut + '</span></div>'
            ).join('');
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

function toggleAttendanceDetails() {
    const details = document.getElementById('attendanceDetails');
    if (!details) return;
    const btn = document.querySelector('.toggle-attendance-btn');
    if (details.style.display === 'none') {
        details.style.display = 'block';
        if (btn) btn.textContent = 'Hide Attendance Details';
    } else {
        details.style.display = 'none';
        if (btn) btn.textContent = 'View Attendance Details';
    }
}

async function createPayment() {
    if (!selectedWorker) {
        showToast('Please select a worker first', 'error');
        return;
    }
    const periodStart = document.getElementById('periodStart').value;
    const periodEnd = document.getElementById('periodEnd').value;
    if (!periodStart || !periodEnd) {
        showToast('Please select a payment period', 'error');
        return;
    }

    const btn = document.getElementById('createPaymentBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Creating...'; }

    try {
        let paymentData = {
            workerId: selectedWorker.id,
            periodStart,
            periodEnd
        };

        if (currentCalculation && currentCalculation.eligibleDays > 0) {
            paymentData.overrideWageRate = currentCalculation.wageRate;
            paymentData.overrideEligibleDays = currentCalculation.eligibleDays;
        }

        const payment = await api.createWorkerPayment(paymentData);
        selectedWorkerPayment = payment;

        const amount = Number(payment.calculatedAmount || 0).toLocaleString();
        const workerName = selectedWorker.name || 'Worker';
        showToast('Payment of \u20B9' + amount + ' to ' + workerName + ' created!', 'success');

        showConfirmModal(payment);
        await loadPendingPayments();
        await loadSummary();
    } catch (error) {
        console.error('Failed to create payment:', error);
        showToast(error.message || 'Failed to create payment', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Create Payment Record'; }
    }
}

function showConfirmModal(payment) {
    selectedWorkerPayment = payment;
    const summary = document.getElementById('modalPaymentSummary');
    if (summary) {
        summary.innerHTML = `
            <div class="payment-summary-row">
                <span class="summary-label">Worker</span>
                <span class="summary-value">${selectedWorker?.name || 'Worker'}</span>
            </div>
            <div class="payment-summary-row">
                <span class="summary-label">Period</span>
                <span class="summary-value">${formatDate(payment.periodStart)} - ${formatDate(payment.periodEnd)}</span>
            </div>
            <div class="payment-summary-row">
                <span class="summary-label">Wage Rate</span>
                <span class="summary-value">\u20B9${payment.wageRate}/day</span>
            </div>
            <div class="payment-summary-row">
                <span class="summary-label">Eligible Days</span>
                <span class="summary-value">${payment.eligibleDays}</span>
            </div>
            <div class="payment-summary-row total">
                <span class="summary-label">Amount</span>
                <span class="summary-value">\u20B9${Number(payment.calculatedAmount).toLocaleString()}</span>
            </div>
        `;
    }
    const modal = document.getElementById('confirmModal');
    if (modal) modal.classList.add('active');
}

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
        const amount = Number(confirmed.actualAmount || confirmed.calculatedAmount || 0).toLocaleString();
        showToast('Payment of \u20B9' + amount + ' to ' + workerName + ' completed successfully!', 'success');
        closeConfirmModal();
        hidePaymentSection();
        await loadPendingPayments();
        await loadSummary();
    } catch (error) {
        console.error('Failed to confirm payment:', error);
        showToast(error.message || 'Failed to confirm payment', 'error');
    }
}

function closeConfirmModal() {
    const modal = document.getElementById('confirmModal');
    if (modal) modal.classList.remove('active');
    const ref = document.getElementById('transactionRef');
    if (ref) ref.value = '';
    const notes = document.getElementById('paymentNotes');
    if (notes) notes.value = '';
}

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

function renderPendingPayments() {
    const container = document.getElementById('pendingPaymentsList');
    if (!container) return;
    if (pendingPayments.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No pending payments</p></div>';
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
                        <span class="payment-worker-name">${worker?.name || 'Worker'}</span>
                        <span class="payment-period">${formatDate(payment.periodStart)} - ${formatDate(payment.periodEnd)}</span>
                    </div>
                </div>
                <div>
                    <div class="payment-amount">\u20B9${Number(payment.calculatedAmount).toLocaleString()}</div>
                    <span class="payment-status ${payment.status}">${payment.status}</span>
                </div>
            </div>
        `;
    }).join('');
}

function hidePaymentSection() {
    const section = document.getElementById('paymentSection');
    if (section) section.style.display = 'none';
    document.querySelectorAll('.worker-card').forEach(card => card.classList.remove('selected'));
    selectedWorker = null;
    selectedWorkerPayment = null;
    currentCalculation = null;
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
