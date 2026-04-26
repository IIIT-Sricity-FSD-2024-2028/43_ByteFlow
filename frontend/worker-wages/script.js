document.addEventListener('DOMContentLoaded', function() {
    loadWorkerWages();
});

async function loadWorkerWages() {
    try {
        const users = await api.getUsers();
        const workers = users.filter(u => u.role === 'Worker' && u.status === 'Active');

        if (workers.length === 0) {
            document.getElementById('current-month-title').textContent = 'No Active Workers';
            return;
        }

        const workerId = workers[0].id;
        const wages = await api.getWages(workerId);

        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                          'July', 'August', 'September', 'October', 'November', 'December'];

        const currentMonthWage = wages.find(w => w.month === currentMonth);
        const paidWages = wages.filter(w => w.paymentStatus === 'paid').sort((a, b) => {
            return new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime();
        });

        document.getElementById('current-month-title').textContent = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;

        if (currentMonthWage) {
            document.getElementById('month-status-badge').textContent = currentMonthWage.paymentStatus === 'paid' ? 'Paid' : 'Pending';
            document.getElementById('month-status-badge').className = `status-badge ${currentMonthWage.paymentStatus}`;
            document.getElementById('days-worked').textContent = Math.round(currentMonthWage.hoursWorked / 8);
            document.getElementById('total-hours').textContent = `${Math.round(currentMonthWage.hoursWorked)} hrs`;
            document.getElementById('daily-rate').textContent = `₹${currentMonthWage.dailyRate}`;
            document.getElementById('pending-amount').textContent = currentMonthWage.paymentStatus === 'pending'
                ? `₹${currentMonthWage.totalAmount.toLocaleString('en-IN')}`
                : '₹0';
        } else {
            document.getElementById('month-status-badge').textContent = 'Pending';
            document.getElementById('days-worked').textContent = '0';
            document.getElementById('total-hours').textContent = '0 hrs';
            document.getElementById('daily-rate').textContent = '₹500';
            document.getElementById('pending-amount').textContent = '₹0';
        }

        const historyList = document.getElementById('payment-history-list');
        historyList.innerHTML = '';

        paidWages.slice(0, 6).forEach(wage => {
            const wageMonth = new Date(wage.month + '-01');
            const monthName = monthNames[wageMonth.getMonth()];
            const year = wageMonth.getFullYear();
            const paymentDate = wage.paymentDate ? new Date(wage.paymentDate) : null;
            const dateStr = paymentDate ? `Paid on ${monthNames[paymentDate.getMonth()].substring(0, 3)} ${paymentDate.getDate()}` : '';

            historyList.innerHTML += `
                <div class="history-card">
                    <div class="history-info">
                        <span class="history-month">${monthName} ${year}</span>
                        <span class="history-date">${dateStr}</span>
                    </div>
                    <div class="history-right">
                        <span class="history-amount">₹${wage.totalAmount.toLocaleString('en-IN')}</span>
                        <span class="history-status paid">Paid</span>
                    </div>
                </div>
            `;
        });

        if (paidWages.length === 0) {
            historyList.innerHTML = '<p style="padding: 16px; color: #64748B;">No payment history</p>';
        }

        if (currentMonthWage) {
            const baseWage = currentMonthWage.dailyRate * Math.round(currentMonthWage.hoursWorked / 8);
            const overtimeHours = Math.max(0, currentMonthWage.hoursWorked - (Math.round(currentMonthWage.hoursWorked / 8) * 8));
            const overtimeAmount = (overtimeHours * currentMonthWage.dailyRate / 8) || 0;
            const bonus = currentMonthWage.totalAmount - baseWage - overtimeAmount || 0;

            document.getElementById('earnings-list').innerHTML = `
                <div class="earning-item">
                    <span class="earning-label">Base Wage</span>
                    <span class="earning-value">₹${baseWage.toLocaleString('en-IN')}</span>
                </div>
                <div class="earning-item">
                    <span class="earning-label">Overtime (${overtimeHours} hrs)</span>
                    <span class="earning-value">₹${Math.round(overtimeAmount).toLocaleString('en-IN')}</span>
                </div>
                <div class="earning-item">
                    <span class="earning-label">Bonus</span>
                    <span class="earning-value">₹${Math.round(bonus).toLocaleString('en-IN')}</span>
                </div>
                <div class="earning-item total">
                    <span class="earning-label">Total This Month</span>
                    <span class="earning-value">₹${currentMonthWage.totalAmount.toLocaleString('en-IN')}</span>
                </div>
            `;
        }

    } catch (error) {
        console.error('Failed to load worker wages:', error);
        document.getElementById('current-month-title').textContent = 'Error Loading Data';
    }
}