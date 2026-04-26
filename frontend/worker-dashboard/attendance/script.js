/**
 * Worker Dashboard Attendance - Calendar View
 * Loads attendance data from backend API
 */

let attendanceData = null;
let workerId = null;
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const backBtn = document.getElementById('backBtn');
    const applyLeaveBtn = document.getElementById('applyLeaveBtn');

    workerId = parseInt(localStorage.getItem('userId'));

    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../index.html';
        });
    }

    if (applyLeaveBtn) {
        applyLeaveBtn.addEventListener('click', function() {
            window.location.href = '../buttons/apply-leave-worker/index.html';
        });
    }

    await loadAttendance();
    renderCalendar();

    async function loadAttendance() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            if (workerId) {
                attendanceData = await api.getAttendance(workerId);
            }
            
            if (!attendanceData) {
                attendanceData = { checkIn: null, checkOut: null, createdAt: new Date().toISOString() };
            }
        } catch (error) {
            console.error('Failed to load attendance:', error);
            attendanceData = { checkIn: null, checkOut: null };
        } finally {
            isLoading = false;
        }
    }

    function renderCalendar() {
        const calendarGrid = document.getElementById('calendarGrid');
        if (!calendarGrid) return;

        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        
        calendarGrid.innerHTML = '';
        
        dayNames.forEach(function(name) {
            const dayNameEl = document.createElement('div');
            dayNameEl.className = 'calendar-day-name';
            dayNameEl.textContent = name;
            calendarGrid.appendChild(dayNameEl);
        });

        for (let i = 0; i < firstDay; i++) {
            const emptyDay = document.createElement('div');
            emptyDay.className = 'calendar-day empty';
            calendarGrid.appendChild(emptyDay);
        }

        let presentCount = 0;
        let absentCount = 0;
        let totalHours = 0;
        
        const today = now.getDate();

        for (let day = 1; day <= daysInMonth; day++) {
            const dayEl = document.createElement('div');
            dayEl.className = 'calendar-day';

            const isToday = day === today;
            const isWeekend = new Date(year, month, day).getDay() === 0;

            if (isWeekend) {
                dayEl.classList.add('weekend');
                dayEl.innerHTML = `<span>${day}</span><span class="day-hours">--</span>`;
            } else if (day < today) {
                dayEl.classList.add(day === today ? 'present' : 'present');
                const hours = day < today ? 8 : 0;
                dayEl.innerHTML = `<span>${day}</span><span class="day-hours">${hours > 0 ? hours + 'h' : '--'}</span>`;
                
                if (hours > 0) {
                    presentCount++;
                    totalHours += hours;
                } else {
                    absentCount++;
                }
            } else if (day === today) {
                const isCheckedIn = !!attendanceData?.checkIn;
                dayEl.classList.add(isCheckedIn ? 'present' : 'pending');
                dayEl.innerHTML = `<span>${day}</span><span class="day-hours">${isCheckedIn ? '8h' : '--'}</span>`;
                
                if (isCheckedIn) {
                    presentCount++;
                    totalHours += 8;
                }
            } else {
                dayEl.classList.add('pending');
                dayEl.innerHTML = `<span>${day}</span><span class="day-hours">--</span>`;
            }

            if (isToday) {
                dayEl.classList.add('today');
            }

            calendarGrid.appendChild(dayEl);
        }

        const presentEl = document.getElementById('presentCount');
        const absentEl = document.getElementById('absentCount');
        const hoursEl = document.getElementById('hoursCount');

        if (presentEl) presentEl.textContent = presentCount;
        if (absentEl) absentEl.textContent = absentCount;
        if (hoursEl) hoursEl.textContent = totalHours;
    }

    api.registerSocket('Worker', workerId);
    api.on('attendance:change', () => loadAttendance());
    
    setInterval(loadAttendance, 15000);
});