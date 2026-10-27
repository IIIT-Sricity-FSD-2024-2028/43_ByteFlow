import calendarIcon from '../../../assets/farmer-dashboard/calendar.png';

export default function RemindersList({ tasks = [], locked = false, lockedMessage = '' }) {
  if (locked) {
    return (
      <div className="no-data locked-message" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#92400E' }}>
        🔒 {lockedMessage || 'Complete supervisor onboarding to access this feature.'}
      </div>
    );
  }

  if (!tasks.length) {
    return <div className="no-data">No pending reminders</div>;
  }

  return tasks.map((task) => {
    const priority = ['high', 'medium', 'low'].includes(task.priority?.toLowerCase())
      ? task.priority.toLowerCase()
      : 'medium';

    return (
      <div className="reminder-item" key={task.id || task.title}>
        <img src={calendarIcon} alt="" />
        <div className="reminder-content">
          <span className="reminder-title">{task.title || 'Task'}</span>
          <span className="reminder-time">
            {task.reminderDetail || `Due: ${task.deadline || 'Not set'}`}
          </span>
        </div>
        <span className={`priority-badge ${priority}`}>
          {task.type === 'resource' ? 'Low stock' : priority}
        </span>
      </div>
    );
  });
}
