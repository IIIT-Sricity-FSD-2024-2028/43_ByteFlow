import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { dialog } from '../../components/feedback/Dialog';
import { selectAdminLogin } from '../../features/verificationAdmin/selectors';
import {
  clearLoginForm,
  loginVerificationAdmin,
  setLoginEmail,
} from '../../features/verificationAdmin/slices/loginSlice';
import styles from './VerificationAdminLogin.module.css';
import BackToLogin from '../../components/BackToLogin/BackToLogin';

export default function VerificationAdminLogin({ onNavigate }) {
  const dispatch = useDispatch();
  const { email, loginStatus } = useSelector(selectAdminLogin);
  const passwordRef = useRef(null); // a password must not be readable from the store
  const busy = loginStatus === 'loading';

  useEffect(() => () => {
    dispatch(clearLoginForm());
  }, [dispatch]);

  async function handleSubmit(e) {
    e.preventDefault();
    const id = email.trim();
    const password = passwordRef.current.value.trim();

    if (!id || !password) {
      dialog.warning('Email and password are required', { title: 'Required Fields' });
      return;
    }

    const result = await dispatch(loginVerificationAdmin(id, password));
    if (result.error) {
      dialog.error(result.payload || 'Login failed. Please check your credentials.', { title: 'Login Failed' });
      return;
    }
    // Route change without a reload: a reload would empty the store.
    onNavigate('verification-dashboard');
  }

  return (
    <div className={styles.page}>
      <BackToLogin to="/admin-role-select" />
      <div className={styles['login-container']}>
        <div className={styles['login-card']}>
          <div className={styles['card-header']}>
            <div className={styles.logo}>
              <svg viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="56" height="56" rx="12" fill="#059669" />
                <path d="M28 14C20.268 14 14 20.268 14 28C14 35.732 20.268 42 28 42C35.732 42 42 35.732 42 28C42 20.268 35.732 14 28 14ZM28 38C22.477 38 18 33.523 18 28C18 22.477 22.477 18 28 18C33.523 18 38 22.477 38 28C38 33.523 33.523 38 28 38Z" fill="white" />
                <path d="M28 22C24.686 22 22 24.686 22 28C22 31.314 24.686 34 28 34C31.314 34 34 31.314 34 28C34 24.686 31.314 22 28 22Z" fill="white" />
              </svg>
            </div>
            <h1 className={styles['card-title']}>Verification Admin</h1>
            <p className={styles['card-subtitle']}>Sign in to manage supervisor verifications</p>
          </div>

          <div className={styles['card-content']}>
            <form id="loginForm" className={styles['login-form']} onSubmit={handleSubmit}>
              <div className={styles['form-group']}>
                <label className={styles['form-label']} htmlFor="email">Email</label>
                <input type="email" id="email" className={styles['form-input']} placeholder="admin@farmops.com" required value={email} onChange={(ev) => dispatch(setLoginEmail(ev.target.value))} />
              </div>

              <div className={styles['form-group']}>
                <label className={styles['form-label']} htmlFor="password">Password</label>
                <input type="password" id="password" className={styles['form-input']} placeholder="Enter your password" required ref={passwordRef} />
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
