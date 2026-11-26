/**
 * SupervisorSettings — React port of frontend_V0/settings-supervisor/.
 * Preserves layout, strings, API contracts and validation messages; the
 * Update Password button (dead in the original) now changes the password.
 */
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { changeAccountPassword } from '../../features/auth/slices/accountSlice';
import { useAuth } from '../../features/auth/useAuth';
import {
  currentUserSlice,
  fetchCurrentUser,
  selectCurrentUser,
  selectCurrentUserState,
} from '../../features/farmerDashboard/farmerDashboardSlices';
import styles from './SupervisorSettings.module.css';
import WorkplaceLocationCard from './WorkplaceLocationCard';
import { goTo } from '../../services/navigation';

export default function SupervisorSettings({ onNavigate }) {
  const dispatch = useDispatch();
  const { syncUser, signOut } = useAuth();
  const userState = useSelector(selectCurrentUserState);
  const passwordState = useSelector((state) => state.auth.account);
  const user = useSelector(selectCurrentUser);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [invalid, setInvalid] = useState({});
  const [feedback, setFeedback] = useState(null);
  const saving = userState.mutationStatus === 'saving';
  const changingPassword = passwordState.passwordStatus === 'saving';

  useEffect(() => {
    dispatch(fetchCurrentUser());
    dispatch(currentUserSlice.clearMutationState());
    return () => dispatch(currentUserSlice.clearMutationState());
  }, [dispatch]);

  useEffect(() => {
    if (!user) return;
    setFullName(user.name || '');
    setEmail(user.email || '');
    setPhone(user.phone || '');
  }, [user?.id, user?.name, user?.email, user?.phone]);

  function clearInvalid(key) {
    setInvalid((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleSave() {
    // Only the account fields: requiring the password card here meant a name
    // change could not be saved without typing passwords.
    const values = { fullName, email, phone };
    const bad = {};
    Object.entries(values).forEach(([key, value]) => {
      if (!String(value || '').trim()) bad[key] = true;
    });
    setInvalid(bad);
    if (Object.keys(bad).length > 0) {
      setFeedback({ type: 'error', message: 'Please fill in all required fields.' });
      return;
    }

    const name = fullName.trim();
    const mail = email.trim();
    const tel = phone.trim();
    if (!name || !mail || !tel) {
      setFeedback({ type: 'error', message: 'Please fill in all required fields.' });
      return;
    }

    if (!user?.id) {
      setFeedback({ type: 'error', message: 'Could not identify the signed-in supervisor.' });
      return;
    }
    setFeedback(null);
    const result = await dispatch(currentUserSlice.updateProfile({
      id: user.id,
      changes: { name, email: mail, phone: tel },
    }));
    if (result.meta.requestStatus === 'fulfilled') {
      syncUser(result.payload);
      setFeedback({ type: 'success', message: 'Settings saved successfully!' });
    } else {
      setFeedback({ type: 'error', message: result.payload || 'Failed to save settings.' });
    }
  }

  async function handleChangePassword() {
    const values = { currentPassword, newPassword, confirmPassword };
    const bad = {};
    Object.entries(values).forEach(([key, value]) => {
      if (!String(value || '').trim()) bad[key] = true;
    });
    setInvalid(bad);
    if (Object.keys(bad).length > 0) {
      setFeedback({ type: 'error', message: 'Please fill in all password fields.' });
      return;
    }

    if (
      newPassword.length < 8 ||
      newPassword.length > 72 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      setInvalid({ newPassword: true });
      setFeedback({ type: 'error', message: 'Use 8–72 characters, including at least one letter and one number.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setInvalid({ newPassword: true, confirmPassword: true });
      setFeedback({ type: 'error', message: 'New password and confirmation do not match.' });
      return;
    }

    setFeedback(null);
    const result = await dispatch(changeAccountPassword(currentPassword, newPassword));
    if (result.meta.requestStatus === 'fulfilled') {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({ type: 'success', message: 'Password updated. Signing you out…' });
      setTimeout(() => {
        signOut();
        goTo('/login');
      }, 1600);
    } else {
      setFeedback({ type: 'error', message: result.payload || 'Failed to update password.' });
    }
  }

  function handleCancel() {
    if (onNavigate) onNavigate('supervisor-dashboard');
  }

  const border = (key) => (invalid[key] ? { borderColor: '#EF4444' } : undefined);

  return (
    <div className={styles.settingsPage}>
      <header className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <button className={styles.backBtn} onClick={() => onNavigate && onNavigate('supervisor-dashboard')} aria-label="Back">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <div className={styles.headerTitleGroup}>
            <h1 className={styles.pageTitle}>Settings</h1>
            <p className={styles.pageSubtitle}>Manage your account settings</p>
          </div>
        </div>
      </header>

      <main className={styles.mainContent}>
        <div className={styles.settingsContainer}>
          {userState.status === 'loading' && <p role="status">Loading your profile…</p>}
          {userState.error && <p role="alert">{userState.error}</p>}
          {feedback && (
            <p role={feedback.type === 'error' ? 'alert' : 'status'} aria-live="polite">
              {feedback.message}
            </p>
          )}
          {/* Where farmers' 15 km search is measured from. Kept first because
              without it the supervisor is invisible to nearby farmers. */}
          <WorkplaceLocationCard />

          <div className={styles.settingsCard}>
            <h2 className={styles.cardTitle}>Account Settings</h2>
            <div className={styles.settingsForm}>
              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label htmlFor="fullName">Full Name</label>
                  <input
                    type="text"
                    id="fullName"
                    className={styles.formInput}
                    value={fullName}
                    disabled={userState.status === 'loading' || !user}
                    style={border('fullName')}
                    onFocus={() => clearInvalid('fullName')}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="email">Email Address</label>
                  <input
                    type="email"
                    id="email"
                    className={styles.formInput}
                    value={email}
                    disabled={userState.status === 'loading' || !user}
                    style={border('email')}
                    onFocus={() => clearInvalid('email')}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label htmlFor="phone">Phone Number</label>
                  <input
                    type="tel"
                    id="phone"
                    className={styles.formInput}
                    value={phone}
                    disabled={userState.status === 'loading' || !user}
                    style={border('phone')}
                    onFocus={() => clearInvalid('phone')}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="role">Role</label>
                  <input type="text" id="role" className={styles.formInput} value="Supervisor" disabled />
                </div>
              </div>
              <div className={styles.formActions}>
                <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={handleCancel}>Cancel</button>
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleSave} disabled={saving || !user}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>

          <div className={styles.settingsCard}>
            <h2 className={styles.cardTitle}>Change Password</h2>
            <div className={styles.settingsForm}>
              <div className={styles.formGroup}>
                <label htmlFor="currentPassword">Current Password</label>
                <input
                  type="password"
                  id="currentPassword"
                  className={styles.formInput}
                  placeholder="Enter current password"
                  value={currentPassword}
                  autoComplete="current-password"
                  style={border('currentPassword')}
                  onFocus={() => clearInvalid('currentPassword')}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label htmlFor="newPassword">New Password</label>
                  <input
                    type="password"
                    id="newPassword"
                    className={styles.formInput}
                    placeholder="Enter new password"
                    value={newPassword}
                    autoComplete="new-password"
                    style={border('newPassword')}
                    onFocus={() => clearInvalid('newPassword')}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="confirmPassword">Confirm Password</label>
                  <input
                    type="password"
                    id="confirmPassword"
                    className={styles.formInput}
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    autoComplete="new-password"
                    style={border('confirmPassword')}
                    onFocus={() => clearInvalid('confirmPassword')}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>
              <div className={styles.formActions}>
                <button
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  onClick={handleChangePassword}
                  disabled={changingPassword}
                >
                  {changingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </div>
          </div>

          <div className={styles.settingsCard}>
            <h2 className={styles.cardTitle}>Notification Preferences</h2>
            <div className={styles.notificationSettings}>
              <div className={styles.notificationItem}>
                <div className={styles.notificationInfo}>
                  <span className={styles.notificationLabel}>Task Assignments</span>
                  <span className={styles.notificationDesc}>Receive notifications for new task assignments</span>
                </div>
                <label className={styles.toggle}>
                  <input type="checkbox" defaultChecked />
                  <span className={styles.toggleSlider}></span>
                </label>
              </div>
              <div className={styles.notificationItem}>
                <div className={styles.notificationInfo}>
                  <span className={styles.notificationLabel}>Issue Alerts</span>
                  <span className={styles.notificationDesc}>Get notified about new reported issues</span>
                </div>
                <label className={styles.toggle}>
                  <input type="checkbox" defaultChecked />
                  <span className={styles.toggleSlider}></span>
                </label>
              </div>
              <div className={styles.notificationItem}>
                <div className={styles.notificationInfo}>
                  <span className={styles.notificationLabel}>Weather Updates</span>
                  <span className={styles.notificationDesc}>Receive weather alerts and forecasts</span>
                </div>
                <label className={styles.toggle}>
                  <input type="checkbox" />
                  <span className={styles.toggleSlider}></span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
