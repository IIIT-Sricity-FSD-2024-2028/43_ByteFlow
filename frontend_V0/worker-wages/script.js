/**
 * Worker Wages - Payment History
 * Shows the current worker's payment history and attendance stats
 */

document.addEventListener('DOMContentLoaded', function() {
    loadWorkerWages();
});

async function loadWorkerWages() {
    const workerId = parseInt(localStorage.getItem('userId'));
    if (!workerId) return;

    try {
        // Load payment history and attendance in parallel
        const [payments, attendance, worker] = await Promise.all([
            api.getMyWorkerPayments().catch(() => []),
            api.getAttendance(workerId).catch(() => []),
            api.getUser(workerId).catch(() => null)
        ]);

        const now = new Date();

        // Calculate attendance for current month
        const currentMonthAttendance = attendance.filter(a => {
            const date = new Date(a.date);
            return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
        });

        const daysWorked = currentMonthAttendance.filter(a => a.status === 'present' || a.status === 'approved' || a.checkIn).length;
        const totalHours = daysWorked * 8;

        // Get working days in current month (Mon-Sat)
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        let workingDays = 0;
        for (let d = new Date(firstDay); d <= lastDay; d.setDate(d.getDate() + 1)) {
            const dayOfWeek = d.getDay();
            if (dayOfWeek >= 1 && dayOfWeek <= 6) workingDays++;
        }

        const attendancePercent = workingDays > 0 ? Math.round((daysWorked / workingDays) * 100) : 0;

        document.getElementById('current-month-title').textContent = `Current Month Overview`;
        document.getElementById('days-worked').textContent = daysWorked;
        document.getElementById('total-hours').textContent = `${totalHours} hrs`;
        document.getElementById('attendance-percent').textContent = `${attendancePercent}%`;

        // Payment History from worker-payments
        const historyList = document.getElementById('payment-history-list');
        historyList.innerHTML = '';

        if (payments.length === 0) {
            historyList.innerHTML = '<div class="history-card"><div class="history-info"><span class="history-month">No payments yet</span><span class="history-date">Payments from your farmer will appear here</span></div></div>';
        } else {
            const sorted = [...payments].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            sorted.forEach(payment => {
                const amount = payment.actualAmount || payment.calculatedAmount || 0;
                const date = payment.paymentDate || payment.createdAt;
                const dateStr = date ? new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
                const timeStr = date ? new Date(date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
                const periodStr = payment.periodStart && payment.periodEnd
                    ? `${formatDateShort(payment.periodStart)} - ${formatDateShort(payment.periodEnd)}`
                    : '-';
                const statusClass = payment.status === 'paid' ? 'paid' : 'pending';

                historyList.innerHTML += `
                    <div class="history-card">
                        <div class="history-info">
                            <span class="history-month">${periodStr}</span>
                            <span class="history-date">${dateStr} ${timeStr}</span>
                        </div>
                        <div class="history-right">
                            <span class="history-amount">₹${Number(amount).toLocaleString('en-IN')}</span>
                            <span class="history-status ${statusClass}">${payment.status}</span>
                        </div>
                    </div>
                `;
            });
        }

        // Earnings Summary - Sum from confirmed payments
        const totalPaid = payments.filter(p => p.status === 'paid').reduce((sum, p) => sum + Number(p.actualAmount || p.calculatedAmount || 0), 0);
        const totalPending = payments.filter(p => p.status === 'pending').reduce((sum, p) => sum + Number(p.calculatedAmount || 0), 0);
        const dailyRate = worker?.dailyRate || 500;
        const baseWage = dailyRate * daysWorked;

        document.getElementById('earnings-list').innerHTML = `
            <div class="earning-item">
                <span class="earning-label">Base Wage (${daysWorked} days)</span>
                <span class="earning-value">₹${baseWage.toLocaleString('en-IN')}</span>
            </div>
            <div class="earning-item">
                <span class="earning-label">Total Received</span>
                <span class="earning-value">₹${totalPaid.toLocaleString('en-IN')}</span>
            </div>
            <div class="earning-item">
                <span class="earning-label">Pending</span>
                <span class="earning-value">₹${totalPending.toLocaleString('en-IN')}</span>
            </div>
            <div class="earning-item total">
                <span class="earning-label">Total Earnings</span>
                <span class="earning-value">₹${(totalPaid + totalPending).toLocaleString('en-IN')}</span>
            </div>
        `;

        // Performance Tracking - Attendance & Punctuality
        const perfGrid = document.getElementById('performance-grid');
        if (perfGrid) {
            let onTimeDays = 0;
            currentMonthAttendance.forEach(a => {
                if (a.checkIn) {
                    const parts = a.checkIn.split(':');
                    const hours = parseInt(parts[0]);
                    if (hours < 9) onTimeDays++;
                }
            });
            const punctualityPercent = daysWorked > 0 ? Math.round((onTimeDays / daysWorked) * 100) : 0;

            perfGrid.innerHTML = `
                <div class="perf-box attendance">
                    <div class="perf-box-icon attendance">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                    </div>
                    <span class="perf-box-label">Attendance</span>
                    <span class="perf-box-value">${attendancePercent}%</span>
                    <span class="perf-box-subtitle">${daysWorked} of ${workingDays} working days</span>
                </div>
                <div class="perf-box punctuality">
                    <div class="perf-box-icon punctuality">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    </div>
                    <span class="perf-box-label">Punctuality</span>
                    <span class="perf-box-value">${punctualityPercent}%</span>
                    <span class="perf-box-subtitle">${onTimeDays} of ${daysWorked} days on time</span>
                </div>
            `;
        }

    } catch (error) {
        console.error('Failed to load worker wages:', error);
        document.getElementById('current-month-title').textContent = 'Error Loading Data';
    }
}

function formatDateShort(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}
