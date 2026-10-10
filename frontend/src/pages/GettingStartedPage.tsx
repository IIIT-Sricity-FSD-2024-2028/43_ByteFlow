import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import './GettingStartedPage.css';

interface Stat {
  label: string;
  value: string | number;
  icon: React.ReactNode;
}

interface Feature {
  icon: string;
  title: string;
  description: string;
}

interface Role {
  icon: string;
  title: string;
  description: string;
  features: string[];
}

interface Crop {
  name: string;
  area: string;
  status: string;
  location: string;
}

interface Expense {
  category: string;
  amount: string;
}

interface AttendanceItem {
  name: string;
  status: 'present' | 'absent';
  hours?: string;
}

const stats: Stat[] = [
  { label: 'Workers', value: 5, icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> },
  { label: 'Fields', value: 4, icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg> },
  { label: 'Crops', value: 4, icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="M9 12l2 2 4-4"/></svg> },
  { label: 'Total Area (ac)', value: 50, icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg> },
];

const features: Feature[] = [
  { icon: '📋', title: 'Task Management', description: 'Assign, track, and complete daily tasks with a Kanban board. Monitor progress from spraying to harvesting.' },
  { icon: '👥', title: 'Attendance Tracking', description: 'Mark daily attendance, track hours worked, manage leave requests, and view weekly summaries.' },
  { icon: '🌱', title: 'Crop Planning', description: 'Plan planting cycles, monitor crop health, and get alerts when it\'s time to harvest or replant.' },
  { icon: '📦', title: 'Resource Management', description: 'Track fertilizers, seeds, equipment, and water. Get low-stock alerts before you run out.' },
  { icon: '💰', title: 'Finance Dashboard', description: 'Monitor revenue, expenses, and net income with charts. Access loan suggestions at competitive rates.' },
  { icon: '⏰', title: 'Smart Reminders', description: 'Never miss irrigation, fertilization, salary payments, or maintenance with priority-based reminders.' },
];

const roles: Role[] = [
  {
    icon: '👨‍🌾',
    title: 'Farmer',
    description: 'Plan crops, manage farm activities, assign tasks, and monitor productivity across the entire farm.',
    features: ['Plan crops and manage resources', 'Assign tasks to workers', 'Track farm activities and timelines', 'Manage expenses and income', 'Monitor yield and performance'],
  },
  {
    icon: '👔',
    title: 'Supervisor',
    description: 'Support farm operations by monitoring activities, guiding farmers, and ensuring smooth field coordination.',
    features: ['Provide advisory support', 'Monitor farm operations', 'Review reports and analytics', 'Track inspections and visits', 'Maintain farmer records'],
  },
  {
    icon: '👨‍🌾',
    title: 'Worker',
    description: 'Perform assigned farm tasks, update progress, track attendance, and communicate issues to the farmer.',
    features: ['View assigned daily tasks', 'Update task progress', 'Report crop or equipment issues', 'Track wages and payments', 'Mark attendance and work hours'],
  },
];

const crops: Crop[] = [
  { name: '🌾 Wheat', area: '15 acres', status: 'Growing', location: 'Black soil - Rampur Gujarat' },
  { name: '🌽 Corn', area: '10 acres', status: 'Growing', location: 'Loamy soil' },
  { name: '🍅 Tomatoes', area: '5 acres', status: 'Ready to harvest!', location: 'Red soil' },
];

const expenses: Expense[] = [
  { category: 'Labour Wages', amount: '₹45,000' },
  { category: 'Fertilizers', amount: '₹22,000' },
  { category: 'Equipment', amount: '₹18,000' },
  { category: 'Seeds', amount: '₹15,000' },
  { category: 'Water / Irrigation', amount: '₹8,000' },
  { category: 'Others', amount: '₹12,000' },
];

const attendance: AttendanceItem[] = [
  { name: 'Ramu Pandu', status: 'present', hours: '8h' },
  { name: 'Priya Singh', status: 'present', hours: '7.5h' },
  { name: 'Amit Gupta', status: 'absent' },
  { name: 'Sunita Devi', status: 'present', hours: '8h' },
  { name: 'Vikram Reddy', status: 'present', hours: '8h' },
];

