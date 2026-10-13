/**
 * Worker Attendance - Calendar View
 * Shows calendar with present/absent status, stats summary
 */

let attendanceData = [];
let leaveData = [];
let workerId = null;
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    workerId = parseInt(localStorage.getItem('userId'));
    
    await loadData();
    attachEventHandlers();

    async function loadData() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            if (workerId) {
                attendanceData = await api.getAttendance(workerId) || [];
                leaveData = await api.getLeaves(workerId) || [];
            }
            renderCalendar();
            updateStats();
        } catch (error) {
            console.error('Failed to load data:', error);
            attendanceData = [];
            leaveData = [];
            renderCalendar();
            updateStats();
        } finally {
            isLoading = false;
        }
    }

    function renderCalendar() {
        const grid = document.getElementById('calendarGrid');
        const titleEl = document.getElementById('calendarTitle');
        if (!grid) return;

        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth(); // 0-indexed
        const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        
        titleEl.textContent = monthName;

        // Get first day of month (0 = Sunday)
        const firstDay = new Date(year, month, 1).getDay();
        // Get days in month
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        // Get today's date for comparison
        const today = now.getDate();

        // Build leave dates set for quick lookup
        const leaveDates = new Set();
        leaveData.forEach(leave => {
            if (leave.status === 'approved') {
                const start = new Date(leave.startDate);
                const end = new Date(leave.endDate);
                for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
                    if (d.getMonth() === month && d.getFullYear() === year) {
                        leaveDates.add(d.getDate());
                    }
                }
            }
        });

        // Build attendance map for quick lookup
        const attendanceMap = {};
        attendanceData.forEach(record => {
            const date = new Date(record.createdAt);
            if (date.getMonth() === month && date.getFullYear() === year) {
                attendanceMap[date.getDate()] = !!record.checkIn;
            }
        });

        // Clear grid
        grid.innerHTML = '';

        // Day headers (Sun-Sat)
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        dayNames.forEach((name, i) => {
            const header = document.createElement('div');
            header.className = 'day-header' + (i === 0 ? ' sunday' : '');
            header.textContent = name;
            grid.appendChild(header);
        });

        // Empty cells before first day
        for (let i = 0; i < firstDay; i++) {
            const empty = document.createElement('div');
            empty.className = 'day-cell empty';
            grid.appendChild(empty);
        }

        // Days of month
        for (let day = 1; day <= daysInMonth; day++) {
            const cell = document.createElement('div');
            cell.className = 'day-cell';
            cell.textContent = day;

            const isSunday = ((firstDay + day - 1) % 7) === 0;
            const isFuture = day > today;
            const isToday = day === today;
            const isOnLeave = leaveDates.has(day);
            const isPresent = attendanceMap[day] === true;
            const isAbsent = attendanceMap[day] === false;

            if (isSunday) {
                // Sunday is always red (holiday)
                cell.classList.add('sunday');
            } else if (isFuture) {
                // Future dates - white box with border
                cell.classList.add('future');
            } else if (isOnLeave) {
                // Leave days counted as absent
                cell.classList.add('absent');
            } else if (isPresent) {
                // Present - green
                cell.classList.add('present');
            } else if (isAbsent) {
                // Explicitly marked absent
                cell.classList.add('absent');
            } else {
                // No record yet for past/present day - treat as absent
                cell.classList.add('absent');
            }

            if (isToday) {
                cell.classList.add('today');
            }

            grid.appendChild(cell);
        }
    }

    function updateStats() {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const today = now.getDate();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        // Build leave dates set
        const leaveDates = new Set();
        leaveData.forEach(leave => {
            if (leave.status === 'approved') {
                const start = new Date(leave.startDate);
                const end = new Date(leave.endDate);
                for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
                    if (d.getMonth() === month && d.getFullYear() === year) {
                        leaveDates.add(d.getDate());
                    }
                }
            }
        });

        // Build attendance map
        const attendanceMap = {};
        attendanceData.forEach(record => {
            const date = new Date(record.createdAt);
            if (date.getMonth() === month && date.getFullYear() === year) {
                attendanceMap[date.getDate()] = !!record.checkIn;
            }
        });

        let presentCount = 0;
        let absentCount = 0;
        let workingDays = 0;
        let sundayCount = 0;
        let futureCount = 0;

        for (let day = 1; day <= daysInMonth; day++) {
            const dayOfWeek = new Date(year, month, day).getDay(); // 0 = Sunday
            const isFuture = day > today;
            const isOnLeave = leaveDates.has(day);
            const isPresent = attendanceMap[day] === true;
            const isAbsent = attendanceMap[day] === false;

            if (dayOfWeek === 0) {
                // Sunday - holiday, not a working day
                sundayCount++;
            } else if (isFuture) {
                futureCount++;
            } else {
                // Working day (Mon-Sat, past or today)
                workingDays++;
                if (isOnLeave || isPresent) {
                    presentCount++;
                } else {
                    // No record or explicit absent = absent
                    absentCount++;
                }
            }
        }

        // Update stat boxes
        const presentStat = document.getElementById('presentStat');
        const absentStat = document.getElementById('absentStat');
        const totalWorkingDaysEl = document.getElementById('totalWorkingDays');
        const totalSundaysEl = document.getElementById('totalSundays');
        const totalFutureEl = document.getElementById('totalFuture');

        if (presentStat) presentStat.textContent = `${presentCount} / ${workingDays}`;
        if (absentStat) absentStat.textContent = `${absentCount} / ${workingDays}`;
        if (totalWorkingDaysEl) totalWorkingDaysEl.textContent = workingDays;
        if (totalSundaysEl) totalSundaysEl.textContent = sundayCount;
        if (totalFutureEl) totalFutureEl.textContent = futureCount;
    }

    function attachEventHandlers() {
        // Modal handlers
        const applyLeaveBtn = document.querySelector('.apply-leave-btn');
        const modal = document.getElementById('leaveModal');
        
        if (applyLeaveBtn && modal) {
            applyLeaveBtn.addEventListener('click', function(e) {
                e.preventDefault();
                modal.classList.add('active');
            });
        }

        const closeModal = document.getElementById('closeModal');
        const cancelBtn = document.getElementById('cancelBtn');
        const submitLeave = document.getElementById('submitLeave');

        closeModal?.addEventListener('click', () => modal?.classList.remove('active'));
        cancelBtn?.addEventListener('click', () => modal?.classList.remove('active'));
        
        modal?.addEventListener('click', function(e) {
            if (e.target === modal) modal.classList.remove('active');
        });

        submitLeave?.addEventListener('click', async function() {
            const leaveType = document.getElementById('leaveType')?.value;
            const startDate = document.getElementById('startDate')?.value;
            const endDate = document.getElementById('endDate')?.value;
            const reason = document.getElementById('leaveReason')?.value;

            if (!leaveType || !startDate || !endDate || !reason) {
                showToast('Please fill in all fields', 'error');
                return;
            }

            try {
                await api.applyLeave({
                    leaveType,
                    startDate,
                    endDate,
                    reason,
                    status: 'pending'
                });
                showToast('Leave request submitted!');
                modal?.classList.remove('active');
                await loadData(); // Refresh calendar
            } catch (error) {
                console.error('Failed to submit leave:', error);
                showToast('Failed to submit leave request', 'error');
            }
        });

        // Real-time updates
        api.registerSocket('Worker', workerId);
        api.on('attendance:change', () => loadData());
        api.on('leave:change', () => loadData());
        
        setInterval(loadData, 15000);
    }

    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
});