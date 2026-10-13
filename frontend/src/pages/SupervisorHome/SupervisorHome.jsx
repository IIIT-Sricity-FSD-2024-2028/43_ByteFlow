/**
 * SupervisorHome — React port of frontend_V0/supervisor/.
 * Hardcoded initial content matches index.html; API data overwrites it.
 * No localStorage access, no redirects.
 */
import { useCallback, useEffect, useState } from 'react';
import * as api from '../../services/endpoints';
import { getUserId, getRole, registerSocket, enableAutoRefresh } from '../../services/socket';
import styles from './SupervisorHome.module.css';

function dialogInfo(message, options) {
  if (typeof window !== 'undefined' && window.dialog && typeof window.dialog.info === 'function') {
    window.dialog.info(message, options);
  }
}

const HARDCODED_FARMS = [
  { key: 'green-valley', name: 'Green Valley Farm', farmer: 'Ram Singh', area: '50 Acres', lastInsp: '2024-03-01', urgent: false, statusClass: 'active', statusText: 'Active', btnClass: '', btnText: 'Inspect Farm' },
  { key: 'sunrise', name: 'Sunrise Organics', farmer: 'Vikram Sahay', area: '45 Acres', lastInsp: '2024-03-02', urgent: false, statusClass: 'active', statusText: 'Active', btnClass: '', btnText: 'Inspect Farm' },
  { key: 'harvest', name: 'Harvest Fields', farmer: 'Arjun Patel', area: '60 Acres', lastInsp: '2024-02-15', urgent: true, urgentDate: true, statusClass: 'needs-inspection', statusText: 'Needs Inspection', btnClass: 'urgent', btnText: 'Schedule Immediate Inspection' },
  { key: 'golden', name: 'Golden Crops Ltd', farmer: 'Priya Sharma', area: '120 Acres', lastInsp: '2024-02-28', urgent: false, statusClass: 'active', statusText: 'Active', btnClass: '', btnText: 'Inspect Farm' },
];

const HARDCODED_TODOS = [
  { key: 't1', title: 'Visit Harvest Fields', time: 'Tomorrow, 10:00 AM', tag: 'inspection' },
  { key: 't2', title: 'Follow-up: Sunrise Organics', time: 'March 6', tag: 'followup' },
  { key: 't3', title: 'Submit Monthly Analytics', time: 'March 8', tag: 'report' },
];

