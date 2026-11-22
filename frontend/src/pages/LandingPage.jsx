import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './LandingPage.css';
import { getSession } from '../services/storage';

// Crop emojis mapping (from legacy getting-started/index.js)
const CROP_EMOJIS = {
  Wheat: '🌾',
  Rice: '🍚',
  Corn: '🌽',
  Tomatoes: '🍅',
  Cotton: '🧵',
  Sugarcane: '🎋',
  Potatoes: '🥔',
  Onions: '🧅',
};

const DEFAULT_STATS = { workers: 5, fields: 4, crops: 4, area: 50 };

const DEFAULT_EXPENSES = {
  labour: 45000,
  fertilizer: 22000,
  equipment: 18000,
  seeds: 15000,
  water: 8000,
  others: 12000,
};

const FEATURES = [
  { icon: '📋', title: 'Task Management', text: 'Assign, track, and complete daily tasks with a Kanban board. Monitor progress from spraying to harvesting.' },
  { icon: '👥', title: 'Attendance Tracking', text: 'Mark daily attendance, track hours worked, manage leave requests, and view weekly summaries.' },
  { icon: '🌱', title: 'Crop Planning', text: 'Plan planting cycles, monitor crop health, and get alerts when it’s time to harvest or replant.' },
  { icon: '📦', title: 'Resource Management', text: 'Track fertilizers, seeds, equipment, and water. Get low-stock alerts before you run out.' },
  { icon: '💰', title: 'Finance Dashboard', text: 'Monitor revenue, expenses, and net income with charts. Access loan suggestions at competitive rates.' },
  { icon: '⏰', title: 'Smart Reminders', text: 'Never miss irrigation, fertilization, salary payments, or maintenance with priority-based reminders.' },
];

const ROLES = [
  {
    title: '👨‍🌾 Farmer',
    text: 'Plan crops, manage farm activities, assign tasks, and monitor productivity across the entire farm.',
    items: [
      'Plan crops and manage resources',
      'Assign tasks to workers',
      'Track farm activities and timelines',
      'Manage expenses and income',
      'Monitor yield and performance',
    ],
  },
  {
    title: '👔 Supervisor',
    text: 'Support farm operations by monitoring activities, guiding farmers, and ensuring smooth field coordination.',
    items: [
      'Provide advisory support',
      'Monitor farm operations',
      'Review reports and analytics',
      'Track inspections and visits',
      'Maintain farmer records',
    ],
  },
  {
    title: '👨‍🌾 Worker',
    text: 'Perform assigned farm tasks, update progress, track attendance, and communicate issues to the farmer.',
    items: [
      'View assigned daily tasks',
      'Update task progress',
      'Report crop or equipment issues',
      'Track wages and payments',
      'Mark attendance and work hours',
    ],
  },
];

const RESOURCE_ROWS = [
  ['🌾 Wheat', '15 acres - Growing', 'Black soil - Rampur Gujarat'],
  ['🌽 Corn', '10 acres - Growing', 'Loamy soil'],
  ['🍅 Tomatoes', '5 acres - Ready to harvest!', 'Red soil'],
];

const DISEASE_ALERTS = ['🌾 Leaf Rust - Wheat', '🍚 Bacterial Blight - Rice', '🌽 Corn Smut - Corn'];

const EXPENSE_FIELDS = [
  ['labour', 'Labour Wages'],
  ['fertilizer', 'Fertilizer Cost'],
  ['equipment', 'Equipment Cost'],
  ['seeds', 'Seeds Cost'],
  ['water', 'Water/Irrigation Cost'],
  ['others', 'Other Expenses'],
];

const EXPENSE_LABELS = {
  labour: 'Labour Wages',
  fertilizer: 'Fertilizers',
  equipment: 'Equipment',
  seeds: 'Seeds',
  water: 'Water / Irrigation',
  others: 'Others',
};

const DEFAULT_ATTENDANCE = [
  { name: 'Ramu Pandu', status: 'Present · 8h', present: true },
  { name: 'Priya Singh', status: 'Present · 7.5h', present: true },
  { name: 'Amit Gupta', status: 'Absent', present: false },
  { name: 'Sunita Devi', status: 'Present · 8h', present: true },
  { name: 'Vikram Reddy', status: 'Present · 8h', present: true },
];

