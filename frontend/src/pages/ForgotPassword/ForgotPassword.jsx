import { useState } from 'react';
import { forgotPassword, resetPassword } from '../../services/endpoints';
import { showToast } from '../../components/feedback/Toast';
import styles from '../WorkerLogin/WorkerLogin.module.css';
import own from './ForgotPassword.module.css';
import BackToLogin from '../../components/BackToLogin/BackToLogin';

const toast = (msg, type) => (window.showToast || showToast)(msg, type);

// ?role=worker|farmer|supervisor -> backend role + the login page to return to.
const ROLES = {
  worker: { role: 'Worker', label: 'Worker', login: '/login/worker' },
  farmer: { role: 'Farmer', label: 'Farmer', login: '/login/farmer' },
  supervisor: { role: 'Supervisor', label: 'Supervisor', login: '/login/supervisor' },
};

function readRole() {
  const key = new URLSearchParams(window.location.search).get('role');
  return ROLES[String(key || '').toLowerCase()] || null;
}

export default function ForgotPassword() {
  const roleInfo = readRole();
  const loginPath = roleInfo ? roleInfo.login : '/select-role';

  const [step, setStep] = useState('request'); // request -> reset
  const [identifier, setIdentifier] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleRequest(e) {
    e.preventDefault();
    const id = identifier.trim();
    if (!id) {
      toast('Please enter your email or phone', 'error');
      return;
    }
    setBusy(true);
    try {
      const result = await forgotPassword(id, roleInfo?.role);
      if (!result?.resetToken) {
        // Same answer whether or not the account exists.
        toast(result?.message || 'If an account exists, a reset code has been sent.', 'info');
        return;
      }
      setIssuedCode(result.resetToken);
      setStep('reset');
      toast('Reset code generated. It is valid for 15 minutes.', 'success');
    } catch (error) {
      toast(error.message || 'Could not request a reset code.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    if (!code.trim()) {
      toast('Please enter the reset code', 'error');
      return;
    }
    if (newPassword.length < 6) {
      toast('Password must be at least 6 characters', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast('Passwords do not match', 'error');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(identifier, code, newPassword, roleInfo?.role);
      toast('Password reset successfully! Please sign in.', 'success');
      setTimeout(() => window.location.assign(loginPath), 800);
    } catch (error) {
      toast(error.message || 'Could not reset the password.', 'error');
      if (/request a new code/i.test(error.message || '')) {
        setStep('request');
        setIssuedCode('');
        setCode('');
      }
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <BackToLogin to={loginPath} />
      <div className={styles['login-container']}>
        <div className={styles['login-card']}>
          <div className={styles['card-header']}>
            <div className={styles.logo}>
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <rect width="56" height="56" rx="12" fill="#DCFCE7" />
                <path d="M20 26v-4a8 8 0 0 1 16 0v4M18 26h20v14H18z" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h1 className={styles['card-title']}>Forgot Password</h1>
            <p className={styles['card-subtitle']}>
              {step === 'request'
                ? `Reset your ${roleInfo ? roleInfo.label : 'account'} password`
                : 'Enter the code and choose a new password'}
            </p>
          </div>

          <div className={styles['card-content']}>
            {step === 'request' ? (
              <form className={styles['login-form']} onSubmit={handleRequest}>
                <div className={styles['form-group']}>
                  <label htmlFor="identifier" className={styles['form-label']}>Email or Phone</label>
                  <input type="text" id="identifier" className={styles['form-input']} placeholder="Enter your registered email or phone" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoFocus />
                </div>
                <button type="submit" className={styles['login-button']} disabled={busy}>{busy ? 'Sending...' : 'Send Reset Code'}</button>
              </form>
            ) : (
              <form className={styles['login-form']} onSubmit={handleReset}>
                {issuedCode && (
                  <div className={own['code-box']}>
                    <span className={own['code-label']}>Your reset code (valid 15 min)</span>
                    <span className={own['code-value']}>{issuedCode}</span>
                  </div>
                )}
                <div className={styles['form-group']}>
                  <label htmlFor="code" className={styles['form-label']}>Reset Code</label>
                  <input type="text" id="code" className={styles['form-input']} placeholder="Enter the 8-character code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoFocus />
                </div>
                <div className={styles['form-group']}>
                  <label htmlFor="newPassword" className={styles['form-label']}>New Password</label>
                  <input type="password" id="newPassword" className={styles['form-input']} placeholder="At least 6 characters" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </div>
                <div className={styles['form-group']}>
                  <label htmlFor="confirmPassword" className={styles['form-label']}>Confirm New Password</label>
                  <input type="password" id="confirmPassword" className={styles['form-input']} placeholder="Re-enter the new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                </div>
                <button type="submit" className={styles['login-button']} disabled={busy}>{busy ? 'Resetting...' : 'Reset Password'}</button>
                <button type="button" className={own['secondary-link']} onClick={() => { setStep('request'); setCode(''); }}>Didn&apos;t get a code? Request again</button>
              </form>
            )}

            <div className={styles['form-footer']}>
              <span className={styles['footer-text']}>Remembered it?</span>
              <button type="button" className={styles['register-link']} onClick={() => window.location.assign(loginPath)}>Back to Login</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
