/**
 * Toast notifications — React port of frontend_V0/global/toast.js.
 * Same visuals (top-right, titles, icons, close button, progress bar).
 * Mount <ToastHost /> once; use window.showToast(message, type, duration).
 */
import { useCallback, useEffect, useRef, useState } from 'react';

let toastId = 0;
let pushToast = null;

export function showToast(message, type = 'success', duration = 4000) {
  if (pushToast) {
    return pushToast(message, type, duration);
  }
  return () => {};
}

function ToastIcon({ type }) {
  if (type === 'error') {
    return (
      <svg viewBox="0 0 24 24">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    );
  }
  if (type === 'warning') {
    return (
      <svg viewBox="0 0 24 24">
        <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    );
  }
  return null;
}

const TITLES = { success: 'Success', error: 'Error', warning: 'Warning' };

function ToastItem({ toast, onClose }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    const timer = setTimeout(() => handleClose(), toast.duration);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClose = () => {
    setVisible(false);
    setTimeout(onClose, 400);
  };

  return (
    <div className={`toast-notification ${toast.type}${visible ? ' show' : ''}`} style={{ position: 'relative' }}>
      <div className={`toast-icon ${toast.type}`}>
        <ToastIcon type={toast.type} />
      </div>
      <div className="toast-content">
        <div className="toast-title">{TITLES[toast.type] || ''}</div>
        <div className="toast-message" dangerouslySetInnerHTML={{ __html: String(toast.message || '') }} />
      </div>
      <button className="toast-close" onClick={handleClose} aria-label="Close">
        &times;
      </button>
      <div className={`toast-progress ${toast.type}`} />
    </div>
  );
}

export function ToastHost() {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (message, type = 'success', duration = 4000) => {
      const id = ++toastId;
      setToasts((prev) => [...prev, { id, message, type, duration }]);
      return () => remove(id);
    },
    [remove],
  );

  useEffect(() => {
    pushToast = push;
    window.showToast = showToast;
    window.alert = function (message) {
      showToast(message, 'warning', 5000);
    };
    return () => {
      if (pushToast === push) pushToast = null;
    };
  }, [push]);

  return (
    <div
      id="toastContainer"
      style={{
        position: 'fixed',
        top: 24,
        right: 24,
        zIndex: 10000,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        maxHeight: 'calc(100vh - 48px)',
        overflowY: 'auto',
      }}
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onClose={() => remove(t.id)} />
      ))}
    </div>
  );
}

export default ToastHost;
