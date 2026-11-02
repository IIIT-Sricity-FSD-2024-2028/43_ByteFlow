import { useEffect, useId, useRef } from 'react';
import styles from './AdminModal.module.css';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * AdminModal — the only dialog used by the support-management screens (the
 * pages deliberately never call window.alert/confirm: those wedge headless
 * runs and cannot be styled or announced properly).
 *
 * Props:
 *  - open: boolean
 *  - title: string (required — used for aria-labelledby)
 *  - description: optional string rendered under the title
 *  - onClose(): called by Escape, the backdrop, the × button
 *  - children: body content
 *  - footer: ReactNode rendered in the footer bar
 *  - size: 'sm' | 'md' | 'lg' (default 'md')
 *  - busy: locks closing (backdrop/Escape) while a request is in flight
 *  - closeOnBackdrop: default true
 *
 * Focus moves to the first field on open and returns to the trigger on close.
 */
export default function AdminModal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  size = 'md',
  busy = false,
  closeOnBackdrop = true,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      // Never steal focus from a control the user already reached (fast clicks,
      // password managers, automation).
      if (dialog.contains(document.activeElement) && document.activeElement !== document.body) return;
      const focusTarget = dialog.querySelector('[data-autofocus]') || dialog.querySelector(FOCUSABLE);
      (focusTarget || dialog).focus();
    }, 30);

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !busyRef.current) {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll(FOCUSABLE)).filter(
        (element) => element.offsetParent !== null || element === document.activeElement,
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={styles.overlay}
      role="presentation"
      onMouseDown={() => {
        if (closeOnBackdrop && !busy) onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        className={`${styles.dialog} ${styles[size] || ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className={styles.head}>
          <div className={styles.headText}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className={styles.description}>
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className={styles.close}
            onClick={() => !busy && onClose?.()}
            disabled={busy}
            aria-label="Close dialog"
          >
            ×
          </button>
        </header>

        <div className={styles.body}>{children}</div>

        {footer ? <footer className={styles.footer}>{footer}</footer> : null}
      </div>
    </div>
  );
}
