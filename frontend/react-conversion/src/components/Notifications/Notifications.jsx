import './Notifications.css';

export default function Notifications({ notifications = [] }) {
  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="sidebar-card fade-in">
      <div className="sidebar-card-header">
        <h3>Notifications</h3>
        <span className="notif-count">{unreadCount} new</span>
      </div>
      <div className="notifications-list">
        {notifications.length === 0 && (
          <p className="notif-empty">No notifications</p>
        )}
        {notifications.map((notif, idx) => (
          <div key={idx} className={`notif-item ${notif.read ? '' : 'unread'}`}>
            <div className={`notif-icon notif-icon-${notif.type || 'blue'}`}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
            <div className="notif-content">
              <p className="notif-title">{notif.title}</p>
              <p className="notif-desc">{notif.description}</p>
              <span className="notif-time">{notif.time}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
