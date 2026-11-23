import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { dialog } from '../../components/feedback/Dialog';
import { selectAdminLogin } from '../../features/auth/selectors';
import { clearLoginForm, loginAdmin, setLoginEmail } from '../../features/auth/slices/adminLoginSlice';
import styles from './TechnicalAdminLogin.module.css';
import BackToLogin from '../../components/BackToLogin/BackToLogin';

export default function TechnicalAdminLogin({ onNavigate }) {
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

    const result = await dispatch(loginAdmin('TechnicalAdmin', id, password));
    if (result.error) {
      dialog.error(result.payload || 'Login failed. Please check your credentials.', { title: 'Login Failed' });
      return;
    }
    // Route change without a reload: a reload would empty the store.
    onNavigate('technical-dashboard');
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
                <input type="text" id="email" className={styles['form-input']} placeholder="Enter your email or phone" value={email} onChange={(ev) => dispatch(setLoginEmail(ev.target.value))} />
              </div>

              <div className={styles['form-group']}>
                <label htmlFor="password" className={styles['form-label']}>Password</label>
                <input type="password" id="password" className={styles['form-input']} placeholder="Enter your password" ref={passwordRef} />
              </div>

              <button type="submit" className={styles['login-button']} disabled={busy}>{busy ? 'Signing in...' : 'Login'}</button>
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
