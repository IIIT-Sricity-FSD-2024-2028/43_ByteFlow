import { useEffect, useRef, useState } from 'react';
import { getCrops, getUsers, getFinanceSummary, saveFinance } from '../../services/endpoints';
import styles from './GettingStarted.module.css';

const cropEmojis = {
  Wheat: '🌾', Rice: '🍚', Corn: '🌽', Tomatoes: '🍅',
  Cotton: '🧵', Sugarcane: '🎋', Potatoes: '🥔', Onions: '🧅',
};

const DEFAULT_EXPENSES = {
  labour: 45000, fertilizer: 22000, equipment: 18000,
  seeds: 15000, water: 8000, others: 12000,
};

const DEFAULT_ATTENDANCE = [
  { name: 'Ramu Pandu', present: true, hours: '8h' },
  { name: 'Priya Singh', present: true, hours: '7.5h' },
  { name: 'Amit Gupta', present: false, hours: '' },
  { name: 'Sunita Devi', present: true, hours: '8h' },
  { name: 'Vikram Reddy', present: true, hours: '8h' },
];

const FEATURES = [
  { icon: '📋', title: 'Task Management', text: 'Assign, track, and complete daily tasks with a Kanban board. Monitor progress from spraying to harvesting.' },
  { icon: '👥', title: 'Attendance Tracking', text: 'Mark daily attendance, track hours worked, manage leave requests, and view weekly summaries.' },
  { icon: '🌱', title: 'Crop Planning', text: 'Plan planting cycles, monitor crop health, and get alerts when it\u2019s time to harvest or replant.' },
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

function stripRs(s) {
  return String(s == null ? '' : s).replace(/₹/g, '').replace(/,/g, '').trim();
}

function showAlert(message) {
  window.dialog.info(message, { title: 'Notice' });
}

export default function GettingStarted({ onNavigate }) {
  const [crops, setCrops] = useState(null);
  const [cropsError, setCropsError] = useState(false);
  const [workerCount, setWorkerCount] = useState(5);
  const [cropCount, setCropCount] = useState(4);
  const [areaCount, setAreaCount] = useState(50);
  const [revenue, setRevenue] = useState(244000);
  const [netIncome, setNetIncome] = useState(71000);
  const [expenses, setExpenses] = useState(DEFAULT_EXPENSES);
  const [workers, setWorkers] = useState(DEFAULT_ATTENDANCE);
  const [currentDate, setCurrentDate] = useState('March 4, 2026');
  const [containerWidth, setContainerWidth] = useState('1100px');
  const attendanceMarked = useRef(false);
  const stateRef = useRef({ revenue, expenses });
  stateRef.current = { revenue, expenses };

  function calcNet(rev, exp) {
    const total = exp.labour + exp.fertilizer + exp.equipment + exp.seeds + exp.water + exp.others;
    setNetIncome(rev - total);
  }

  async function loadCrops() {
    try {
      const data = await getCrops();
      if (!data || data.length === 0) {
        setCrops([]);
        return;
      }
      setCrops(data);
      data.forEach((c) => {
        if (c.status !== 'harvested' && (c.health || 85) >= 90) {
          console.log('Crop is ready for harvest!');
        }
      });
    } catch (e) {
      console.error('Failed to load crops:', e);
      setCropsError(true);
    }
  }

  async function loadFinanceData() {
    try {
      const summary = await getFinanceSummary();
      if (summary && summary.data) {
        const finance = summary.data;
        if (finance.expenses) {
          const next = {
            labour: finance.expenses.labour || 45000,
            fertilizer: finance.expenses.fertilizer || 22000,
            equipment: finance.expenses.equipment || 18000,
            seeds: finance.expenses.seeds || 15000,
            water: finance.expenses.water || 8000,
            others: finance.expenses.others || 12000,
          };
          setExpenses(next);
          const rev = finance.revenue || stateRef.current.revenue;
          if (finance.revenue) setRevenue(finance.revenue);
          if (finance.netIncome !== undefined) {
            setNetIncome(finance.netIncome);
          } else {
            const total = next.labour + next.fertilizer + next.equipment + next.seeds + next.water + next.others;
            setNetIncome(rev - total);
          }
        } else {
          if (finance.revenue) setRevenue(finance.revenue);
          if (finance.netIncome !== undefined) setNetIncome(finance.netIncome);
        }
      }
    } catch (e) {
      console.log('Using default finance data');
    }
  }

  async function loadWorkers() {
    try {
      const users = await getUsers();
      const list = (users || []).filter((u) => u.role === 'Worker');
      if (!list || list.length === 0) {
        setWorkers([]);
        return;
      }
      const now = new Date();
      const timeString = now.getHours() + 'h ' + (now.getMinutes() > 0 ? now.getMinutes() + 'm' : '');
      setWorkers(list.map((w) => ({
        name: w.name || (w.firstName + ' ' + w.lastName),
        present: true,
        hours: timeString,
      })));
    } catch (e) {
      console.error('Failed to load workers:', e);
    }
  }

  async function updateFarmStats() {
    try {
      const [users, cropData] = await Promise.all([getUsers(), getCrops()]);
      const farmWorkers = (users || []).filter((u) => u.role === 'Worker');
      const totalArea = (cropData || []).reduce((sum, c) => sum + (c.area || 0), 0);
      setWorkerCount(farmWorkers.length);
      setCropCount((cropData || []).length);
      setAreaCount(totalArea);
    } catch (e) {
      console.log('Using default farm stats');
    }
  }

  async function updateExpenses() {
    const cur = stateRef.current.expenses;
    const labour = await window.dialog.prompt('Enter Labour Wages:', stripRs(fmtRs(cur.labour)) || '45000', { title: 'Labour Wages' });
    const fertilizer = await window.dialog.prompt('Enter Fertilizer Cost:', stripRs(fmtRs(cur.fertilizer)) || '22000', { title: 'Fertilizer Cost' });
    const equipment = await window.dialog.prompt('Enter Equipment Cost:', stripRs(fmtRs(cur.equipment)) || '18000', { title: 'Equipment Cost' });
    const seeds = await window.dialog.prompt('Enter Seeds Cost:', stripRs(fmtRs(cur.seeds)) || '15000', { title: 'Seeds Cost' });
    const water = await window.dialog.prompt('Enter Water/Irrigation Cost:', stripRs(fmtRs(cur.water)) || '8000', { title: 'Water/Irrigation Cost' });
    const others = await window.dialog.prompt('Enter Other Expenses:', stripRs(fmtRs(cur.others)) || '12000', { title: 'Other Expenses' });

    const next = { ...cur };
    if (labour !== null && !isNaN(parseFloat(labour))) next.labour = parseFloat(labour);
    if (fertilizer !== null && !isNaN(parseFloat(fertilizer))) next.fertilizer = parseFloat(fertilizer);
    if (equipment !== null && !isNaN(parseFloat(equipment))) next.equipment = parseFloat(equipment);
    if (seeds !== null && !isNaN(parseFloat(seeds))) next.seeds = parseFloat(seeds);
    if (water !== null && !isNaN(parseFloat(water))) next.water = parseFloat(water);
    if (others !== null && !isNaN(parseFloat(others))) next.others = parseFloat(others);
    setExpenses(next);

    try {
      await saveFinance({
        expenses: {
          labour: parseFloat(labour) || 45000,
          fertilizer: parseFloat(fertilizer) || 22000,
          equipment: parseFloat(equipment) || 18000,
          seeds: parseFloat(seeds) || 15000,
          water: parseFloat(water) || 8000,
          others: parseFloat(others) || 12000,
        },
      });
    } catch (e) {
      console.log('Could not save to backend');
    }

    calcNet(stateRef.current.revenue, next);
    window.dialog.success('Expenses updated successfully!', { title: 'Success' });
  }

  async function updateRevenue() {
    const currentRevenue = stripRs(fmtRs(stateRef.current.revenue)) || '244000';
    const newRevenue = await window.dialog.prompt('Enter total revenue for this month:', currentRevenue, { title: 'Update Revenue' });
    if (newRevenue !== null && !isNaN(parseFloat(newRevenue))) {
      const rev = parseFloat(newRevenue);
      setRevenue(rev);
      try {
        await saveFinance({ revenue: rev });
      } catch (e) {
        console.log('Could not save to backend');
      }
      calcNet(rev, stateRef.current.expenses);
      window.dialog.success('Revenue updated successfully!', { title: 'Success' });
    }
  }

  async function toggleAttendance() {
    if (!attendanceMarked.current) {
      await loadWorkers();
      attendanceMarked.current = true;
      showAlert('Attendance marked for today!');
    } else {
      showAlert('Attendance already marked for today. Come back tomorrow!');
    }
  }

  useEffect(() => {
    const today = new Date();
    setCurrentDate(today.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
    updateFarmStats();
    loadFinanceData();
    loadCrops();
    loadWorkers();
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function scrollToFeatures() {
    document.getElementById('features').scrollIntoView({ behavior: 'smooth' });
  }

  function renderCrops() {
    if (cropsError) {
      return <div className={styles['crop-item']}><div className={styles['crop-name']}>Failed to load crops</div></div>;
    }
    if (crops === null) {
      return <div className={styles['crop-item']}><div className={styles['crop-name']}>Loading crops...</div></div>;
    }
    if (crops.length === 0) {
      return <div className={styles['crop-item']}><div className={styles['crop-name']}>No crops found</div><div className={styles['crop-details']}>Add a new crop to get started</div></div>;
    }
    return crops.map((crop, i) => {
      const emoji = cropEmojis[crop.name] || '🌱';
      const statusText = crop.status === 'harvested' ? '✓ Done' : ((crop.health || 85) + '%');
      return (
        <div className={styles['crop-item']} key={crop.id || i}>
          <div className={styles['crop-name']}>{emoji} {crop.name}</div>
          <div className={styles['crop-details']}>{crop.area || 0} acres - {crop.status || 'Growing'}</div>
          <div className={styles['crop-progress']}>{statusText}</div>
          <div className={styles.clear}></div>
        </div>
      );
    });
  }

  return (
    <div className={styles.wrapper}>
      <title>FarmOps - Indias #1 Farm Management Platform</title>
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
                <h3 id="worker-count">{workerCount}</h3>
                <p>Workers</p>
              </div>
              <div className={styles['stat-box']}>
                <h3 id="field-count">4</h3>
                <p>Fields</p>
              </div>
              <div className={styles['stat-box']}>
                <h3 id="crop-count">{cropCount}</h3>
                <p>Crops</p>
              </div>
              <div className={styles['stat-box']}>
                <h3 id="area-count">{areaCount}</h3>
                <p>Total Area (ac)</p>
              </div>
              <div className={styles.clear}></div>
            </div>
            <div id="crop-list">{renderCrops()}</div>
            <div style={{ marginTop: '10px', fontSize: '12px', color: '#888', textAlign: 'center' }} id="current-date">{currentDate}</div>
          </div>
          <div className={styles.clear}></div>
        </div>

        <div className={styles.features} id="features">
          <h2 className={styles['section-title']}>Everything Your Farm Needs to Thrive</h2>
          <p className={styles['section-subtitle']}>From daily task assignment to financial insights — manage your entire operation on one platform.</p>
          {FEATURES.map((f) => (
            <div key={f.title} className={styles['feature-box']} onClick={(e) => showAlert('Feature: ' + e.currentTarget.getElementsByTagName('h3')[0].innerHTML + '\nLearn more about this feature in the full dashboard!')}>
              <div className={styles['feature-icon']}>{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
          <div className={styles.clear}></div>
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
          <div className={styles['finance-left']}>
            <h3 style={{ marginBottom: '15px' }}>💰 Total Revenue</h3>
            <div className={styles['revenue-box']} onDoubleClick={updateRevenue}>
              <h2 id="revenue-amount">{fmtRs(revenue)}</h2>
              <p>This month across all farms</p>
              <p style={{ fontSize: '18px', color: '#2c6e2c' }}><strong>Net Income: <span id="net-income">{fmtRs(netIncome)}</span></strong> (Input costs and wages)</p>
            </div>
            <h3 style={{ margin: '20px 0 10px' }}>Expense Breakdown</h3>
            <table className={styles['expense-table']} id="expense-table">
              <tbody>
                <tr><td>Labour Wages</td><td id="expense-labour">{fmtRs(expenses.labour)}</td></tr>
                <tr><td>Fertilizers</td><td id="expense-fertilizer">{fmtRs(expenses.fertilizer)}</td></tr>
                <tr><td>Equipment</td><td id="expense-equipment">{fmtRs(expenses.equipment)}</td></tr>
                <tr><td>Seeds</td><td id="expense-seeds">{fmtRs(expenses.seeds)}</td></tr>
                <tr><td>Water / Irrigation</td><td id="expense-water">{fmtRs(expenses.water)}</td></tr>
                <tr><td>Others</td><td id="expense-others">{fmtRs(expenses.others)}</td></tr>
              </tbody>
            </table>
            <button className={styles['btn-small']} onClick={updateExpenses} style={{ marginTop: '15px', padding: '8px 16px', backgroundColor: '#2c6e2c', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>Update Expenses</button>
          </div>
          <div className={styles['attendance-right']}>
            <h3 style={{ marginBottom: '15px' }}>Worker Attendance — <span id="attendance-date">{currentDate}</span></h3>
            <ul className={styles['attendance-list']} id="attendance-list">
              {workers.length === 0 ? (
                <li>No workers found</li>
              ) : (
                workers.map((w, i) => (
                  <li key={w.name + i}>{w.name} {w.present ? <span className={styles['status-present']}>Present · {w.hours}</span> : <span className={styles['status-absent']}>Absent</span>}</li>
                ))
              )}
            </ul>
            <button className={styles['btn-small']} onClick={toggleAttendance} style={{ marginTop: '15px', padding: '8px 16px', backgroundColor: '#2c6e2c', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>Mark Today's Attendance</button>
          </div>
          <div className={styles.clear}></div>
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
            <p>Indias comprehensive farm operations platform. Built for farmers, workers and supervisors by people who understand the land.</p>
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
