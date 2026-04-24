document.addEventListener('DOMContentLoaded', function() {
  const backBtn = document.getElementById('backBtn');
  backBtn.addEventListener('click', function() {
    window.location.href = '../index.html';
  });

  const applyLeaveBtn = document.getElementById('applyLeaveBtn');
  applyLeaveBtn.addEventListener('click', function() {
    window.location.href = '../buttons/apply-leave-worker/index.html';
  });

  const attendanceData = {
    1: { status: 'present', hours: 8 },
    2: { status: 'present', hours: 8 },
    3: { status: 'absent', hours: 0 },
    4: { status: 'present', hours: 8 },
    5: { status: 'leave', hours: 0 },
    6: { status: 'present', hours: 8 },
    7: { status: 'present', hours: 8 },
    8: { status: 'absent', hours: 0 },
    9: { status: 'present', hours: 8 },
    10: { status: 'present', hours: 8 },
    11: { status: 'present', hours: 8 },
    12: { status: 'leave', hours: 0 },
    13: { status: 'present', hours: 8 },
    14: { status: 'present', hours: 8 },
    15: { status: 'absent', hours: 0 },
    16: { status: 'present', hours: 8 },
    17: { status: 'present', hours: 8 },
    18: { status: 'present', hours: 8 },
    19: { status: 'leave', hours: 0 },
    20: { status: 'present', hours: 8 },
    21: { status: 'present', hours: 8 },
    22: { status: 'absent', hours: 0 },
    23: { status: 'present', hours: 8 },
    24: { status: 'present', hours: 8 },
    25: { status: 'present', hours: 8 },
    26: { status: 'present', hours: 8 },
    27: { status: 'leave', hours: 0 },
    28: { status: 'present', hours: 8 },
    29: { status: 'present', hours: 8 },
    30: { status: 'present', hours: 8 },
    31: { status: 'present', hours: 8 }
  };

  const weekends = [1, 7, 8, 14, 15, 21, 22, 28, 29];
  const today = 25;

  const calendarGrid = document.getElementById('calendarGrid');
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  dayNames.forEach(function(name) {
    const dayNameEl = document.createElement('div');
    dayNameEl.className = 'calendar-day-name';
    dayNameEl.textContent = name;
    calendarGrid.appendChild(dayNameEl);
  });

  const firstDayOfWeek = 0;
  const totalDays = 31;

  for (let i = 0; i < firstDayOfWeek; i++) {
    const emptyDay = document.createElement('div');
    emptyDay.className = 'calendar-day empty';
    calendarGrid.appendChild(emptyDay);
  }

  let presentCount = 0;
  let absentCount = 0;
  let totalHours = 0;

  for (let day = 1; day <= totalDays; day++) {
    const dayEl = document.createElement('div');
    dayEl.className = 'calendar-day';

    const isWeekend = weekends.includes(day);
    const data = attendanceData[day];

    if (isWeekend) {
      dayEl.classList.add('weekend');
      dayEl.innerHTML = '<span>' + day + '</span><span class="day-hours">--</span>';
    } else if (data) {
      dayEl.classList.add(data.status);
      dayEl.innerHTML = '<span>' + day + '</span><span class="day-hours">' + (data.hours > 0 ? data.hours + 'h' : '--') + '</span>';

      if (data.status === 'present') {
        presentCount++;
        totalHours += data.hours;
      } else if (data.status === 'absent') {
        absentCount++;
      }
    }

    if (day === today && !isWeekend) {
      dayEl.classList.add('today');
    }

    calendarGrid.appendChild(dayEl);
  }

  document.getElementById('presentCount').textContent = presentCount;
  document.getElementById('absentCount').textContent = absentCount;
  document.getElementById('hoursCount').textContent = totalHours;
});
