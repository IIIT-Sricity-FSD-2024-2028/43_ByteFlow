import { useState } from 'react';
import TaskCard from '../../components/TaskCard/TaskCard';
import WeeklyAttendance from '../../components/WeeklyAttendance/WeeklyAttendance';
import Notifications from '../../components/Notifications/Notifications';
import WeatherWidget from '../../components/WeatherWidget/WeatherWidget';
import StatsCard from '../../components/StatsCard/StatsCard';
import QuickActions from '../../components/QuickActions/QuickActions';
import { LANDING_URL } from '../../services/storage';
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

  const tasksCompleted = 12; // Example data
  const attendancePercentage = 85; // Example data
  const hoursThisWeek = '32/40'; // Example data with progress

  const checkCircleIcon = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/>
    </svg>
  );

  const calendarIcon = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
      <line x1="16" y1="2" x2="16" y2="6"/>
      <line x1="8" y1="2" x2="8" y2="6"/>
      <line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  );

  const clockIcon = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10"/>
      <line x1="12" y1="8" x2="12" y2="12"/>
      <line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  );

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
          <button className="icon-btn" title="Logout" onClick={() => { localStorage.clear(); window.location.href = LANDING_URL; }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </header>

      <div className="stats-row">
        <StatsCard
          icon={checkCircleIcon}
          title="Tasks Completed"
          value={tasksCompleted}
          subtitle="This month"
          iconColor="#10B981"
          iconBgColor="#ECFDF5"
        />
        <StatsCard
          icon={calendarIcon}
          title="Attendance"
          value={`${attendancePercentage}%`}
          subtitle="Last 30 days"
          iconColor="#3B82F6"
          iconBgColor="#EFF6FF"
        />
        <StatsCard
          icon={clockIcon}
          title="Hours This Week"
          value={hoursThisWeek}
          subtitle="40 hour target"
          iconColor="#F59E0B"
          iconBgColor="#FFFBEB"
        />
      </div>

      <div className="main-grid">
        <div className="left-column">
          <section className="section fade-in">
            <div className="section-header">
              <div className="section-title-group">
                <h2>Today's Tasks</h2>
                <span className="section-badge">1 Active | 2 Total</span>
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
          <QuickActions onNavigate={onNavigate} />
          <Notifications notifications={notifications} />
          <WeatherWidget />
        </aside>
      </div>
    </div>
  );
}
