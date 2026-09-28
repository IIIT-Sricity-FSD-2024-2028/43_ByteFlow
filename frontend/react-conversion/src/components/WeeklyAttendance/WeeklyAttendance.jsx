import './WeeklyAttendance.css';

export default function WeeklyAttendance({ records = [] }) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const today = new Date();
  const currentDayOfWeek = today.getDay();
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((currentDayOfWeek + 6) % 7));

  return (
    <div className="section fade-in">
      <div className="section-header">
        <h2>Weekly Attendance</h2>
      </div>
      <div className="attendance-tracker">
        {days.map((day, index) => {
          const dayDate = new Date(monday);
          dayDate.setDate(monday.getDate() + index);
          const dateStr = dayDate.toISOString().split('T')[0];
          const isWeekend = index >= 5;
          const isFuture = dayDate > today;
          const record = records.find(r => r.date === dateStr);

          let statusClass = '';
          let hours = '--';

          if (isWeekend) {
            statusClass = 'weekend';
          } else if (isFuture) {
            hours = '--';
          } else if (record && (record.status === 'present' || record.status === 'approved' || record.status === 'pending_checkin' || record.status === 'pending_checkout')) {
            statusClass = 'present';
            hours = (record.status === 'present' || record.status === 'approved') ? '8h' : '--';
          } else if (!record || record.status === 'rejected') {
            statusClass = 'absent';
            hours = '--';
          }

          return (
            <div key={dayKeys[index]} className="attendance-day">
              <span className="day-label">{day}</span>
              <div className={`day-status ${statusClass}`}>
                {statusClass === 'present' && (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
                {statusClass === 'absent' && (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                )}
                {statusClass === 'weekend' && (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                )}
              </div>
              <span className="day-hours">{hours}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
