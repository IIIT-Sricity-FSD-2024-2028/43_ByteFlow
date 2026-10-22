import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { forgotPassword, resetPassword } from '../../services/endpoints';
import styles from './ForgotPassword.module.css';

// `role` is sent to the backend so a Worker page only resets Worker accounts.
const ROLE_META = {
  farmer: { label: 'Farmer', role: 'Farmer', login: '/login/farmer' },
  worker: { label: 'Worker', role: 'Worker', login: '/login/worker' },
  supervisor: { label: 'Supervisor', role: 'Supervisor', login: '/login/supervisor' },
  admin: { label: 'Administrator', login: '/login/admin' },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9]{10,15}$/;

function unwrap(payload) {
  if (payload && typeof payload === 'object' && 'data' in payload && payload.data) {
    return payload.data;
  }
  return payload || {};
}

export default function ForgotPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const roleKey = String(params.get('role') || '').toLowerCase();
  const meta = ROLE_META[roleKey] || { label: '', login: '/login/all' };

  const [step, setStep] = useState('request');
  const [identifier, setIdentifier] = useState(params.get('identifier') || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);

  function validateIdentifier(value) {
    const trimmed = String(value || '').trim();
    if (!trimmed) return 'Enter the email or phone number registered to your account.';
    if (EMAIL_RE.test(trimmed)) return '';
    if (PHONE_RE.test(trimmed.replace(/[\s-]/g, ''))) return '';
    return 'Enter a valid email address or a 10–15 digit phone number.';
  }

  async function handleRequestCode(e) {
    e.preventDefault();
    const error = validateIdentifier(identifier);
    if (error) {
      setErrors({ identifier: error });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const data = unwrap(await forgotPassword(String(identifier).trim(), meta.role));
      if (data.delivery === 'not-found') {
        setNotice(null);
        setErrors({ identifier: data.message || 'No account is registered with this email or phone.' });
      } else if (data.delivery === 'dev-mode' && data.devCode) {
        setNotice({
          kind: 'warn',
          title: 'Development mode — email delivery is not configured',
          body: 'No email was sent. Use this one-time code to continue, or configure SMTP_HOST / SMTP_USER / SMTP_PASS on the backend to deliver real emails.',
          code: data.devCode,
        });
        setStep('reset');
      } else if (data.delivery === 'email') {
        setNotice({
          kind: 'info',
          title: 'Check your inbox',
          body: 'If an account exists for this email or phone, a 6-digit reset code is on its way. It expires in 15 minutes.',
        });
        setStep('reset');
      } else if (data.delivery === 'throttled') {
        setNotice({
          kind: 'info',
          title: 'A code was requested moments ago',
          body: 'Please wait a minute before requesting another code, then use the most recent message you received.',
        });
        setStep('reset');
      } else {
        setNotice({
          kind: 'warn',
          title: 'Email delivery is not configured',
          body: 'This server cannot send reset codes yet. Ask an administrator to configure SMTP, or to reset your password directly.',
        });
      }
    } catch (err) {
      setErrors({ form: err?.message || 'Could not request a reset code. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    const next = {};
    if (!/^[0-9]{6}$/.test(code.trim())) next.code = 'Enter the 6-digit code from your reset message.';
    if (password.length < 8) next.password = 'Use at least 8 characters.';
    else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) next.password = 'Include at least one letter and one number.';
    else if (password.length > 72) next.password = 'Use at most 72 characters.';
    if (confirm !== password) next.confirm = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const data = unwrap(
        await resetPassword({
          identifier: String(identifier).trim(),
          resetToken: code.trim(),
          newPassword: password,
          role: meta.role,
        }),
      );
      setNotice({
        kind: 'ok',
        title: 'Password updated',
        body: data.message || 'Your password has been reset. You can now sign in with the new password.',
      });
      setPassword('');
      setConfirm('');
      setCode('');
      setStep('done');
    } catch (err) {
      setErrors({ form: err?.message || 'Could not reset the password. Check the code and try again.' });
    } finally {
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
                <rect width="56" height="56" rx="12" fill="#DCFCE7" />
                <rect x="16" y="24" width="24" height="18" rx="3" stroke="#008236" strokeWidth="2.67" />
                <path d="M21 24v-4a7 7 0 0 1 14 0v4" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" />
              </svg>
            </div>
            <h1 className={styles['card-title']}>{step === 'done' ? 'Password reset complete' : 'Reset your password'}</h1>
            <p className={styles['card-subtitle']}>
              {meta.label ? `${meta.label} account` : 'Farm Operations Platform'}
            </p>
          </div>

          <div className={styles['card-content']}>
            {errors.form && (
              <div className={styles['inline-error']} role="alert">
                {errors.form}
              </div>
            )}

            {notice && (
              <div
                className={`${styles.notice} ${styles[`notice-${notice.kind}`] || ''}`}
                role={notice.kind === 'warn' ? 'alert' : 'status'}
              >
                <strong>{notice.title}</strong>
                <span>{notice.body}</span>
                {notice.code && (
                  <code className={styles.code} aria-label="Development reset code">
                    {notice.code}
                  </code>
                )}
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
                    onChange={(e) => setIdentifier(e.target.value)}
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
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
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
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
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
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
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
                  onClick={() => {
                    setStep('request');
                    setNotice(null);
                    setErrors({});
                  }}
                >
                  Use a different email or phone
                </button>
              </form>
            )}

            {step === 'done' && (
              <div className={styles['done-box']}>
                <button type="button" className={styles['login-button']} onClick={() => navigate(meta.login)}>
                  Go to sign in
                </button>
              </div>
            )}

            <div className={styles['form-footer']}>
              <span className={styles['footer-text']}>Remembered your password?</span>
              <button type="button" className={styles['register-link']} onClick={() => navigate(meta.login)}>
                Back to sign in
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
