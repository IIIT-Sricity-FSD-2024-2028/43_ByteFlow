document.addEventListener('DOMContentLoaded', function() {
    loadWorkerWages();
});

async function loadWorkerWages() {
    try {
        const users = await api.getUsers();
        const workers = users.filter(u => u.role === 'Worker' && u.status === 'Active');

        if (workers.length === 0) {
            return;
        }

        const workerId = workers[0].id;
        const [wages, attendance] = await Promise.all([
            api.getWages(workerId),
            api.getAttendance(workerId)
        ]);

        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                          'July', 'August', 'September', 'October', 'November', 'December'];

        const currentMonthWage = wages.find(w => w.month === currentMonth);
        
        // Calculate attendance for current month
        const currentMonthAttendance = attendance.filter(a => {
            const date = new Date(a.date);
            return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
        });
        
        const daysWorked = currentMonthAttendance.filter(a => a.checkIn).length;
        const totalHours = daysWorked * 8;
        
        // Get working days in current month (Mon-Fri)
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        let workingDays = 0;
        for (let d = new Date(firstDay); d <= lastDay; d.setDate(d.getDate() + 1)) {
            const dayOfWeek = d.getDay();
            if (dayOfWeek >= 1 && dayOfWeek <= 5) workingDays++;
        }
        
        const attendancePercent = workingDays > 0 ? Math.round((daysWorked / workingDays) * 100) : 0;

        document.getElementById('current-month-title').textContent = `Current Month Overview`;
        document.getElementById('days-worked').textContent = daysWorked;
        document.getElementById('total-hours').textContent = `${totalHours} hrs`;
        document.getElementById('attendance-percent').textContent = `${attendancePercent}%`;

        // Payment History - Last 7 days
        const historyList = document.getElementById('payment-history-list');
        historyList.innerHTML = '';

        // Get last 7 days
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            last7Days.push(date);
        }

        last7Days.forEach(date => {
            const dateStr = date.toISOString().split('T')[0];
            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
            const monthName = date.toLocaleDateString('en-US', { month: 'short' });
            const dayNum = date.getDate();
            
            const dayAttendance = currentMonthAttendance.find(a => a.date === dateStr);
            const isWorkingDay = date.getDay() >= 1 && date.getDay() <= 5;
            const isToday = date.toDateString() === now.toDateString();
            
            let statusHtml = '';
            let statusClass = '';
            let statusText = '';
            
            if (!isWorkingDay) {
                statusClass = 'pending';
                statusText = 'Weekend';
            } else if (dayAttendance?.checkIn) {
                statusClass = 'present';
                statusText = 'Present';
            } else if (isToday) {
                statusClass = 'pending';
                statusText = 'Pending';
            } else {
                statusClass = 'absent';
                statusText = 'Absent';
            }
            
            const amount = dayAttendance?.checkIn ? (currentMonthWage?.dailyRate || 500) : 0;
            
            historyList.innerHTML += `
                <div class="history-card weekly-day">
                    <div class="history-info">
                        <span class="history-month">${dayName}, ${monthName} ${dayNum}</span>
                        <span class="history-date">${isWorkingDay ? 'Working Day' : 'Weekend'}</span>
                        <span class="history-day-status ${statusClass}">${statusText}</span>
                    </div>
                    <div class="history-right">
                        <span class="history-amount">₹${amount.toLocaleString('en-IN')}</span>
                    </div>
                </div>
            `;
        });

        // Earnings Summary - This month
        if (currentMonthWage) {
            const baseWage = currentMonthWage.dailyRate * daysWorked;
            const overtimeHours = Math.max(0, currentMonthWage.hoursWorked - totalHours);
            const overtimeAmount = (overtimeHours * currentMonthWage.dailyRate / 8) || 0;
            const bonus = currentMonthWage.totalAmount - baseWage - overtimeAmount || 0;

            document.getElementById('earnings-list').innerHTML = `
                <div class="earning-item">
                    <span class="earning-label">Base Wage (${daysWorked} days)</span>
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

        // Performance Tracking - Attendance & Punctuality
        const perfGrid = document.getElementById('performance-grid');
        if (perfGrid) {
            // Calculate punctuality: percentage of days checked in on time (assuming 9 AM as cutoff)
            let onTimeDays = 0;
            currentMonthAttendance.forEach(a => {
                if (a.checkIn) {
                    const checkInTime = new Date(a.checkIn);
                    if (checkInTime.getHours() < 9 || (checkInTime.getHours() === 9 && checkInTime.getMinutes() <= 0)) {
                        onTimeDays++;
                    }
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