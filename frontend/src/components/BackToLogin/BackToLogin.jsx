import { goTo } from '../../services/navigation';
import styles from './BackToLogin.module.css';

/** "Back to Login" pill pinned to the top-left of the sign-in pages. */
export default function BackToLogin({ to = '/login' }) {
  return (
    <button type="button" className={styles['login-link']} onClick={() => goTo(to)}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
      Back to Login
    </button>
  );
}
