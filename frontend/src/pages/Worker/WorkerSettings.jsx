import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import ChangePasswordSection from '../../components/Security/ChangePasswordSection';
import DeleteAccountCard from '../../components/Settings/DeleteAccountCard';
import { useAuth } from '../../features/auth/useAuth';
import {
  currentUserSlice,
  fetchCurrentUser,
  selectCurrentUser,
  selectCurrentUserState,
} from '../../features/farmerDashboard/farmerDashboardSlices';
import styles from './WorkerSettings.module.css';

const ROLE_LABEL = {
  Farmer: 'Farmer',
  Worker: 'Worker',
  Supervisor: 'Supervisor',
};

export default function WorkerSettings() {
  const dispatch = useDispatch();
  const { syncUser, session } = useAuth();
  const userState = useSelector(selectCurrentUserState);
  const profile = useSelector(selectCurrentUser);
  const [form, setForm] = useState({ name: '', phone: '' });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    dispatch(fetchCurrentUser());
  }, [dispatch]);

  useEffect(() => {
    if (!profile) return;
    setForm({ name: profile.name || '', phone: profile.phone || '' });
  }, [profile?.id, profile?.name, profile?.phone]);

  useEffect(() => {
    dispatch(currentUserSlice.clearMutationState());
    return () => dispatch(currentUserSlice.clearMutationState());
  }, [dispatch]);

  const loading = userState.status === 'idle' || userState.status === 'loading';
  const saving = userState.mutationStatus === 'saving';
  const error = userState.error || userState.mutationError;
  const email = profile?.email || '—';
  const role = ROLE_LABEL[profile?.role] || profile?.role || 'Worker';
  const name = profile?.name || 'Worker';

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!profile?.id) return;
    setNotice('');
    const result = await dispatch(currentUserSlice.updateProfile({
      id: profile.id,
      changes: {
        name: form.name.trim(),
        phone: form.phone.trim(),
      },
    }));
    if (result.meta.requestStatus === 'fulfilled') {
      syncUser(result.payload);
      setForm({ name: result.payload?.name ?? form.name, phone: result.payload?.phone ?? form.phone });
      setNotice('Profile saved.');
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Settings</h1>
          <p className={styles.subtitle}>Manage your profile and account security</p>
        </div>
      </header>

      <section className={styles.card} aria-labelledby="worker-profile-heading">
        <div className={styles.cardHeader}>
          <h2 id="worker-profile-heading" className={styles.cardTitle}>
            Profile
          </h2>
        </div>
        {loading ? (
          <p className={styles.note}>Loading your profile…</p>
        ) : (
          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.field}>
              <span className={styles.label}>Name</span>
              <input
                id="worker-profile-name"
                value={form.name}
                minLength={2}
                maxLength={80}
                required
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>Phone</span>
              <input
                id="worker-profile-phone"
                type="tel"
                value={form.phone}
                placeholder="Add a phone number"
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </label>
            <div className={styles.row}>
              <span className={styles.label}>Email</span>
              <span className={styles.value} id="worker-settings-email">{email}</span>
            </div>
            <div className={styles.row}>
              <span className={styles.label}>Role</span>
              <span className={styles.value}>{role}</span>
            </div>
            {error && <p className={styles.error} role="alert">{error}</p>}
            {notice && <p className={styles.notice} role="status">{notice}</p>}
            <div className={styles.actions}>
              <button type="submit" className={styles.saveButton} disabled={saving || !profile?.id}>
                {saving ? 'Saving…' : 'Save profile'}
              </button>
            </div>
            <p className={styles.note}>
              Email and role are managed by your farmer or an administrator. Only your name and
              phone number can be changed here.
            </p>
          </form>
        )}
      </section>

      <section className={styles.card} aria-labelledby="worker-security-heading">
        <div className={styles.cardHeader}>
          <h2 id="worker-security-heading" className={styles.cardTitle}>
            Change password
          </h2>
        </div>
        <ChangePasswordSection role={session?.role || profile?.role || 'Worker'} />
      </section>

      <section className={styles.card} aria-labelledby="worker-delete-heading">
        <div className={styles.cardHeader}>
          <h2 id="worker-delete-heading" className={styles.cardTitle}>
            Delete account
          </h2>
        </div>
        <DeleteAccountCard />
      </section>
    </div>
  );
}
