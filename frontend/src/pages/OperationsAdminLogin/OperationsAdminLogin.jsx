import { useState } from 'react';
import { adminLogin } from '../../services/endpoints';
import { dialog } from '../../components/feedback/Dialog';
import styles from './OperationsAdminLogin.module.css';
import BackToLogin from '../../components/BackToLogin/BackToLogin';

// Faithful port of frontend_V0/operations-admin-login (console.log lines preserved).
export default function OperationsAdminLogin({ onNavigate }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    console.log('Form submitted');

    const id = email.trim();
    const pw = password.trim();

    if (!id || !pw) {
      dialog.warning('Email and password are required', { title: 'Required Fields' });
      return;
    }

    setBusy(true);
    try {
      console.log('Sending login request...');
      const result = await adminLogin(id, pw, 'OperationsAdmin');
      console.log('Response status:', 200);
      console.log('Full Response:', JSON.stringify(result));
      console.log('User data:', result.user);
      console.log('Stored in localStorage, redirecting...');
      window.location.assign('/operations/dashboard');
    } catch (error) {
      console.error('Login error:', error);
      dialog.error(error.message || 'Login failed. Please check your credentials.', { title: 'Login Failed' });
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <BackToLogin to="/admin-role-select" />
      <div className={styles['login-container']}>
        <div className={styles['login-card']}>
          <div className={styles['card-header']}>
            <div className={styles.logo}>
              <svg viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="56" height="56" rx="12" fill="#4F46E5" />
                <rect x="14" y="14" width="12" height="12" rx="2" fill="white" />
                <rect x="30" y="14" width="12" height="12" rx="2" fill="white" />
                <rect x="14" y="30" width="12" height="12" rx="2" fill="white" />
                <rect x="30" y="30" width="12" height="12" rx="2" fill="white" />
              </svg>
            </div>
            <h1 className={styles['card-title']}>Operations Admin</h1>
            <p className={styles['card-subtitle']}>Sign in to manage operations</p>
          </div>

          <div className={styles['card-content']}>
            <form id="loginForm" className={styles['login-form']} onSubmit={handleSubmit}>
              <div className={styles['form-group']}>
                <label className={styles['form-label']} htmlFor="email">Email</label>
                <input type="email" id="email" className={styles['form-input']} placeholder="admin@farmops.com" required value={email} onChange={(ev) => setEmail(ev.target.value)} />
              </div>

              <div className={styles['form-group']}>
                <label className={styles['form-label']} htmlFor="password">Password</label>
                <input type="password" id="password" className={styles['form-input']} placeholder="Enter your password" required value={password} onChange={(ev) => setPassword(ev.target.value)} />
              </div>

              <button type="submit" className={styles['login-button']} disabled={busy}>{busy ? 'Signing in...' : 'Sign In'}</button>
            </form>

            <div className={styles['form-footer']}>
              <span className={styles['footer-text']}>Go back to</span>
              <a href="/select-role" onClick={(e) => { e.preventDefault(); if (onNavigate) onNavigate('role-select'); else window.location.assign('/select-role'); }} className={styles['register-link']}>Home</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
