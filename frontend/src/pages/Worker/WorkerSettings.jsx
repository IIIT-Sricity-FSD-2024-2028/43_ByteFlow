import { useEffect, useState } from 'react';
import ChangePasswordSection from '../../components/Security/ChangePasswordSection';
import DeleteAccountCard from '../../components/Settings/DeleteAccountCard';
import { getSession, setSessionUser } from '../../services/storage';
import { api } from '../../services/apiClient';
import styles from './WorkerSettings.module.css';

const ROLE_LABEL = {
  Farmer: 'Farmer',
  Worker: 'Worker',
  Supervisor: 'Supervisor',
};

export default function WorkerSettings() {
  const session = getSession();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: session.name || '', phone: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .getMyProfile()
      .then((response) => {
        if (cancelled) return;
        const user = response?.data || response;
        setProfile(user);
        setForm({ name: user?.name || '', phone: user?.phone || '' });
        setError('');
      })
      .catch((err) => !cancelled && setError(err?.message || 'Could not load your profile.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const email = profile?.email || session.email || '—';
  const role = ROLE_LABEL[profile?.role || session.role] || profile?.role || session.role || 'Worker';
  const name = profile?.name || session.name || 'Worker';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const response = await api.updateMyProfile({
        name: form.name.trim(),
        phone: form.phone.trim(),
      });
      const updated = response?.data || response;
      setProfile((current) => ({ ...(current || {}), ...updated }));
      setForm({ name: updated?.name ?? form.name, phone: updated?.phone ?? form.phone });
      setSessionUser(updated || {});
      setNotice('Profile saved.');
    } catch (err) {
      setError(err?.message || 'Could not save your profile.');
    } finally {
      setSaving(false);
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
                value={form.name || name}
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
              <button type="submit" className={styles.saveButton} disabled={saving}>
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
        <ChangePasswordSection role={session.role || 'Worker'} />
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
