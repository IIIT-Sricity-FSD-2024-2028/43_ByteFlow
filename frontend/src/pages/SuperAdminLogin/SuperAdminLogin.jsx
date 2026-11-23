import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { dialog } from '../../components/feedback/Dialog';
import { selectAdminLogin } from '../../features/auth/selectors';
import { clearLoginForm, loginAdmin, setLoginEmail } from '../../features/auth/slices/adminLoginSlice';
import styles from './SuperAdminLogin.module.css';
import BackToLogin from '../../components/BackToLogin/BackToLogin';

export default function SuperAdminLogin({ onNavigate }) {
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

    const result = await dispatch(loginAdmin('Superuser', id, password));
    if (result.error) {
      dialog.error(result.payload || 'Login failed. Please check your credentials.', { title: 'Login Failed' });
      return;
    }
    // Route change without a reload: a reload would empty the store.
    onNavigate('admin-dashboard');
  }

  return (
    <div className={styles.page}>
      <BackToLogin to="/admin-role-select" />
      <div className={styles['login-container']}>
        <div className={styles['login-card']}>
          <div className={styles['card-header']}>
            <div className={styles.logo}>
              <svg viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="56" height="56" rx="12" fill="#D97706" />
                <path d="M28 8L32.09 19.26L44 20.27L35 28.58L37.18 40.5L28 34.5L18.82 40.5L21 28.58L12 20.27L23.91 19.26L28 8Z" fill="white" />
              </svg>
            </div>
            <h1 className={styles['card-title']}>Super Admin</h1>
            <p className={styles['card-subtitle']}>Sign in with full administrative access</p>
          </div>

          <div className={styles['card-content']}>
            <form id="loginForm" className={styles['login-form']} onSubmit={handleSubmit}>
              <div className={styles['form-group']}>
                <label className={styles['form-label']} htmlFor="email">Email</label>
                <input type="email" id="email" className={styles['form-input']} placeholder="superadmin@farmops.com" required value={email} onChange={(ev) => dispatch(setLoginEmail(ev.target.value))} />
              </div>

              <div className={styles['form-group']}>
                <label className={styles['form-label']} htmlFor="password">Password</label>
                <input type="password" id="password" className={styles['form-input']} placeholder="Enter your password" required ref={passwordRef} />
              </div>

              <button type="submit" className={styles['login-button']} disabled={busy}>{busy ? 'Signing in...' : 'Sign In'}</button>
            </form>

            <div className={styles['form-footer']}>
              <span className={styles['footer-text']}>Go back to</span>
              <a href="/login" onClick={(e) => { e.preventDefault(); if (onNavigate) onNavigate('role-select'); else window.location.assign('/login'); }} className={styles['register-link']}>Home</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
