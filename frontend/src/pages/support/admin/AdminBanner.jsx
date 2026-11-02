import { useId } from 'react';
import styles from './adminSupport.module.css';

/**
 * AdminBanner — the inline replacement for alert().
 *
 * Props:
 *  - tone: 'success' | 'error' | 'info' | 'warning' (default 'info')
 *  - title: optional bold first line
 *  - children: message body
 *  - onDismiss: optional; renders an accessible close button
 *  - actions: optional ReactNode rendered inline (e.g. a Retry button)
 *
 * Rendered with role="status" (polite) for success/info and role="alert" for
 * errors so a screen reader announces the outcome of a save.
 */
export default function AdminBanner({ tone = 'info', title, children, onDismiss, actions }) {
  const id = useId();
  const toneClass =
    tone === 'success'
      ? styles.bannerSuccess
      : tone === 'error'
        ? styles.bannerError
        : tone === 'warning'
          ? styles.bannerWarning
          : styles.bannerInfo;

  return (
    <div
      className={`${styles.banner} ${toneClass}`}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
      <div className={styles.bannerBody}>
        {title ? <span className={styles.bannerTitle}>{title}</span> : null}
        <span id={id}>{children}</span>
      </div>
      {actions ? <span className={styles.headerActions}>{actions}</span> : null}
      {onDismiss ? (
        <button type="button" className={styles.bannerClose} onClick={onDismiss} aria-label="Dismiss message">
          ×
        </button>
      ) : null}
    </div>
  );
}
