import { useEffect, useState } from 'react';
import styles from './GettingStarted.module.css';

const STATS = { workers: 5, fields: 4, crops: 4, area: 50 };

const CROPS = [
  { name: 'Wheat', emoji: '🌾', area: 15, status: 'Growing', progress: '85%' },
  { name: 'Corn', emoji: '🌽', area: 10, status: 'Growing', progress: '78%' },
  { name: 'Tomatoes', emoji: '🍅', area: 5, status: 'Ready to harvest', progress: '95%' },
  { name: 'Rice', emoji: '🍚', area: 20, status: 'Harvested', progress: '✓ Done' },
];

const REVENUE = 244000;

const EXPENSES = {
  labour: 45000, fertilizer: 22000, equipment: 18000,
  seeds: 15000, water: 8000, others: 12000,
};

const NET_INCOME = REVENUE - Object.values(EXPENSES).reduce((sum, v) => sum + v, 0);

const DISPLAY_DATE = 'March 4, 2026';

const ATTENDANCE = [
  { name: 'Ramu Pandu', present: true, hours: '8h' },
  { name: 'Priya Singh', present: true, hours: '7.5h' },
  { name: 'Amit Gupta', present: false, hours: '' },
  { name: 'Sunita Devi', present: true, hours: '6h' },
  { name: 'Vikram Reddy', present: true, hours: '8h' },
];

const FEATURES = [
  { icon: '📋', title: 'Task Management', text: 'Assign, track, and complete daily tasks with a Kanban board. Monitor progress from spraying to harvesting.' },
  { icon: '👥', title: 'Attendance Tracking', text: 'Mark daily attendance, track hours worked, manage leave requests, and view weekly summaries.' },
  { icon: '🌱', title: 'Crop Planning', text: 'Plan planting cycles, monitor crop health, and get alerts when it’s time to harvest or replant.' },
  { icon: '📦', title: 'Resource Management', text: 'Track fertilizers, seeds, equipment, and water. Get low-stock alerts before you run out.' },
  { icon: '💰', title: 'Finance Dashboard', text: 'Monitor revenue, expenses, and net income with charts. Access loan suggestions at competitive rates.' },
  { icon: '⏰', title: 'Smart Reminders', text: 'Never miss irrigation, fertilization, salary payments, or maintenance with priority-based reminders.' },
];

const ROLES = [
  { title: '👨‍🌾 Farmer', text: 'Plan crops, manage farm activities, assign tasks, and monitor productivity across the entire farm.', items: ['Plan crops and manage resources', 'Assign tasks to workers', 'Track farm activities and timelines', 'Manage expenses and income', 'Monitor yield and performance'] },
  { title: '👔 Supervisor', text: 'Support farm operations by monitoring activities, guiding farmers, and ensuring smooth field coordination.', items: ['Provide advisory support', 'Monitor farm operations', 'Review reports and analytics', 'Track inspections and visits', 'Maintain farmer records'] },
  { title: '👨‍🌾 Worker', text: 'Perform assigned farm tasks, update progress, track attendance, and communicate issues to the farmer.', items: ['View assigned daily tasks', 'Update task progress', 'Report crop or equipment issues', 'Track wages and payments', 'Mark attendance and work hours'] },
];

function fmtRs(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN');
}

function showAlert(message) {
  window.dialog.info(message, { title: 'Notice' });
}

