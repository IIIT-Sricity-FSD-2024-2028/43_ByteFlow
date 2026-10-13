import { useState } from 'react';
import { loginAsRole as apiLogin } from '../../services/endpoints';
import { validateLoginForm } from '../../utils/validators';
import { showToast } from '../../components/feedback/Toast';
import styles from './AdminLogin.module.css';

const toast = (msg, type) => (window.showToast || showToast)(msg, type);

const validAdminRoles = ['Admin', 'Superuser', 'TechnicalAdmin', 'SupervisorVerificationAdmin', 'OperationsAdmin', 'MasterAdmin', 'Admin1', 'Admin2', 'Admin3'];

const roleDashboards = {
  Superuser: '../super-admin-dashboard/index.html',
  TechnicalAdmin: '../technical-admin-dashboard/index.html',
  SupervisorVerificationAdmin: '../verification-admin-dashboard/index.html',
  OperationsAdmin: '../operations-admin-dashboard/index.html',
  MasterAdmin: '../super-admin-dashboard/index.html',
  Admin: '../admin-dashboard/index.html',
  Admin1: '../admin-dashboard/index.html',
  Admin2: '../admin-dashboard/index.html',
  Admin3: '../admin-dashboard/index.html',
};

export default function AdminLogin({ onNavigate }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const id = email.trim();
    const pw = password.trim();

    const errors = validateLoginForm(id, pw);
    if (errors.length > 0) {
      toast(errors.join('<br>'), 'error');
      return;
    }

    setBusy(true);
    try {
      const result = await apiLogin('Admin', id, pw);

      const user = result.user || result;
      if (!validAdminRoles.includes(user.role)) {
        localStorage.clear();
        throw new Error(`Access denied. You are registered as a ${user.role}, not an Admin.`);
      }

      const dashboardUrl = roleDashboards[user.role] || '../admin-dashboard/index.html';
      toast('Login successful! Redirecting...', 'success');
      setTimeout(() => {
        // Admin/Admin1/Admin2/Admin3 land on the React admin dashboard; other admin
        // roles still redirect to their (legacy) HTML dashboards until ported.
        if (dashboardUrl === '../admin-dashboard/index.html' && onNavigate) {
          onNavigate('admin-dashboard');
          return;
        }
        window.location.href = dashboardUrl;
      }, 1000);
    } catch (error) {
      console.error('Login failed:', error);
      toast(error.message || 'Login failed. Please check your credentials.', 'error');
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles['login-container']}>
        <div className={styles['login-card']}>
          <div className={styles['card-header']}>
            <div className={styles.logo}>
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <rect width="56" height="56" rx="12" fill="#EDE9FE" />
                <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#7C3AED" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h1 className={styles['card-title']}>Farm Operations Platform</h1>
            <p className={styles['card-subtitle']}>Sign in as Admin</p>
          </div>

          <div className={styles['card-content']}>
            <form className={styles['login-form']} id="loginForm" onSubmit={handleSubmit}>
              <div className={`${styles['form-group']}${focused === 'email' ? ' focused' : ''}`}>
                <label htmlFor="email" className={styles['form-label']}>Email or Phone</label>
                <input type="text" id="email" className={styles['form-input']} placeholder="Enter your email or phone" value={email} onChange={(e) => setEmail(e.target.value)} onFocus={() => setFocused('email')} onBlur={() => setFocused(null)} />
              </div>

              <div className={`${styles['form-group']}${focused === 'password' ? ' focused' : ''}`}>
                <label htmlFor="password" className={styles['form-label']}>Password</label>
                <input type="password" id="password" className={styles['form-input']} placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} onFocus={() => setFocused('password')} onBlur={() => setFocused(null)} />
              </div>

              <button type="submit" className={styles['login-button']} disabled={busy}>{busy ? 'Signing in...' : 'Login'}</button>
            </form>

            <div className={styles['form-footer']}>
              <span className={styles['footer-text']}>Go back to</span>
              <a href="../global/index.html" className={styles['register-link']}>Home</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