// Mirrors legacy api-client.js _doRequest() header set
async function fetchJson(url, options = {}) {
  const token = getSession().token;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-role': getSession().role || 'Worker',
      'x-user-id': getSession().userId || '',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

function unwrap(data) {
  if (!data) return null;
  if (Array.isArray(data)) return data;
  if (typeof data === 'object' && 'data' in data) return data.data;
  return data;
}

function formatINR(value) {
  return '₹' + Number(value).toLocaleString('en-IN');
}

function formatLongDate(date) {
  return date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

export default function LandingPage() {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const attendanceMarked = useRef(false);

  const [stats, setStats] = useState(DEFAULT_STATS);
  const [cropState, setCropState] = useState({ status: 'loading', items: [] });
  const [finance, setFinance] = useState({
    revenue: 244000,
    netIncome: 71000,
    expenses: DEFAULT_EXPENSES,
  });
  const [attendance, setAttendance] = useState(DEFAULT_ATTENDANCE);

  const currentDate = formatLongDate(new Date());

  // ---- legacy index.js: initializeApp() ----
  useEffect(() => {
    updateFarmStats();
    loadFinanceData();
    loadCrops();
    loadWorkers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- legacy index.js: addHoverEffects() ----
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const buttons = root.querySelectorAll('button');
    const enter = function () {
      this.style.transform = 'translateY(-2px)';
      this.style.transition = 'all 0.2s ease';
    };
    const leave = function () {
      this.style.transform = 'translateY(0)';
    };
    buttons.forEach((b) => {
      b.addEventListener('mouseenter', enter);
      b.addEventListener('mouseleave', leave);
    });
    return () => {
      buttons.forEach((b) => {
        b.removeEventListener('mouseenter', enter);
        b.removeEventListener('mouseleave', leave);
      });
    };
  }, []);

  // ---- legacy index.js: handleResize() ----
  useEffect(() => {
    const handleResize = () => {
      const container = rootRef.current ? rootRef.current.querySelector('.container') : null;
      if (container) container.style.width = window.innerWidth < 768 ? '95%' : '1100px';
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ---- legacy index.js: updateFarmStats() ----
  async function updateFarmStats() {
    try {
      const [usersJson, cropsJson] = await Promise.all([fetchJson('/api/users'), fetchJson('/api/crops')]);
      const users = unwrap(usersJson) || [];
      const cropList = unwrap(cropsJson) || [];
      const workers = users.filter((u) => u.role === 'Worker');
      const totalArea = cropList.reduce((sum, c) => sum + (c.area || 0), 0);
      setStats({ ...DEFAULT_STATS, workers: workers.length, crops: cropList.length, area: totalArea });
    } catch (error) {
      console.log('Using default farm stats');
    }
  }

  // ---- legacy index.js: loadFinanceData() ----
  async function loadFinanceData() {
    try {
      const json = await fetchJson('/api/finance/summary');
      const financeData = unwrap(json);
      if (financeData) {
        setFinance((f) => {
          const next = { ...f, expenses: { ...f.expenses } };
          if (financeData.expenses) {
            Object.keys(DEFAULT_EXPENSES).forEach((key) => {
              next.expenses[key] = financeData.expenses[key] || DEFAULT_EXPENSES[key];
            });
          }
          if (financeData.revenue) next.revenue = financeData.revenue;
          if (financeData.netIncome !== undefined) {
            next.netIncome = financeData.netIncome;
          } else {
            const total = Object.values(next.expenses).reduce((sum, v) => sum + v, 0);
            next.netIncome = next.revenue - total;
          }
          return next;
        });
      }
    } catch (error) {
      console.log('Using default finance data');
    }
  }

  // ---- legacy index.js: loadCrops() ----
  async function loadCrops() {
    try {
      const json = await fetchJson('/api/crops');
      const cropList = unwrap(json) || [];
      setCropState({ status: 'ok', items: cropList });
    } catch (error) {
      console.error('Failed to load crops:');
      setCropState({ status: 'error', items: [] });
    }
  }

  // ---- legacy index.js: loadWorkers() ----
  async function loadWorkers() {
    try {
      const json = await fetchJson('/api/users');
      const users = unwrap(json) || [];
      const workers = users.filter((u) => u.role === 'Worker');
      if (!workers || workers.length === 0) {
        setAttendance([]);
        return;
      }
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes();
      const timeString = hours + 'h ' + (minutes > 0 ? minutes + 'm' : '');
      setAttendance(
        workers.map((w) => ({
          name: w.name || w.firstName + ' ' + w.lastName,
          status: 'Present · ' + timeString,
          present: true,
        })),
      );
    } catch (error) {
      console.error('Failed to load workers:');
    }
  }

  // ---- legacy index.js: updateExpenses() ----
  function updateExpenses() {
    const answers = {};
    EXPENSE_FIELDS.forEach(([key, label]) => {
      answers[key] = window.prompt('Enter ' + label + ':', finance.expenses[key]);
    });

    const nextExpenses = { ...finance.expenses };
    EXPENSE_FIELDS.forEach(([key]) => {
      const value = answers[key];
      if (value !== null && !isNaN(parseFloat(value))) nextExpenses[key] = parseFloat(value);
    });

    const toSave = {};
    EXPENSE_FIELDS.forEach(([key], i) => {
      toSave[key] = parseFloat(answers[key]) || DEFAULT_EXPENSES[key];
    });

    const total = Object.values(nextExpenses).reduce((sum, v) => sum + v, 0);
    setFinance((f) => ({ ...f, expenses: nextExpenses, netIncome: f.revenue - total }));

    fetchJson('/api/finance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expenses: toSave }),
    }).catch(() => {
      console.log('Could not save to backend');
    });

    window.alert('Expenses updated successfully!');
  }

  // ---- legacy index.js: updateRevenue() (revenue-box double click) ----
  function updateRevenue() {
    const input = window.prompt('Enter total revenue for this month:', finance.revenue);
    if (input !== null && !isNaN(parseFloat(input))) {
      const revenue = parseFloat(input);
      const total = Object.values(finance.expenses).reduce((sum, v) => sum + v, 0);
      setFinance((f) => ({ ...f, revenue, netIncome: revenue - total }));

      fetchJson('/api/finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revenue }),
      }).catch(() => {
        console.log('Could not save to backend');
      });

      window.alert('Revenue updated successfully!');
    }
  }

  // ---- legacy index.js: toggleAttendance() ----
  async function toggleAttendance() {
    if (!attendanceMarked.current) {
      await loadWorkers();
      attendanceMarked.current = true;
      window.alert('Attendance marked for today!');
    } else {
      window.alert('Attendance already marked for today. Come back tomorrow!');
    }
  }

  const scrollToFeatures = () => {
    const el = document.getElementById('features');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const btnSmallStyle = {
    marginTop: '15px',
    padding: '8px 16px',
    backgroundColor: '#2c6e2c',
    color: 'white',
    border: 'none',
    borderRadius: '5px',
    cursor: 'pointer',
  };

  return (
    <div className="getting-started-page" ref={rootRef}>
      {/* ==================== HEADER ==================== */}
      <div className="header">
        <div className="container">
          <div className="logo">
            Farm<span>Ops</span>
          </div>
          <div className="nav-buttons">
            <button className="btn-start" onClick={() => navigate('/admin-role-select')}>
              Get Started
            </button>
            <button className="btn-login" onClick={() => navigate('/admin-role-select')}>
              Log In
            </button>
          </div>
          <div className="nav-links">
            <a href="#features">Features</a>
            <a href="#roles">Farm Management</a>
            <a href="#finance">Finance</a>
          </div>
          <div className="clear"></div>
        </div>
      </div>

      <div className="container">
        {/* ==================== HERO SECTION ==================== */}
        <div className="hero">
          <div className="hero-left">
            <div className="badge">India&rsquo;s #1 Farm Management Platform</div>
            <h1>
              Grow Smarter, <span className="highlight">Harvest Better</span>
            </h1>
            <p>
              A complete operations platform for farmers, supervisors, and agri businesses &mdash; manage crops,
              workers, finances, and resources all in one place.
            </p>
            <div className="hero-buttons">
              <button className="btn-start" onClick={() => navigate('/admin-role-select')}>
                Get Started
              </button>
              <button className="btn-outline" onClick={scrollToFeatures}>
                See How It Works &rarr;
              </button>
            </div>
          </div>
          <div className="hero-right">
            <div className="stats-row" id="stats-container">
              <div className="stat-box">
                <h3 id="worker-count">{stats.workers}</h3>
                <p>Workers</p>
              </div>
              <div className="stat-box">
                <h3 id="field-count">{stats.fields}</h3>
                <p>Fields</p>
              </div>
              <div className="stat-box">
                <h3 id="crop-count">{stats.crops}</h3>
                <p>Crops</p>
              </div>
              <div className="stat-box">
                <h3 id="area-count">{stats.area}</h3>
                <p>Total Area (ac)</p>
              </div>
              <div className="clear"></div>
            </div>
            <div id="crop-list">
              {cropState.status === 'loading' && (
                <div className="crop-item loading-crops">
                  <div className="crop-name">Loading crops...</div>
                </div>
              )}
              {cropState.status === 'error' && (
                <div className="crop-item">
                  <div className="crop-name">Failed to load crops</div>
                </div>
              )}
              {cropState.status === 'ok' && cropState.items.length === 0 && (
                <div className="crop-item">
                  <div className="crop-name">No crops found</div>
                  <div className="crop-details">Add a new crop to get started</div>
                </div>
              )}
              {cropState.status === 'ok' &&
                cropState.items.map((crop, i) => {
                  const emoji = CROP_EMOJIS[crop.name] || '🌱';
                  const statusText = crop.status === 'harvested' ? '✓ Done' : `${crop.health || 85}%`;
                  return (
                    <div className="crop-item" key={i}>
                      <div className="crop-name">
                        {emoji} {crop.name}
                      </div>
                      <div className="crop-details">
                        {crop.area || 0} acres - {crop.status || 'Growing'}
                      </div>
                      <div className="crop-progress">{statusText}</div>
                      <div className="clear"></div>
                    </div>
                  );
                })}
            </div>
            <div style={{ marginTop: '10px', fontSize: '12px', color: '#888', textAlign: 'center' }} id="current-date">
              {currentDate}
            </div>
          </div>
          <div className="clear"></div>
        </div>

        {/* ==================== CORE FEATURES SECTION ==================== */}
        <div className="features" id="features">
          <h2 className="section-title">Everything Your Farm Needs to Thrive</h2>
          <p className="section-subtitle">
            From daily task assignment to financial insights &mdash; manage your entire operation on one platform.
          </p>
          {FEATURES.map((feature) => (
            <div
              className="feature-box"
              key={feature.title}
              onClick={() =>
                window.alert(
                  'Feature: ' + feature.title + '\nLearn more about this feature in the full dashboard!',
                )
              }
            >
              <div className="feature-icon">{feature.icon}</div>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </div>
          ))}
          <div className="clear"></div>
        </div>

        {/* ==================== USER ROLES SECTION ==================== */}
        <div className="roles" id="roles">
          <h2 className="section-title">Built for Every Person on the Farm</h2>
          <p className="section-subtitle">
            FarmOps adapts to every role &mdash; whether you&rsquo;re in the fields, managing a farm, or overseeing
            multiple properties.
          </p>

          {ROLES.map((role) => (
            <div
              className="role-card"
              key={role.title}
              onClick={() => window.alert('Role: ' + role.title + '\nSwitch to this role view in the full application!')}
            >
              <h3>{role.title}</h3>
              <p>{role.text}</p>
              <ul className="role-list">
                {role.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
          <div className="clear"></div>
        </div>

        {/* ==================== CROP AND RESOURCE MANAGEMENT ==================== */}
        <div className="crop-resource">
          <h2 className="section-title">Your Fields, Always Healthy</h2>
          <p className="section-subtitle">Monitor every crop, plan planting schedules, and track all resources</p>

          <div className="crop-left">
            <h3 style={{ marginBottom: '15px' }}>Farm Resource Inventory</h3>
            <table className="resource-table" id="resource-table">
              <tbody>
                {RESOURCE_ROWS.map((row) => (
                  <tr key={row[0]}>
                    <td>
                      <b>{row[0]}</b>
                    </td>
                    <td>{row[1]}</td>
                    <td>{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="crop-right">
            <div className="alert-box" id="alert-box">
              <h4>⚠️ Disease Alerts</h4>
              {DISEASE_ALERTS.map((alert) => (
                <div className="alert-item" key={alert}>
                  {alert}
                </div>
              ))}
            </div>
            <div style={{ backgroundColor: '#e8f0e3', padding: '12px', borderRadius: '8px' }} id="planting-info">
              <strong>📅 Upcoming Planting:</strong> Next cycle: Potatoes &amp; Onions (April 15)
            </div>
          </div>
          <div className="clear"></div>
        </div>

        {/* ==================== FINANCE & ATTENDANCE ==================== */}
        <div className="finance-attendance" id="finance">
          <div className="finance-left">
            <h3 style={{ marginBottom: '15px' }}>💰 Total Revenue</h3>
            <div className="revenue-box" onDoubleClick={updateRevenue}>
              <h2 id="revenue-amount">{formatINR(finance.revenue)}</h2>
              <p>This month across all farms</p>
              <p style={{ fontSize: '18px', color: '#2c6e2c' }}>
                <strong>
                  Net Income: <span id="net-income">{formatINR(finance.netIncome)}</span>
                </strong>{' '}
                (Input costs and wages)
              </p>
            </div>
            <h3 style={{ margin: '20px 0 10px' }}>Expense Breakdown</h3>
            <table className="expense-table" id="expense-table">
              <tbody>
                {EXPENSE_FIELDS.map(([key]) => (
                  <tr key={key}>
                    <td>{EXPENSE_LABELS[key]}</td>
                    <td id={'expense-' + key}>{formatINR(finance.expenses[key])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="btn-small" onClick={updateExpenses} style={btnSmallStyle}>
              Update Expenses
            </button>
          </div>

          <div className="attendance-right">
            <h3 style={{ marginBottom: '15px' }}>
              Worker Attendance &mdash; <span id="attendance-date">{currentDate}</span>
            </h3>
            <ul className="attendance-list" id="attendance-list">
              {attendance.length === 0 ? (
                <li>No workers found</li>
              ) : (
                attendance.map((worker) => (
                  <li key={worker.name}>
                    {worker.name}{' '}
                    {worker.status ? (
                      <span className={worker.present ? 'status-present' : 'status-absent'}>{worker.status}</span>
                    ) : (
                      <span className="status-absent">Absent</span>
                    )}
                  </li>
                ))
              )}
            </ul>
            <button className="btn-small" onClick={toggleAttendance} style={btnSmallStyle}>
              Mark Today&rsquo;s Attendance
            </button>
          </div>
          <div className="clear"></div>
        </div>

        {/* ==================== CALL TO ACTION ==================== */}
        <div className="cta">
          <h2>Ready to Transform Your Farm Operations?</h2>
          <p>Join thousands of farmers across India using FarmOps to manage their land, workers, and finances.</p>
          <button className="btn-white" onClick={() => navigate('/admin-role-select')}>
            Get Started
          </button>
          <button className="btn-outline-white" onClick={() => navigate('/admin-role-select')}>
            Login
          </button>
        </div>
      </div>

      {/* ==================== FOOTER ==================== */}
      <div className="footer">
        <div className="container">
          <div className="footer-left">
            <h3 style={{ color: '#ffa500', marginBottom: '10px' }}>FarmOps</h3>
            <p>
              India&rsquo;s comprehensive farm operations platform. Built for farmers, workers and supervisors by
              people who understand the land.
            </p>
            <p style={{ marginTop: '15px' }}>
              <strong>Platform:</strong> Farmer Dashboard
              <br />
              <strong>Features:</strong> Crop Planning, Task Management, Resource Tracking, Worker Management, Tasks
              Allotment and Management, Reports &amp; Analytics
            </p>
          </div>
          <div className="footer-right">
            <p>
              <strong>Support</strong>
              <br />
              <a href="#help">Help Center</a>
              <br />
              <a href="#contact">Contact Us</a>
              <br />
              <a href="#privacy">Privacy Policy</a>
              <br />
              <a href="#terms">Terms of Service</a>
            </p>
          </div>
          <div className="clear"></div>
          <hr />
          <p style={{ textAlign: 'center', fontSize: '12px' }}>
            © 2026 FarmOps. All rights reserved. Growing smarter together.
          </p>
        </div>
      </div>
    </div>
  );
}