export default function GettingStarted({ onNavigate }) {
  const [containerWidth, setContainerWidth] = useState('1100px');

  useEffect(() => {
    function handleResize() {
      if (window.innerWidth < 768) {
        setContainerWidth('95%');
      } else {
        setContainerWidth('1100px');
      }
    }
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  function scrollToFeatures() {
    document.getElementById('features').scrollIntoView({ behavior: 'smooth' });
  }

  function renderCrops() {
    return CROPS.map((crop) => (
      <div className={styles['crop-item']} key={crop.name}>
        <div className={styles['crop-name']}>{crop.emoji} {crop.name}</div>
        <div className={styles['crop-details']}>{crop.area} acres - {crop.status}</div>
        <div className={styles['crop-progress']}>{crop.progress}</div>
        <div className={styles.clear}></div>
      </div>
    ));
  }

  return (
    <div className={styles.wrapper}>
      <title>{`FarmOps - {India's} #1 Farm Management Platform`}</title>
      <div className={styles.header}>
        <div className={styles.container} style={{ width: containerWidth }}>
          <div className={styles.logo}>Farm<span>Ops</span></div>
          <div className={styles['nav-buttons']}>
            <button className={styles['btn-start']} onClick={() => onNavigate && onNavigate('register')}>Get Started</button>
            <button className={styles['btn-login']} onClick={() => { onNavigate && onNavigate('role-select'); }}>Log In</button>
          </div>
          <div className={styles['nav-links']}>
            <a href="#features">Features</a>
            <a href="#roles">Farm Management</a>
            <a href="#finance">Finance</a>
          </div>
          <div className={styles.clear}></div>
        </div>
      </div>

      <div className={styles.container} style={{ width: containerWidth }}>
        <div className={styles.hero}>
          <div className={styles['hero-left']}>
            <div className={styles.badge}>Indias #1 Farm Management Platform</div>
            <h1>Grow Smarter, <span className={styles.highlight}>Harvest Better</span></h1>
            <p>A complete operations platform for farmers, supervisors, and agri businesses — manage crops, workers, finances, and resources all in one place.</p>
            <div className={styles['hero-buttons']}>
              <button className={styles['btn-start']} onClick={() => onNavigate && onNavigate('register')}>Get Started</button>
              <button className={styles['btn-outline']} onClick={scrollToFeatures}>See How It Works →</button>
            </div>
          </div>
          <div className={styles['hero-right']}>
            <div className={styles['stats-row']} id="stats-container">
              <div className={styles['stat-box']}>
                <h3 id="worker-count">{STATS.workers}</h3>
                <p>Workers</p>
              </div>
              <div className={styles['stat-box']}>
                <h3 id="field-count">{STATS.fields}</h3>
                <p>Fields</p>
              </div>
              <div className={styles['stat-box']}>
                <h3 id="crop-count">{STATS.crops}</h3>
                <p>Crops</p>
              </div>
              <div className={styles['stat-box']}>
                <h3 id="area-count">{STATS.area}</h3>
                <p>Total Area (ac)</p>
              </div>
              <div className={styles.clear}></div>
            </div>
            <div id="crop-list">{renderCrops()}</div>
            <div style={{ marginTop: '10px', fontSize: '12px', color: '#888', textAlign: 'center' }} id="current-date">{DISPLAY_DATE}</div>
          </div>
          <div className={styles.clear}></div>
        </div>

        <div className={styles.features} id="features">
          <h2 className={styles['section-title']}>Everything Your Farm Needs to Thrive</h2>
          <p className={styles['section-subtitle']}>From daily task assignment to financial insights — manage your entire operation on one platform.</p>
          <div className={styles['feature-grid']}>
          {FEATURES.map((f) => (
            <div key={f.title} className={styles['feature-box']} onClick={(e) => showAlert('Feature: ' + e.currentTarget.getElementsByTagName('h3')[0].innerHTML + '\nLearn more about this feature in the full dashboard!')}>
              <div className={styles['feature-icon']}>{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
          </div>
        </div>

        <div className={styles.roles} id="roles">
          <h2 className={styles['section-title']}>Built for Every Person on the Farm</h2>
          <p className={styles['section-subtitle']}>FarmOps adapts to every role — whether you're in the fields, managing a farm, or overseeing multiple properties.</p>
          {ROLES.map((r) => (
            <div key={r.title} className={styles['role-card']} onClick={(e) => showAlert('Role: ' + e.currentTarget.getElementsByTagName('h3')[0].innerHTML + '\nSwitch to this role view in the full application!')}>
              <h3>{r.title}</h3>
              <p>{r.text}</p>
              <ul className={styles['role-list']}>
                {r.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          ))}
          <div className={styles.clear}></div>
        </div>

        <div className={styles['crop-resource']}>
          <h2 className={styles['section-title']}>Your Fields, Always Healthy</h2>
          <p className={styles['section-subtitle']}>Monitor every crop, plan planting schedules, and track all resources</p>
          <div className={styles['crop-left']}>
            <h3 style={{ marginBottom: '15px' }}>Farm Resource Inventory</h3>
            <table className={styles['resource-table']} id="resource-table">
              <tbody>
                <tr>
                  <td><b>🌾 Wheat</b></td>
                  <td>15 acres - Growing</td>
                  <td>Black soil - Rampur Gujarat</td>
                </tr>
                <tr>
                  <td><b>🌽 Corn</b></td>
                  <td>10 acres - Growing</td>
                  <td>Loamy soil</td>
                </tr>
                <tr>
                  <td><b>🍅 Tomatoes</b></td>
                  <td>5 acres - Ready to harvest!</td>
                  <td>Red soil</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className={styles['crop-right']}>
            <div className={styles['alert-box']} id="alert-box">
              <h4>⚠️ Disease Alerts</h4>
              <div className={styles['alert-item']}>🌾 Leaf Rust - Wheat</div>
              <div className={styles['alert-item']}>🍚 Bacterial Blight - Rice</div>
              <div className={styles['alert-item']}>🌽 Corn Smut - Corn</div>
            </div>
            <div style={{ backgroundColor: '#e8f0e3', padding: '12px', borderRadius: '8px' }} id="planting-info">
              <strong>📅 Upcoming Planting:</strong> Next cycle: Potatoes &amp; Onions (April 15)
            </div>
          </div>
          <div className={styles.clear}></div>
        </div>

        <div className={styles['finance-attendance']} id="finance">
          <h2 className={styles['section-title']}>Track Wages and Attendance</h2>
          <p className={styles['section-subtitle']}>Review farm revenue, expense breakdown, and worker attendance.</p>
          <div className={styles['finance-content']}>
            <div className={styles['finance-left']}>
              <h3 style={{ marginBottom: '15px' }}>💰 Total Revenue</h3>
              <div className={styles['revenue-box']}>
                <h2 id="revenue-amount">{fmtRs(REVENUE)}</h2>
                <p>This month across all farms</p>
                <p style={{ fontSize: '18px', color: '#2c6e2c' }}><strong>Net Income: <span id="net-income">{fmtRs(NET_INCOME)}</span></strong> (Input costs and wages)</p>
              </div>
              <h3 style={{ margin: '20px 0 10px' }}>Expense Breakdown</h3>
              <table className={styles['expense-table']} id="expense-table">
                <tbody>
                  <tr><td>Labour Wages</td><td id="expense-labour">{fmtRs(EXPENSES.labour)}</td></tr>
                  <tr><td>Fertilizers</td><td id="expense-fertilizer">{fmtRs(EXPENSES.fertilizer)}</td></tr>
                  <tr><td>Equipment</td><td id="expense-equipment">{fmtRs(EXPENSES.equipment)}</td></tr>
                  <tr><td>Seeds</td><td id="expense-seeds">{fmtRs(EXPENSES.seeds)}</td></tr>
                  <tr><td>Water / Irrigation</td><td id="expense-water">{fmtRs(EXPENSES.water)}</td></tr>
                  <tr><td>Others</td><td id="expense-others">{fmtRs(EXPENSES.others)}</td></tr>
                </tbody>
              </table>
            </div>
            <div className={styles['attendance-right']}>
              <h3 style={{ marginBottom: '15px' }}>Worker Attendance</h3>
              <p className={styles['attendance-date']} id="attendance-date">{DISPLAY_DATE}</p>
              <ul className={styles['attendance-list']} id="attendance-list">
                {ATTENDANCE.map((w) => (
                  <li key={w.name}>
                    <span>{w.name}</span>
                    {w.present
                      ? <span className={styles['status-present']}>Present · {w.hours}</span>
                      : <span className={styles['status-absent']}>Absent</span>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className={styles.cta}>
          <h2>Ready to Transform Your Farm Operations?</h2>
          <p>Join thousands of farmers across India using FarmOps to manage their land, workers, and finances.</p>
          <button className={styles['btn-white']} onClick={() => onNavigate && onNavigate('register')}>Get Started</button>
          <button className={styles['btn-outline-white']} onClick={() => onNavigate && onNavigate('role-select')}>Login</button>
        </div>
      </div>

      <div className={styles.footer}>
        <div className={styles.container} style={{ width: containerWidth }}>
          <div className={styles['footer-left']}>
            <h3 style={{ color: '#ffa500', marginBottom: '10px' }}>FarmOps</h3>
            <p>India's comprehensive farm operations platform. Built for farmers, workers and supervisors by people who understand the land.</p>
            <p style={{ marginTop: '15px' }}><strong>Platform:</strong> Farmer Dashboard<br />
            <strong>Features:</strong> Crop Planning, Task Management, Resource Tracking, Worker Management, Tasks Allotment and Management, Reports &amp; Analytics</p>
          </div>
          <div className={styles['footer-right']}>
            <p><strong>Support</strong><br />
            <a href="#">Help Center</a><br />
            <a href="#">Contact Us</a><br />
            <a href="#">Privacy Policy</a><br />
            <a href="#">Terms of Service</a></p>
          </div>
          <div className={styles.clear}></div>
          <hr />
          <p style={{ textAlign: 'center', fontSize: '12px' }}>© 2026 FarmOps. All rights reserved. Growing smarter together.</p>
        </div>
      </div>
    </div>
  );
}
