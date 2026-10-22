import ChangePasswordSection from '../../components/Security/ChangePasswordSection';
import DeleteAccountCard from '../../components/Settings/DeleteAccountCard';
import { getSession } from '../../services/storage';
import styles from './WorkerSettings.module.css';

const ROLE_LABEL = {
  Farmer: 'Farmer',
  Worker: 'Worker',
  Supervisor: 'Supervisor',
};

export default function WorkerSettings() {
  const session = getSession();
  const name = session.name || 'Worker';
  const email = session.email || '—';
  const role = ROLE_LABEL[session.role] || session.role || 'Worker';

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
        <div className={styles.details}>
          <div className={styles.row}>
            <span className={styles.label}>Name</span>
            <span className={styles.value} id="worker-settings-name">{name}</span>
          </div>
          <div className={styles.row}>
            <span className={styles.label}>Email</span>
            <span className={styles.value} id="worker-settings-email">{email}</span>
          </div>
          <div className={styles.row}>
            <span className={styles.label}>Role</span>
            <span className={styles.value}>{role}</span>
          </div>
          <p className={styles.note}>
            Profile details are managed by your farmer or an administrator. Ask them to update your
            name, phone number or assignment if something is out of date.
          </p>
        </div>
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
