import { useState } from 'react';
// Real backend login: the offline mock assigned a fixed demo user id, so any
// registered supervisor got another user's id and every API call was rejected.
import { login as apiLogin } from '../../services/apiClient';
import { validateLoginForm } from '../../utils/validators';
import { showToast } from '../../components/feedback/Toast';
import { clearSession } from '../../services/storage';
import styles from './SupervisorLogin.module.css';
import BackToLogin from '../../components/BackToLogin/BackToLogin';

const toast = (msg, type) => (window.showToast || showToast)(msg, type);

export default function SupervisorLogin({ onNavigate }) {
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
      const result = await apiLogin(id, pw);

      const user = result.user || result;
      if (user.role !== 'Supervisor') {
        clearSession();
        localStorage.clear();
        throw new Error(`Access denied. You are registered as a ${user.role}, not a Supervisor.`);
      }

      if (user.status) {
        localStorage.setItem('userStatus', user.status);
      }

      toast('Login successful! Redirecting...', 'success');
      setTimeout(() => {
        // Full-page navigation so the auth context rehydrates with the new role.
        window.location.assign(
          user.status === 'VERIFIED' || user.status === 'active'
            ? '/supervisor/dashboard'
            : '/supervisor/verification',
        );
      }, 1000);
    } catch (error) {
      console.error('Login failed:', error);
      toast(error.message || 'Login failed. Please check your credentials.', 'error');
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <BackToLogin />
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
            <p className={styles['card-subtitle']}>Sign in as Supervisor</p>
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

              <div className={styles['forgot-row']}>
                <button type="button" className={styles['forgot-link']} onClick={() => window.location.assign('/forgot-password?role=supervisor')}>Forgot password?</button>
              </div>

              <button type="submit" className={styles['login-button']} disabled={busy}>{busy ? 'Signing in...' : 'Login'}</button>
            </form>

            <div className={styles['form-footer']}>
              <span className={styles['footer-text']}>Don&apos;t have an account?</span>
              <button type="button" className={styles['register-link']} onClick={() => onNavigate && onNavigate('register')}>Register</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
