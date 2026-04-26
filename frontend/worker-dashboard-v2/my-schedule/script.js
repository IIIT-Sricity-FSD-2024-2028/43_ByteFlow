document.addEventListener('DOMContentLoaded', async function() {
    const backBtn = document.getElementById('backBtn');
    const prevWeek = document.getElementById('prevWeek');
    const nextWeek = document.getElementById('nextWeek');
    const weekLabel = document.getElementById('weekLabel');
    const scheduleList = document.getElementById('scheduleList');

    backBtn.addEventListener('click', function() {
        window.location.href = '../index.html';
    });

    let currentWeekOffset = 0;
    let scheduleData = [];

    await loadSchedule();

    function updateWeekLabel() {
        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay() + 1 + (currentWeekOffset * 7));
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);

        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        weekLabel.textContent = months[startOfWeek.getMonth()] + ' ' + startOfWeek.getDate() + ' - ' +
            months[endOfWeek.getMonth()] + ' ' + endOfWeek.getDate() + ', ' + endOfWeek.getFullYear();
    }

    prevWeek.addEventListener('click', function() {
        currentWeekOffset--;
        updateWeekLabel();
        renderSchedule();
    });

    nextWeek.addEventListener('click', function() {
        currentWeekOffset++;
        updateWeekLabel();
        renderSchedule();
    });

    async function loadSchedule() {
        try {
            const workerId = parseInt(localStorage.getItem('userId'));
            let tasks = [];
            
            if (workerId) {
                tasks = await api.getWorkerTasks(workerId);
            }
            
            if (!tasks || tasks.length === 0) {
                tasks = await api.getTasks();
            }
            
            scheduleData = tasks || [];
            renderSchedule();
        } catch (error) {
            console.error('Failed to load schedule:', error);
            if (scheduleList) {
                scheduleList.innerHTML = '<div class="no-schedule">Failed to load schedule</div>';
            }
        }
    }

    function renderSchedule() {
        if (!scheduleList) return;

        if (scheduleData.length === 0) {
            scheduleList.innerHTML = '<div class="no-schedule">No tasks scheduled for this week</div>';
            return;
        }

        const filteredTasks = filterTasksByWeek(scheduleData, currentWeekOffset);
        
        if (filteredTasks.length === 0) {
            scheduleList.innerHTML = '<div class="no-schedule">No tasks scheduled for this week</div>';
            return;
        }

        const tasksByDay = groupTasksByDay(filteredTasks);
        
        scheduleList.innerHTML = Object.keys(tasksByDay).sort().map(dateKey => {
            const dayTasks = tasksByDay[dateKey];
            const totalHours = calculateTotalHours(dayTasks);
            const dayName = formatDayName(new Date(dateKey));
            
            return `
                <div class="schedule-day">
                    <div class="day-header">
                        <h3>${dayName}</h3>
                        <span class="day-hours-badge">${totalHours}h scheduled</span>
                    </div>
                    ${dayTasks.map(task => renderScheduleItem(task)).join('')}
                </div>
            `;
        }).join('');
    }

    function filterTasksByWeek(tasks, weekOffset) {
        if (!tasks || tasks.length === 0) return [];
        
        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay() + 1 + (weekOffset * 7));
        startOfWeek.setHours(0, 0, 0, 0);
        
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        endOfWeek.setHours(23, 59, 59, 999);
        
        return tasks.filter(task => {
            if (!task.deadline && !task.sowingDate) return false;
            const taskDate = new Date(task.deadline || task.sowingDate);
            return taskDate >= startOfWeek && taskDate <= endOfWeek;
        });
    }

    function groupTasksByDay(tasks) {
        const groups = {};
        
        tasks.forEach(task => {
            const date = task.deadline ? new Date(task.deadline) : new Date(task.sowingDate);
            const dateKey = date.toISOString().split('T')[0];
            
            if (!groups[dateKey]) {
                groups[dateKey] = [];
            }
            groups[dateKey].push(task);
        });
        
        return groups;
    }

    function renderScheduleItem(task) {
        const time = task.deadlineTime || '9:00 AM';
        const priority = (task.priority || 'medium').toLowerCase();
        const location = task.location || 'Field A';
        
        return `
            <div class="schedule-item">
                <div class="time-slot">
                    <span class="time">${time}</span>
                    <div class="time-bar"></div>
                </div>
                <div class="schedule-card">
                    <h4>${task.title || task.taskName || 'Untitled Task'}</h4>
                    <p>${location}</p>
                    <span class="priority-badge ${priority}">${priority.toUpperCase()}</span>
                </div>
            </div>
        `;
    }

    function calculateTotalHours(tasks) {
        return tasks.length * 8;
    }

    function formatDayName(date) {
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const dayName = days[date.getDay()];
        const monthName = months[date.getMonth()];
        const dayNum = date.getDate();
        return `${dayName}, ${monthName} ${dayNum}`;
    }

    updateWeekLabel();

    const userRole = localStorage.getItem('userRole') || 'Worker';
    const userId = parseInt(localStorage.getItem('userId'));
    api.registerSocket(userRole, userId);

    api.on('tasks:change', async () => {
        await loadSchedule();
    });
});