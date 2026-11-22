import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { selectPasswordReset } from '../../features/auth/selectors';
import {
  clearPasswordReset,
  requestResetCode,
  setResetErrors,
  setResetFieldError,
  setResetIdentifier,
  startAgain,
  submitNewPassword,
} from '../../features/auth/slices/passwordResetSlice';
import { resetRules } from '../../features/auth/validation';
import styles from './ForgotPassword.module.css';

const NOTICE = {
  email: {
    kind: 'info',
    title: 'Check your inbox',
    body: 'If an account exists for this email or phone, a 6-digit code was sent to its email address.',
  },
  console: {
    kind: 'warn',
    title: 'Development mode: email is not configured',
    body: 'If an account exists, its 6-digit code is printed in the backend terminal.',
  },
  unconfigured: {
    kind: 'warn',
    title: 'Email delivery is not configured',
    body: 'This server cannot send reset codes yet. Ask an administrator to configure SMTP.',
  },
};

export default function ForgotPassword() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { step, identifier, delivery, errors, status, error } = useSelector(selectPasswordReset);
  // The code and passwords are secrets, so they are refs and never enter the store.
  const codeRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);
  const busy = status === 'loading';
  const notice = step === 'done'
    ? { kind: 'ok', title: 'Password updated', body: 'You can now sign in with the new password.' }
    : NOTICE[delivery];
  const backToLogin = () => navigate('/login');

  useEffect(() => {
    if (state?.identifier) dispatch(setResetIdentifier(state.identifier));
    return () => {
      dispatch(clearPasswordReset());
    };
  }, [dispatch, state]);

  function recheck(field, value) {
    if (!errors[field]) return;
    dispatch(setResetFieldError({ field, message: resetRules[field](value, passwordRef.current?.value) }));
  }

  function handleRequestCode(e) {
    e.preventDefault();
    const message = resetRules.identifier(identifier);
    dispatch(setResetErrors({ identifier: message }));
    if (!message) dispatch(requestResetCode(identifier));
  }

  function handleReset(e) {
    e.preventDefault();
    const code = codeRef.current.value;
    const password = passwordRef.current.value;
    const found = {
      code: resetRules.code(code),
      password: resetRules.password(password),
      confirm: resetRules.confirm(confirmRef.current.value, password),
    };
    dispatch(setResetErrors(found));
    if (found.code) codeRef.current.focus();
    else if (found.password) passwordRef.current.focus();
    else if (found.confirm) confirmRef.current.focus();
    else dispatch(submitNewPassword(identifier, code, password));
  }

  return (
    <div className={styles.page}>
      <div className={styles['login-container']}>
        <div className={styles['login-card']}>
          <div className={styles['card-header']}>
            <div className={styles.logo}>
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <rect width="56" height="56" rx="12" fill="#DCFCE7" />
                <rect x="16" y="24" width="24" height="18" rx="3" stroke="#008236" strokeWidth="2.67" />
                <path d="M21 24v-4a7 7 0 0 1 14 0v4" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" />
              </svg>
            </div>
            <h1 className={styles['card-title']}>{step === 'done' ? 'Password reset complete' : 'Reset your password'}</h1>
            <p className={styles['card-subtitle']}>
              Farm Operations Platform
            </p>
          </div>

          <div className={styles['card-content']}>
            {error && (
              <div className={styles['inline-error']} role="alert">
                {error}
              </div>
            )}

            {notice && (
              <div
                className={`${styles.notice} ${styles[`notice-${notice.kind}`] || ''}`}
                role={notice.kind === 'warn' ? 'alert' : 'status'}
              >
                <strong>{notice.title}</strong>
                <span>{notice.body}</span>
              </div>
            )}

            {step === 'request' && (
              <form className={styles['login-form']} onSubmit={handleRequestCode} noValidate>
                <div className={styles['form-group']}>
                  <label htmlFor="reset-identifier" className={styles['form-label']}>
                    Email or phone number
                  </label>
                  <input
                    id="reset-identifier"
                    type="text"
                    autoComplete="username"
                    className={styles['form-input']}
                    placeholder="Enter your registered email or phone"
                    value={identifier}
                    onChange={(e) => {
                      dispatch(setResetIdentifier(e.target.value));
                      recheck('identifier', e.target.value);
                    }}
                    aria-invalid={Boolean(errors.identifier)}
                  />
                  {errors.identifier && <span className={styles['field-error']}>{errors.identifier}</span>}
                </div>

                <button type="submit" className={styles['login-button']} disabled={busy}>
                  {busy ? 'Requesting code...' : 'Send reset code'}
                </button>
              </form>
            )}

            {step === 'reset' && (
              <form className={styles['login-form']} onSubmit={handleReset} noValidate>
                <div className={styles['form-group']}>
                  <label htmlFor="reset-code" className={styles['form-label']}>
                    6-digit reset code
                  </label>
                  <input
                    id="reset-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    className={`${styles['form-input']} ${styles['code-input']}`}
                    placeholder="000000"
                    ref={codeRef}
                    onChange={(e) => {
                      e.target.value = e.target.value.replace(/[^0-9]/g, '');
                      recheck('code', e.target.value);
                    }}
                    aria-invalid={Boolean(errors.code)}
                  />
                  {errors.code && <span className={styles['field-error']}>{errors.code}</span>}
                </div>

                <div className={styles['form-group']}>
                  <label htmlFor="reset-password" className={styles['form-label']}>
                    New password
                  </label>
                  <input
                    id="reset-password"
                    type="password"
                    autoComplete="new-password"
                    className={styles['form-input']}
                    placeholder="At least 8 characters, letter + number"
                    ref={passwordRef}
                    onChange={(e) => recheck('password', e.target.value)}
                    aria-invalid={Boolean(errors.password)}
                  />
                  {errors.password && <span className={styles['field-error']}>{errors.password}</span>}
                </div>

                <div className={styles['form-group']}>
                  <label htmlFor="reset-confirm" className={styles['form-label']}>
                    Confirm new password
                  </label>
                  <input
                    id="reset-confirm"
                    type="password"
                    autoComplete="new-password"
                    className={styles['form-input']}
                    placeholder="Repeat the new password"
                    ref={confirmRef}
                    onChange={(e) => recheck('confirm', e.target.value)}
                    aria-invalid={Boolean(errors.confirm)}
                  />
                  {errors.confirm && <span className={styles['field-error']}>{errors.confirm}</span>}
                </div>

                <button type="submit" className={styles['login-button']} disabled={busy}>
                  {busy ? 'Resetting...' : 'Reset password'}
                </button>
                <button
                  type="button"
                  className={styles['secondary-link']}
                  onClick={() => dispatch(startAgain())}
                >
                  Request a new code or use another email
                </button>
              </form>
            )}

            {step === 'done' && (
              <div className={styles['done-box']}>
                <button type="button" className={styles['login-button']} onClick={backToLogin}>
                  Go to sign in
                </button>
              </div>
            )}

            <div className={styles['form-footer']}>
              <span className={styles['footer-text']}>Remembered your password?</span>
              <button type="button" className={styles['register-link']} onClick={backToLogin}>
                Back to sign in
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