const alerts = ['🌾 Leaf Rust - Wheat', '🍚 Bacterial Blight - Rice', '🌽 Corn Smut - Corn'];

export default function GettingStartedPage() {
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState('');

  useEffect(() => {
    const date = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    setCurrentDate(date);
  }, []);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleGetStarted = () => {
    navigate('/auth/register');
  };

  const handleLogin = () => {
    navigate('/auth/admin-role-select');
  };

  return (
    <div className="getting-started-page">
      <header className="header">
        <div className="container header-container">
          <div className="logo">Farm<span>Ops</span></div>
          <div className="nav-buttons">
            <Button variant="primary" size="md" onClick={handleGetStarted}>
              Get Started
            </Button>
            <Button variant="outline" size="md" onClick={handleLogin}>
              Log In
            </Button>
          </div>
          <nav className="nav-links" aria-label="Main navigation">
            <a href="#features" onClick={(e) => { e.preventDefault(); scrollToSection('features'); }}>Features</a>
            <a href="#roles" onClick={(e) => { e.preventDefault(); scrollToSection('roles'); }}>Farm Management</a>
            <a href="#finance" onClick={(e) => { e.preventDefault(); scrollToSection('finance'); }}>Finance</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="container hero-container">
            <div className="hero-left">
              <span className="badge">India's #1 Farm Management Platform</span>
              <h1 id="hero-title">Grow Smarter, <span className="highlight">Harvest Better</span></h1>
              <p className="hero-description">
                A complete operations platform for farmers, supervisors, and agri businesses —
                manage crops, workers, finances, and resources all in one place.
              </p>
              <div className="hero-buttons">
                <Button variant="primary" size="lg" onClick={handleGetStarted}>
                  Get Started
                </Button>
                <Button variant="outline" size="lg" onClick={() => scrollToSection('features')}>
                  See How It Works →
                </Button>
              </div>
            </div>
            <div className="hero-right">
              <div className="stats-row" role="list" aria-label="Farm statistics">
                {stats.map((stat, index) => (
                  <div key={index} className="stat-box" role="listitem">
                    <div className="stat-icon">{stat.icon}</div>
                    <h3 className="stat-value">{stat.value}</h3>
                    <p className="stat-label">{stat.label}</p>
                  </div>
                ))}
              </div>
              <div className="crop-list" aria-label="Current crops">
                {crops.map((crop, index) => (
                  <div key={index} className="crop-item">
                    <div className="crop-name">{crop.name}</div>
                    <div className="crop-details">
                      <span>{crop.area} - {crop.status}</span>
                      <span>{crop.location}</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="current-date" aria-live="polite">{currentDate}</p>
            </div>
          </div>
        </section>

        <section className="features" id="features" aria-labelledby="features-title">
          <div className="container">
            <h2 id="features-title" className="section-title">Everything Your Farm Needs to Thrive</h2>
            <p className="section-subtitle">From daily task assignment to financial insights — manage your entire operation on one platform.</p>
            <div className="feature-grid">
              {features.map((feature, index) => (
                <article key={index} className="feature-box">
                  <div className="feature-icon" aria-hidden="true">{feature.icon}</div>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="roles" id="roles" aria-labelledby="roles-title">
          <div className="container">
            <h2 id="roles-title" className="section-title">Built for Every Person on the Farm</h2>
            <p className="section-subtitle">FarmOps adapts to every role — whether you're in the fields, managing a farm, or overseeing multiple properties.</p>
            <div className="role-grid">
              {roles.map((role, index) => (
                <article key={index} className="role-card">
                  <div className="role-icon" aria-hidden="true">{role.icon}</div>
                  <h3>{role.title}</h3>
                  <p>{role.description}</p>
                  <ul className="role-list">
                    {role.features.map((feature, i) => (
                      <li key={i}>{feature}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="crop-resource" id="crop-resource" aria-labelledby="crop-resource-title">
          <div className="container">
            <h2 id="crop-resource-title" className="section-title">Your Fields, Always Healthy</h2>
            <p className="section-subtitle">Monitor every crop, plan planting schedules, and track all resources</p>
            <div className="crop-resource-grid">
              <div className="crop-left">
                <h3>Farm Resource Inventory</h3>
                <table className="resource-table" role="table">
                  <thead>
                    <tr>
                      <th scope="col">Crop</th>
                      <th scope="col">Area & Status</th>
                      <th scope="col">Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    {crops.map((crop, index) => (
                      <tr key={index}>
                        <td><strong>{crop.name}</strong></td>
                        <td>{crop.area} - {crop.status}</td>
                        <td>{crop.location}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="crop-right">
                <div className="alert-box" role="region" aria-label="Disease alerts">
                  <h4>⚠️ Disease Alerts</h4>
                  <ul className="alert-list">
                    {alerts.map((alert, index) => (
                      <li key={index} className="alert-item">{alert}</li>
                    ))}
                  </ul>
                </div>
                <div className="planting-info" role="region" aria-label="Upcoming planting">
                  <strong>📅 Upcoming Planting:</strong> Next cycle: Potatoes & Onions (April 15)
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="finance-attendance" id="finance" aria-labelledby="finance-title">
          <div className="container">
            <div className="finance-attendance-grid">
              <div className="finance-left">
                <h3>💰 Total Revenue</h3>
                <div className="revenue-box">
                  <h2>₹2,44,000</h2>
                  <p>This month across all farms</p>
                  <p className="net-income"><strong>Net Income: <span>₹71,000</span></strong> (Input costs and wages)</p>
                </div>
                <h3>Expense Breakdown</h3>
                <table className="expense-table" role="table">
                  <thead>
                    <tr>
                      <th scope="col">Category</th>
                      <th scope="col">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((expense, index) => (
                      <tr key={index}>
                        <td>{expense.category}</td>
                        <td>{expense.amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Button variant="secondary" size="sm" className="update-expenses-btn">
                  Update Expenses
                </Button>
              </div>

              <div className="attendance-right">
                <h3>Worker Attendance — <span id="attendance-date">{currentDate}</span></h3>
                <ul className="attendance-list" role="list">
                  {attendance.map((item, index) => (
                    <li key={index} className="attendance-item">
                      <span className="worker-name">{item.name}</span>
                      <span className={`status-badge status-${item.status}`}>
                        {item.status === 'present' ? `Present ${item.hours ? `· ${item.hours}` : ''}` : 'Absent'}
                      </span>
                    </li>
                  ))}
                </ul>
                <Button variant="secondary" size="sm" className="mark-attendance-btn">
                  Mark Today's Attendance
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="cta" aria-labelledby="cta-title">
          <div className="container">
            <h2 id="cta-title">Ready to Transform Your Farm Operations?</h2>
            <p>Join thousands of farmers across India using FarmOps to manage their land, workers, and finances.</p>
            <div className="cta-buttons">
              <Button variant="primary" size="lg" onClick={handleGetStarted} className="cta-primary">
                Get Started
              </Button>
              <Button variant="outline" size="lg" onClick={handleLogin} className="cta-secondary">
                Login
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer" role="contentinfo">
        <div className="container footer-container">
          <div className="footer-left">
            <h3>Farm<span>Ops</span></h3>
            <p>India's comprehensive farm operations platform. Built for farmers, workers and supervisors by people who understand the land.</p>
            <p className="footer-features">
              <strong>Platform:</strong> Farmer Dashboard<br/>
              <strong>Features:</strong> Crop Planning, Task Management, Resource Tracking, Worker Management, Tasks Allotment and Management, Reports & Analytics
            </p>
          </div>
          <div className="footer-right">
            <h4>Support</h4>
            <nav aria-label="Support links">
              <a href="#">Help Center</a>
              <a href="#">Contact Us</a>
              <a href="#">Privacy Policy</a>
              <a href="#">Terms of Service</a>
            </nav>
          </div>
          <hr />
          <p className="copyright">© 2026 FarmOps. All rights reserved. Growing smarter together.</p>
        </div>
      </footer>
    </div>
  );
}