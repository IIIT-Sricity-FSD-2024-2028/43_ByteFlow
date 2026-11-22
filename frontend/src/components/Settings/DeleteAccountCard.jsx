import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { deleteAccount } from '../../services/endpoints';
import { clearSession, getSession } from '../../services/storage';
import { resetFarmerSession } from '../../features/farmerDashboard/farmerDashboardSlices';
import styles from './DeleteAccountCard.module.css';

const LOGIN_BY_ROLE = {
  Farmer: '/login/farmer',
  Worker: '/login/worker',
};

/**
 * Danger-zone card for self-service account deletion (Feature 9).
 * Requires the current password plus the literal word DELETE; explains what
 * is anonymised and what is retained before the user confirms.
 */
export default function DeleteAccountCard({ role: sessionRole }) {
  const dispatch = useDispatch();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  function reset() {
    setPassword('');
    setConfirmText('');
    setError('');
  }

  async function handleDelete(event) {
    event.preventDefault();
    setError('');
    if (confirmText !== 'DELETE') {
      setError('Type DELETE exactly to confirm.');
      return;
    }
    if (!password) {
      setError('Enter your current password.');
      return;
    }
    setBusy(true);
    try {
      await deleteAccount(password, confirmText);
      setDone(true);
      dispatch(resetFarmerSession());
      const role = sessionRole || getSession().role;
      setTimeout(() => {
        clearSession();
        window.location.assign(LOGIN_BY_ROLE[role] || '/select-role');
      }, 1500);
    } catch (err) {
      setError(err?.message || 'Could not delete the account.');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className={styles.done} role="status">
        <strong>Your account has been deleted.</strong>
        <span>Personal data was anonymised and your session has been revoked. Redirecting…</span>
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <p className={styles.summary}>
        Deleting your account removes your personal details and signs you out on every device.
      </p>
      <ul className={styles.list}>
        <li><strong>Removed / anonymised:</strong> name, email, phone, farm profile, saved attendance location, password.</li>
        <li><strong>Retained for records:</strong> tasks, attendance, issues, wage/payment history (linked to an anonymised account) and an audit entry of the deletion.</li>
      </ul>

      {!open && (
        <button type="button" className={styles.dangerButton} data-testid="delete-account-open" onClick={() => setOpen(true)}>
          Delete my account
        </button>
      )}

      {open && (
        <form className={styles.form} onSubmit={handleDelete} noValidate>
          {error && <div className={styles.error} role="alert">{error}</div>}

          <label className={styles.field}>
            <span>Current password</span>
            <input
              id="delete-account-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>

          <label className={styles.field}>
            <span>Type <strong>DELETE</strong> to confirm</span>
            <input
              id="delete-account-confirm"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              required
            />
          </label>

          <div className={styles.actions}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                reset();
                setOpen(false);
              }}
              disabled={busy}
            >
              Cancel
            </button>
            <button type="submit" className={styles.dangerButton} disabled={busy} data-testid="delete-account-confirm">
              {busy ? 'Deleting…' : 'Permanently delete account'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
