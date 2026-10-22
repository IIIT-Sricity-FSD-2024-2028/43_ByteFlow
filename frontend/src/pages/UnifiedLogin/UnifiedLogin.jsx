import { useState } from 'react';
import { login as apiLogin } from '../../services/apiClient';
import { validateLoginForm } from '../../utils/validators';
import { showToast } from '../../components/feedback/Toast';
import ToastHost from '../../components/feedback/Toast';
import styles from './UnifiedLogin.module.css';
import BackToLogin from '../../components/BackToLogin/BackToLogin';

const toast = (msg, type) => (window.showToast || showToast)(msg, type);

function readAutoCredentials() {
  try {
    const auto = JSON.parse(localStorage.getItem('farmerAutoCredentials') || 'null');
    if (auto && auto.email) return { email: auto.email, password: auto.password || '' };
  } catch (e) { /* ignore */ }
  return { email: '', password: '' };
}

export default function UnifiedLogin({ onNavigate }) {
  const [initial] = useState(readAutoCredentials);
  const [email, setEmail] = useState(initial.email);
  const [password, setPassword] = useState(initial.password);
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
      console.log('Login successful:', result);

      const user = result.user || result;
      const userRole = user.role;

      localStorage.setItem('userId', user.id);
      localStorage.setItem('userRole', userRole);
      localStorage.setItem('userEmail', user.email);
      localStorage.setItem('userName', user.name);
      if (user.status) {
        localStorage.setItem('userStatus', user.status);
      }
      localStorage.removeItem('farmerAutoCredentials');

      let targetPath = null;

      if (userRole === 'Worker') {
        localStorage.setItem('assignedFarmerId', user.assignedFarmerId || '');
        targetPath = '/worker/dashboard';
      } else if (userRole === 'Supervisor') {
        targetPath = user.status === 'VERIFIED' || user.status === 'active' ? '/supervisor/dashboard' : '/supervisor/verification';
      } else if (userRole === 'Admin') {
        targetPath = '/admin/dashboard';
      } else if (
        [
          'Superuser',
          'TechnicalAdmin',
          'SupervisorVerificationAdmin',
          'OperationsAdmin',
          'Admin1',
          'Admin2',
          'Admin3',
        ].includes(userRole)
      ) {
        targetPath = '/admin/dashboard';
      } else if (userRole === 'Farmer') {
        const isProfileCompleted = Boolean(user.farmerProfileCompleted);
        localStorage.setItem('farmerProfileCompleted', String(isProfileCompleted));
        targetPath = isProfileCompleted ? '/farmer/dashboard' : '/farmer/complete-profile';
      } else {
        targetPath = null;
      }

      toast('Login successful! Redirecting...', 'success');
      setTimeout(() => {
        // Full-page navigation so the auth context rehydrates with the new role.
        if (targetPath) window.location.assign(targetPath);
      }, 600);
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
                <rect width="56" height="56" rx="12" fill="#DCFCE7" />
                <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h1 className={styles['card-title']}>Farm Operations Platform</h1>
            <p className={styles['card-subtitle']}>Sign in to continue</p>
          </div>

          <div className={styles['card-content']}>
            <form className={styles['login-form']} id="loginForm" onSubmit={handleSubmit}>
              <div className={`${styles['form-group']}${focused === 'email' ? ' focused' : ''}`}>
                <label htmlFor="email" className={styles['form-label']}>Email or Phone</label>
                <input type="text" id="email" className={styles['form-input']} placeholder="Enter your email or phone" required value={email} onChange={(e) => setEmail(e.target.value)} onFocus={() => setFocused('email')} onBlur={() => setFocused(null)} />
              </div>

              <div className={`${styles['form-group']}${focused === 'password' ? ' focused' : ''}`}>
                <label htmlFor="password" className={styles['form-label']}>Password</label>
                <input type="password" id="password" className={styles['form-input']} placeholder="Enter your password" required value={password} onChange={(e) => setPassword(e.target.value)} onFocus={() => setFocused('password')} onBlur={() => setFocused(null)} />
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
      {/* ToastHost activates showToast() on this page — without it, invalid
          credentials failed SILENTLY (the error toast was dropped). */}
      <ToastHost />
    </div>
  );
}
