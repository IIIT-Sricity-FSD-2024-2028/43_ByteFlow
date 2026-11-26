import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { clearSession, getSession } from '../../services/storage';
import { resetFarmerSession } from '../../features/farmerDashboard/farmerDashboardSlices';
import { changeAccountPassword } from '../../features/auth/slices/accountSlice';
import styles from './ChangePasswordSection.module.css';

const LOGIN_BY_ROLE = {
  Farmer: '/login',
  Worker: '/login',
  Supervisor: '/login',
  SuperAdmin: '/login/super-admin',
  Admin: '/login/admin',
  Admin3: '/login/admin3',
  OperationsAdmin: '/login/ops',
  TechnicalAdmin: '/login/tech',
  VerificationAdmin: '/login/verification',
};

export default function ChangePasswordSection({ role }) {
  const dispatch = useDispatch();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const effectiveRole = role || getSession().role || 'Farmer';

  function validate() {
    const next = {};
    if (!currentPassword) next.currentPassword = 'Enter your current password.';
    if (!newPassword) next.newPassword = 'Enter a new password.';
    else if (newPassword.length < 8) next.newPassword = 'Use at least 8 characters.';
    else if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) next.newPassword = 'Include at least one letter and one number.';
    else if (newPassword.length > 72) next.newPassword = 'Use at most 72 characters.';
    else if (newPassword === currentPassword) next.newPassword = 'Choose a password different from the current one.';
    if (confirmPassword !== newPassword) next.confirmPassword = 'Passwords do not match.';
    return next;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    const result = await dispatch(changeAccountPassword(currentPassword, newPassword));
    if (result.meta.requestStatus === 'fulfilled') {
      setDone(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      dispatch(resetFarmerSession());
      // Changing the password revokes previously issued tokens; requiring a
      // fresh sign-in keeps the browser session consistent with the server.
      setTimeout(() => {
        clearSession();
        window.location.assign(LOGIN_BY_ROLE[effectiveRole] || '/login');
      }, 1600);
    } else {
      setErrors({ form: result.payload || result.error?.message || 'Could not change the password. Please try again.' });
    }
    setBusy(false);
  }

  if (done) {
    return (
      <div className={styles.success} role="status">
        <strong>Password updated.</strong>
        <span>For your security, other sessions were signed out. Redirecting you to the sign-in page…</span>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {errors.form && (
        <div className={styles.formError} role="alert">
          {errors.form}
        </div>
      )}

      <div className={styles.field}>
        <label htmlFor="current-password">Current password</label>
        <input
          id="current-password"
          type="password"
          autoComplete="current-password"
          className="form-input"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          aria-invalid={Boolean(errors.currentPassword)}
        />
        {errors.currentPassword && <span className={styles.fieldError}>{errors.currentPassword}</span>}
      </div>

      <div className={styles.field}>
        <label htmlFor="new-password">New password</label>
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          className="form-input"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          aria-invalid={Boolean(errors.newPassword)}
        />
        <span className={styles.hint}>At least 8 characters, including a letter and a number.</span>
        {errors.newPassword && <span className={styles.fieldError}>{errors.newPassword}</span>}
      </div>

      <div className={styles.field}>
        <label htmlFor="confirm-password">Confirm new password</label>
        <input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          className="form-input"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          aria-invalid={Boolean(errors.confirmPassword)}
        />
        {errors.confirmPassword && <span className={styles.fieldError}>{errors.confirmPassword}</span>}
      </div>

      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Updating…' : 'Update password'}
        </button>
      </div>
    </form>
  );
}