export default function SupervisorHome() {
  const [farmers, setFarmers] = useState(null);
  const [todoItems, setTodoItems] = useState(null);
  const [stats, setStats] = useState(null);
  const [inspStats, setInspStats] = useState(null);
  const [loadError, setLoadError] = useState(false);

  const loadDashboardData = useCallback(async () => {
    const supervisorId = getUserId();
    if (!supervisorId) {
      console.error('No user ID found in localStorage');
      return;
    }
    try {
      const [farmersOverview, tasks, inspections] = await Promise.all([
        api.getFarmersOverview(supervisorId),
        api.getTasks(),
        api.getInspections(),
        api.getUsersByRole('Worker'),
      ]);
      const list = farmersOverview.farmers || [];
      setFarmers(list);

      const totalFarms = String(farmersOverview.totalFarmers).padStart(2, '0');
      const activeFarms = String(list.filter((f) => f.isActive === true).length).padStart(2, '0');
      const pendingCount = String(inspections.filter((i) => i.status === 'pending' || i.status === 'scheduled').length).padStart(2, '0');
      setStats({ totalFarms, activeFarms, pendingCount });

      const items = [];
      inspections
        .filter((i) => i.status === 'pending' || i.status === 'scheduled')
        .slice(0, 2)
        .forEach((inspection, idx) => {
          items.push({
            key: `insp-${inspection.id ?? idx}`,
            title: `Inspect ${inspection.farmName || 'Farm'}`,
            time: inspection.scheduledDate
              ? new Date(inspection.scheduledDate).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
              : 'TBD',
            tag: 'inspection',
          });
        });
      tasks
        .filter((t) => t.status !== 'completed')
        .slice(0, 2)
        .forEach((task, idx) => {
          items.push({
            key: `task-${task.id ?? idx}`,
            title: task.title || 'Unnamed Task',
            time: task.dueDate
              ? new Date(task.dueDate).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
              : 'TBD',
            tag: 'followup',
          });
        });
      if (items.length < 3) {
        items.push({
          key: 'report-filler',
          title: 'Submit Monthly Analytics',
          time: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          tag: 'report',
        });
      }
      setTodoItems(items);

      const now = new Date();
      const completedThisMonth = inspections.filter((i) => {
        const d = new Date(i.actualDate || i.scheduledDate);
        return i.status === 'completed' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }).length;
      const pending = inspections.filter((i) => i.status === 'pending' || i.status === 'scheduled').length;
      const scheduled = inspections.filter((i) => i.status === 'scheduled').length;
      setInspStats({ completedThisMonth, pending, scheduled });
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();

    registerSocket(getRole(), getUserId());
    const supervisorId = getUserId();
    enableAutoRefresh({
      users: () => {
        api.getFarmersOverview(supervisorId).then((farmersOverview) => {
          setFarmers(farmersOverview.farmers || []);
        }).catch((err) => console.error('Failed to refresh farmers:', err));
      },
      tasks: () => {
        api.getTasks().then(() => {
          console.log('Tasks updated, would refresh dashboard');
        }).catch((err) => console.error('Failed to refresh tasks:', err));
      },
      inspections: () => {
        api.getInspections().then(() => {
          console.log('Inspections updated, would refresh dashboard');
        }).catch((err) => console.error('Failed to refresh inspections:', err));
      },
    });
  }, [loadDashboardData]);

  const openTodoDetails = (item) => {
    dialogInfo(`Task: ${item.title}\nScheduled: ${item.time}`, { title: 'Task Details' });
  };

  const handleInspect = (farmName) => {
    dialogInfo(`Starting inspection for ${farmName}`, { title: 'Inspection' });
  };

  const handleAddTask = async () => {
    if (!window.dialog || typeof window.dialog.prompt !== 'function') return;
    const newTask = await window.dialog.prompt('Enter new task:', '', { title: 'Add Task' });
    if (newTask) {
      window.dialog.success(`Task "${newTask}" added to to-do list`, { title: 'Task Added' });
    }
  };

  const farmsToRender = farmers === null
    ? HARDCODED_FARMS
    : farmers.map((farmer) => ({
      key: farmer.id,
      name: farmer.farmName || 'Unnamed Farm',
      farmer: farmer.name,
      area: `${farmer.area || '0'} Acres`,
      lastInsp: farmer.lastInspectionDate ? new Date(farmer.lastInspectionDate).toISOString().split('T')[0] : 'Never',
      urgent: false,
      statusClass: farmer.isActive ? 'active' : 'needs-inspection',
      statusText: farmer.isActive ? 'Active' : 'Needs Inspection',
      btnClass: '',
      btnText: 'Inspect Farm',
    }));

  const todosToRender = todoItems === null ? HARDCODED_TODOS : todoItems;

  return (
    <div className={styles.dashboard}>
      <header className={styles['dashboard-header']}>
        <div className={styles['header-left']}>
          <div className={styles.logo}>
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <rect width="40" height="40" rx="12" fill="#EDE9FE" />
              <path d="M20 8L8 16l12 8 12-8-12-8zM8 24l12 8 12-8M8 20l12 8 12-8" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className={styles['header-title']}>
            <h1>Supervisor Dashboard</h1>
            <p>Multi-Farm Oversight System</p>
          </div>
        </div>
        <div className={styles['header-right']}>
          <button className={styles['icon-btn']} onClick={() => dialogInfo('Notifications: 3 new alerts', { title: 'Notifications' })}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </button>
          <button className={styles['icon-btn']} onClick={() => dialogInfo('Opening settings', { title: 'Settings' })}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
          <button className={styles['icon-btn']} onClick={() => dialogInfo('Profile menu', { title: 'Profile' })}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </button>
        </div>
      </header>

      <main className={styles['dashboard-content']}>
        <div className={styles['stats-grid']}>
          <div className={styles['stat-card']} onClick={() => console.log('Viewing Total Farms details')}>
            <p className={styles['stat-label']}>Total Farms</p>
            <p className={styles['stat-value']}>{loadError ? '--' : stats?.totalFarms ?? '04'}</p>
          </div>
          <div className={`${styles['stat-card']} ${styles.active}`} onClick={() => console.log('Viewing Active Farms details')}>
            <p className={styles['stat-label']}>Active Farms</p>
            <p className={styles['stat-value']}>{loadError ? '--' : stats?.activeFarms ?? '03'}</p>
            <div className={styles['stat-icon']}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
          </div>
          <div className={`${styles['stat-card']} ${styles.pending}`} onClick={() => console.log('Viewing Pending Inspections details')}>
            <p className={styles['stat-label']}>Pending Inspections</p>
            <p className={styles['stat-value']}>{loadError ? '--' : stats?.pendingCount ?? '01'}</p>
            <div className={styles['stat-icon']}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
            </div>
          </div>
        </div>

        <div className={styles['main-section']}>
          <div className={styles['farms-section']}>
            <div className={styles['section-header']}>
              <h2>Farm Overview</h2>
              <button className={styles['view-all-btn']} onClick={() => dialogInfo('Viewing all farms', { title: 'Farms' })}>View All</button>
            </div>

            <div className={styles['farms-grid']}>
              {loadError && <div className={styles['error-message']}>Failed to load farm data. Please try again later.</div>}
              {!loadError && farmsToRender.map((farm) => (
                <div key={farm.key} className={`${styles['farm-card']}${farm.urgent ? ` ${styles.urgent}` : ''}`}>
                  <div className={styles['farm-header']}>
                    <div className={styles['farm-image']}>
                      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                        <rect width="48" height="48" rx="12" fill={farm.urgent ? '#FEF3C7' : '#EDE9FE'} />
                        <path d="M24 12L12 20l12 8 12-8-12-8zM12 28l12 8 12-8M12 24l12 8 12-8" stroke={farm.urgent ? '#D97706' : '#7C3AED'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <div className={styles['farm-info']}>
                      <h3>{farm.name}</h3>
                      <p>Farmer: {farm.farmer}</p>
                    </div>
                    <span className={`${styles['status-badge']} ${styles[farm.statusClass]}`}>{farm.statusText}</span>
                  </div>
                  <div className={styles['farm-details']}>
                    <div className={styles['detail-item']}>
                      <span className={styles['detail-label']}>Area</span>
                      <span className={styles['detail-value']}>{farm.area}</span>
                    </div>
                    <div className={styles['detail-item']}>
                      <span className={styles['detail-label']}>Last Insp.</span>
                      <span className={`${styles['detail-value']}${farm.urgentDate ? ` ${styles.urgent}` : ''}`}>{farm.lastInsp}</span>
                    </div>
                  </div>
                  <button className={`${styles['inspect-btn']}${farm.btnClass ? ` ${styles[farm.btnClass]}` : ''}`} onClick={() => handleInspect(farm.name)}>
                    {farm.btnText}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.sidebar}>
            <div className={styles['todo-section']}>
              <div className={styles['section-header']}>
                <div>
                  <h2>To-Do List</h2>
                  <p>Visits & Follow-ups</p>
                </div>
                <button className={styles['add-btn']} onClick={handleAddTask}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </button>
              </div>

              <div className={styles['todo-list']}>
                {loadError && <div className={styles['error-message']}>Failed to load tasks. Please try again later.</div>}
                {!loadError && todosToRender.map((item) => (
                  <div key={item.key} className={`${styles['todo-item']} ${styles[item.tag]}`} onClick={() => openTodoDetails(item)}>
                    <div className={styles['todo-content']}>
                      <h4>{item.title}</h4>
                      <span className={styles['todo-time']}>{item.time}</span>
                    </div>
                    <span className={styles['todo-tag']}>{item.tag}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles['stats-section']}>
              <h2>Inspection Stats</h2>
              <div className={styles['inspection-stats']}>
                <div className={styles['stat-row']}>
                  <span className={styles['stat-name']}>Completed This Month</span>
                  <span className={styles['stat-count']}>{inspStats?.completedThisMonth ?? 12}</span>
                </div>
                <div className={styles['stat-row']}>
                  <span className={styles['stat-name']}>Pending</span>
                  <span className={styles['stat-count']}>{inspStats?.pending ?? 3}</span>
                </div>
                <div className={styles['stat-row']}>
                  <span className={styles['stat-name']}>Scheduled</span>
                  <span className={styles['stat-count']}>{inspStats?.scheduled ?? 5}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
