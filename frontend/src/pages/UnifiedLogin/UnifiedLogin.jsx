import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { hasValidToken, isMemoryOnlyRole } from '../../services/storage';
import { useAuth } from '../../features/auth/useAuth';
import { canUseSharedLogin, destinationFor } from '../../features/auth/destinations';
import { selectLogin } from '../../features/auth/selectors';
import { clearLogin, login, setErrors, setFieldError, setIdentifier } from '../../features/auth/slices/loginSlice';
import { roleHome } from '../../routes/roles';
import { loginRules } from '../../features/auth/validation';
import styles from './UnifiedLogin.module.css';

// The one login form for Farmer, Worker and Supervisor. The backend decides the role.
export default function UnifiedLogin() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { user } = useAuth();
  const { identifier, errors, status, error } = useSelector(selectLogin);
  const identifierRef = useRef(null);
  const passwordRef = useRef(null); // a password must not be readable from the store
  const busy = status === 'loading';

  useEffect(() => () => {
    dispatch(clearLogin());
  }, [dispatch]);

  // Runs after a successful login, and for someone who is already signed in.
  if (user && canUseSharedLogin(user.role) && hasValidToken()) {
    return <Navigate to={destinationFor(user, state?.from)} replace />;
  }

  function check(field, value) {
    dispatch(setFieldError({ field, message: loginRules[field](value) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const password = passwordRef.current.value;
    const found = { identifier: loginRules.identifier(identifier), password: loginRules.password(password) };
    dispatch(setErrors(found));
    if (found.identifier) identifierRef.current.focus();
    else if (found.password) passwordRef.current.focus();
    else {
      const result = await dispatch(login(identifier, password.trim()));
      // Customer Care is not converted yet: its stored session is read on page load.
      if (!result.error && !isMemoryOnlyRole(result.payload.role)) {
        window.location.assign(roleHome(result.payload.role));
      }
    }
  }

  return (
    <div className={styles.page}>
      <Link to="/getting-started" className={styles['back-home']}>← Back to Home</Link>
      <Link to="/admin-role-select" className={styles['admin-link']} title="Admin login" aria-label="Admin login">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      </Link>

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
            <p className={styles['card-subtitle']}>Login for Farmers, Workers and Supervisors</p>
          </div>

          <div className={styles['card-content']}>
            {error && <p className={styles['form-error']} role="alert">{error}</p>}

            <form className={styles['login-form']} id="loginForm" onSubmit={handleSubmit} noValidate>
              <div className={styles['form-group']}>
                <label htmlFor="identifier" className={styles['form-label']}>Email or phone</label>
                <input
                  id="identifier"
                  ref={identifierRef}
                  type="text"
                  autoComplete="username"
                  className={styles['form-input']}
                  placeholder="Enter your email or phone"
                  value={identifier}
                  onChange={(e) => {
                    dispatch(setIdentifier(e.target.value));
                    if (errors.identifier) check('identifier', e.target.value);
                  }}
                  aria-invalid={Boolean(errors.identifier)}
                  aria-describedby="identifier-error"
                />
                {errors.identifier && <span id="identifier-error" className={styles['field-error']}>{errors.identifier}</span>}
              </div>

              <div className={styles['form-group']}>
                <label htmlFor="password" className={styles['form-label']}>Password</label>
                <input
                  id="password"
                  ref={passwordRef}
                  type="password"
                  autoComplete="current-password"
                  className={styles['form-input']}
                  placeholder="Enter your password"
                  onChange={(e) => {
                    if (errors.password) check('password', e.target.value);
                  }}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby="password-error"
                />
                {errors.password && <span id="password-error" className={styles['field-error']}>{errors.password}</span>}
              </div>

              <button
                type="button"
                className={styles['forgot-link']}
                onClick={() => navigate('/forgot-password', { state: { identifier } })}
              >
                Forgot password?
              </button>

              <button type="submit" className={styles['login-button']} disabled={busy}>
                {busy ? 'Signing in...' : 'Login'}
              </button>
            </form>

            <div className={styles['form-footer']}>
              <span className={styles['footer-text']}>Don&apos;t have an account?</span>
              <button type="button" className={styles['register-link']} onClick={() => navigate('/register')}>Register</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
