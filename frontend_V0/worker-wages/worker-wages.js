/**
 * Worker Wages - Payment History
 * Shows the worker's own payment history from the worker-payments system
 */

let paymentData = [];
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const workerId = parseInt(localStorage.getItem('userId'));
    if (!workerId) {
        window.location.href = '../global/index.html';
        return;
    }

    await loadPaymentHistory();
    attachEventHandlers();

    async function loadPaymentHistory() {
        if (isLoading) return;
        isLoading = true;

        try {
            paymentData = await api.getMyWorkerPayments();
            renderPaymentHistory();
            renderSummary();
        } catch (error) {
            console.error('Failed to load payment history:', error);
            paymentData = [];
            renderPaymentHistory();
            renderSummary();
        } finally {
            isLoading = false;
        }
    }

    function renderPaymentHistory() {
        const list = document.getElementById('historyList');
        if (!list) return;

        if (paymentData.length === 0) {
            list.innerHTML = '<div class="no-data">No payment history yet</div>';
            return;
        }

        const sorted = [...paymentData].sort((a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
        );

        list.innerHTML = sorted.map((payment, index) => {
            const amount = payment.actualAmount || payment.calculatedAmount || 0;
            const date = payment.paymentDate || payment.createdAt;
            const dateStr = date ? new Date(date).toLocaleDateString('en-IN', {
                day: '2-digit', month: 'short', year: 'numeric'
            }) : '-';
            const timeStr = date ? new Date(date).toLocaleTimeString('en-IN', {
                hour: '2-digit', minute: '2-digit'
            }) : '';
            const periodStr = payment.periodStart && payment.periodEnd
                ? `${formatDate(payment.periodStart)} - ${formatDate(payment.periodEnd)}`
                : '-';
            const statusClass = payment.status === 'paid' ? 'paid' : payment.status === 'pending' ? 'pending' : payment.status;
            const method = payment.paymentMethod || '-';

            return `
                <div class="history-card ${index === 0 ? 'latest' : ''}">
                    <div class="history-info">
                        <span class="history-month">${periodStr}</span>
                        <span class="history-date">${dateStr} ${timeStr}</span>
                        ${method !== '-' ? `<span class="history-method">${method}</span>` : ''}
                    </div>
                    <div style="text-align: right;">
                        <div class="history-amount">₹${Number(amount).toLocaleString()}</div>
                        <span class="history-status ${statusClass}">${payment.status}</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderSummary() {
        const totalPaid = paymentData
            .filter(p => p.status === 'paid')
            .reduce((sum, p) => sum + Number(p.actualAmount || p.calculatedAmount || 0), 0);
        const totalPending = paymentData
            .filter(p => p.status === 'pending')
            .reduce((sum, p) => sum + Number(p.calculatedAmount || 0), 0);
        const totalTransactions = paymentData.length;
        const paidTransactions = paymentData.filter(p => p.status === 'paid').length;

        const earningsData = [
            { label: "Total Received", value: `₹${totalPaid.toLocaleString()}`, positive: true },
            { label: "Pending", value: `₹${totalPending.toLocaleString()}` },
            { label: "Total Payments", value: `${paidTransactions} of ${totalTransactions}` },
        ];

        const earningsList = document.getElementById('earningsList');
        if (earningsList) {
            earningsList.innerHTML = earningsData.map(item => `
                <div class="earning-item">
                    <span class="earning-label">${item.label}</span>
                    <span class="earning-value ${item.positive ? 'positive' : ''}">${item.value}</span>
                </div>
            `).join('');
        }
    }

    function formatDate(dateStr) {
        if (!dateStr) return '-';
        return new Date(dateStr).toLocaleDateString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric'
        });
    }

    function attachEventHandlers() {
        api.on('worker-payment:created', () => loadPaymentHistory());
        api.on('worker-payment:confirmed', () => loadPaymentHistory());
        api.registerSocket('Worker', parseInt(localStorage.getItem('userId')));
        setInterval(loadPaymentHistory, 30000);
    }
});
