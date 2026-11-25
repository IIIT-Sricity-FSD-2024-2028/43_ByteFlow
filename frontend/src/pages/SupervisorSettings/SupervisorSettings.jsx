/**
 * SupervisorSettings — React port of frontend_V0/settings-supervisor/.
 * Preserves layout, strings, API contracts and validation messages; the
 * Update Password button (dead in the original) now changes the password.
 */
import { useEffect, useState } from 'react';
import * as api from '../../services/endpoints';
import styles from './SupervisorSettings.module.css';
import { getSession, patchSessionUser } from '../../services/storage';
import WorkplaceLocationCard from './WorkplaceLocationCard';

function showDialog(kind, message, options) {
  if (typeof window !== 'undefined' && window.dialog && typeof window.dialog[kind] === 'function') {
    return window.dialog[kind](message, options);
  }
  return Promise.resolve(false);
}

export default function SupervisorSettings({ onNavigate }) {
  const [fullName, setFullName] = useState('John Supervisor');
  const [email, setEmail] = useState('john.supervisor@email.com');
  const [phone, setPhone] = useState('+91 9876543210');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [invalid, setInvalid] = useState({});
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      const userId = getSession().userId;
      try {
        const user = await api.getUser(userId);
        if (cancelled || !user) return;
        if (user.name) setFullName(user.name);
        if (user.email) setEmail(user.email);
        if (user.phone) setPhone(user.phone);
      } catch (err) {
        console.error('Failed to load profile:', err);
      }
    }
    loadProfile();
    return () => { cancelled = true; };
  }, []);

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
    if (Object.keys(bad).length > 0) return;

    const name = fullName.trim();
    const mail = email.trim();
    const tel = phone.trim();
    if (!name || !mail || !tel) {
      await showDialog('warning', 'Please fill in all required fields', { title: 'Required' });
      return;
    }

    const userId = getSession().userId;
    try {
      setSaving(true);
      await api.updateUser(userId, { name, email: mail, phone: tel });
      patchSessionUser({ name, email: mail });
      await showDialog('success', 'Settings saved successfully!', { title: 'Success' });
    } catch (err) {
      console.error('Failed to save settings:', err);
      await showDialog('error', 'Failed to save settings: ' + (err.message || 'Unknown error'), { title: 'Error' });
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword() {
    const values = { currentPassword, newPassword, confirmPassword };
    const bad = {};
    Object.entries(values).forEach(([key, value]) => {
      if (!String(value || '').trim()) bad[key] = true;
    });
    setInvalid(bad);
    if (Object.keys(bad).length > 0) return;

    if (newPassword.length < 6) {
      setInvalid({ newPassword: true });
      await showDialog('warning', 'New password must be at least 6 characters', { title: 'Password' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setInvalid({ newPassword: true, confirmPassword: true });
      await showDialog('warning', 'New password and confirmation do not match', { title: 'Password' });
      return;
    }

    try {
      setChangingPassword(true);
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await showDialog('success', 'Password updated successfully!', { title: 'Success' });
    } catch (err) {
      await showDialog('error', err.message || 'Failed to update password', { title: 'Error' });
    } finally {
      setChangingPassword(false);
    }
  }

  function handleCancel() {
    if (onNavigate) onNavigate('supervisor-dashboard');
  }

  function handleToggle(e) {
    console.log('Notification setting changed:', e.target.checked);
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
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleSave} disabled={saving}>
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
                  <input type="checkbox" defaultChecked onChange={handleToggle} />
                  <span className={styles.toggleSlider}></span>
                </label>
              </div>
              <div className={styles.notificationItem}>
                <div className={styles.notificationInfo}>
                  <span className={styles.notificationLabel}>Issue Alerts</span>
                  <span className={styles.notificationDesc}>Get notified about new reported issues</span>
                </div>
                <label className={styles.toggle}>
                  <input type="checkbox" defaultChecked onChange={handleToggle} />
                  <span className={styles.toggleSlider}></span>
                </label>
              </div>
              <div className={styles.notificationItem}>
                <div className={styles.notificationInfo}>
                  <span className={styles.notificationLabel}>Weather Updates</span>
                  <span className={styles.notificationDesc}>Receive weather alerts and forecasts</span>
                </div>
                <label className={styles.toggle}>
                  <input type="checkbox" onChange={handleToggle} />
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
