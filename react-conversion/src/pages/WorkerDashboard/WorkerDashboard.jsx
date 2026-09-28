import { useState } from 'react';
import TaskCard from '../../components/TaskCard/TaskCard';
import WeeklyAttendance from '../../components/WeeklyAttendance/WeeklyAttendance';
import Notifications from '../../components/Notifications/Notifications';
import WeatherWidget from '../../components/WeatherWidget/WeatherWidget';
import './WorkerDashboard.css';

export default function WorkerDashboard({ onNavigate }) {
  const [tasks] = useState([]);
  const [attendance] = useState([]);
  const [currentAttendance] = useState(null);
  const [notifications] = useState([]);

  const userName = localStorage.getItem('userName') || 'Worker';
  const userRole = localStorage.getItem('userRole') || 'Worker';
  const initials = userName.split(' ').map(p => p[0]).join('').toUpperCase().substring(0, 2);

  const isCheckinDone = currentAttendance && currentAttendance.status !== 'approved' && currentAttendance.status !== 'rejected';
  const isCheckoutDisabled = !currentAttendance || currentAttendance.status !== 'present';
  const isCheckoutPending = currentAttendance?.status === 'pending_checkout';

  const getStatusText = () => {
    const att = currentAttendance;
    if (!att || att.status === 'approved' || att.status === 'rejected') {
      if (att?.status === 'rejected') return <div className="status-info status-rejected">Today's check-in was rejected by farmer</div>;
      return null;
    }
    if (att.status === 'pending_checkin') {
      return <div className="status-info status-pending">
        <div className="status-title">Checked In</div>
        <div className="status-detail">Status: <span className="status-badge-text pending">Pending</span></div>
      </div>;
    }
    if (att.status === 'present') {
      return <div className="status-info status-accepted">
        <div className="status-title">Checked In</div>
        <div className="status-detail">Status: <span className="status-badge-text accepted">Accepted</span></div>
      </div>;
    }
    if (att.status === 'pending_checkout') {
      return <div className="status-info status-pending">
        <div className="status-title">Checked Out</div>
        <div className="status-detail">Status: <span className="status-badge-text pending">Checkout Pending</span></div>
      </div>;
    }
    return null;
  };

  return (
    <div className="dashboard">
      <header className="header">
        <div className="header-left">
          <div className="avatar">{initials}</div>
          <div className="header-info">
            <h1>Welcome back, {userName.split(' ')[0]}!</h1>
            <p>{userRole}</p>
          </div>
        </div>
        <div className="header-right">
          <div className="attendance-status-area">{getStatusText()}</div>
          <button className="btn-checkin" disabled={isCheckinDone}>
            {isCheckinDone ? 'Checked In' : 'Check In'}
          </button>
          <button className="btn-checkout" disabled={isCheckoutDisabled || isCheckoutPending}>
            {isCheckoutPending ? 'Checked Out' : 'Check Out'}
          </button>
          <button className="icon-btn" title="Logout" onClick={() => { localStorage.clear(); window.location.href = '../global/index.html'; }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </header>

      <div className="main-grid">
        <div className="left-column">
          <section className="section fade-in">
            <div className="section-header">
              <div className="section-title-group">
                <h2>Today's Tasks</h2>
                <span className="section-badge">{tasks.length} Total</span>
              </div>
            </div>
            <div className="tasks-list">
              {tasks.length === 0 ? (
                <div className="no-tasks">No tasks assigned yet</div>
              ) : (
                tasks.map(task => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onStartTask={(id) => onNavigate('start-task', id)}
                    onMarkComplete={(id) => {}}
                    onViewDetails={(id) => onNavigate('view-details', id)}
                  />
                ))
              )}
            </div>
          </section>
          <WeeklyAttendance records={attendance} />
        </div>
        <aside className="sidebar">
          <Notifications notifications={notifications} />
          <WeatherWidget />
        </aside>
      </div>
    </div>
  );
}
