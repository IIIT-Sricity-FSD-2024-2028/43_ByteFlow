import { useState } from 'react';
import { adminLogin } from '../../services/endpoints';
import { dialog } from '../../components/feedback/Dialog';
import styles from './TechnicalAdminLogin.module.css';
import BackToLogin from '../../components/BackToLogin/BackToLogin';

// Faithful port of frontend_V0/technical-admin-login
// (type=text, no required; button/restore-text mismatch preserved as-is).
export default function TechnicalAdminLogin({ onNavigate }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [buttonText, setButtonText] = useState('Login');

  async function handleSubmit(e) {
    e.preventDefault();
    const id = email.trim();
    const pw = password.trim();

    if (!id || !pw) {
      dialog.warning('Email and password are required', { title: 'Required Fields' });
      return;
    }

    setBusy(true);
    setButtonText('Signing in...');
    try {
      await adminLogin(id, pw, 'TechnicalAdmin');
      window.location.assign('/technical/dashboard');
    } catch (error) {
      dialog.error(error.message || 'Login failed. Please check your credentials.', { title: 'Login Failed' });
      setBusy(false);
      setButtonText('Sign In');
    }
  }

  return (
    <div className={styles.page}>
      <BackToLogin to="/admin-role-select" />
      <div className={styles['login-container']}>
        <div className={styles['login-card']}>
          <div className={styles['card-header']}>
            <div className={styles.logo}>
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <rect width="56" height="56" rx="12" fill="#FEE2E2" />
                <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#DC2626" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h1 className={styles['card-title']}>Farm Operations Platform</h1>
            <p className={styles['card-subtitle']}>Sign in as Technical Admin</p>
          </div>

          <div className={styles['card-content']}>
            <form className={styles['login-form']} id="loginForm" onSubmit={handleSubmit}>
              <div className={styles['form-group']}>
                <label htmlFor="email" className={styles['form-label']}>Email or Phone</label>
                <input type="text" id="email" className={styles['form-input']} placeholder="Enter your email or phone" value={email} onChange={(ev) => setEmail(ev.target.value)} />
              </div>

              <div className={styles['form-group']}>
                <label htmlFor="password" className={styles['form-label']}>Password</label>
                <input type="password" id="password" className={styles['form-input']} placeholder="Enter your password" value={password} onChange={(ev) => setPassword(ev.target.value)} />
              </div>

              <button type="submit" className={styles['login-button']} disabled={busy}>{buttonText}</button>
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
