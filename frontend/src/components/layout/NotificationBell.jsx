import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/endpoints';
import styles from './NotificationBell.module.css';
import { resolveNotificationLink } from '../../features/notifications/links';

/**
 * In-app notification bell (Features 4 & 8).
 * Polls the unread count and shows a dropdown with the latest notifications.
 */
export default function NotificationBell() {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef(null);

  const refreshCount = useCallback(async () => {
    try {
      const data = await fetchUnreadNotificationCount();
      setCount(Number(data?.count || 0));
    } catch {
      /* signed out or transient */
    }
  }, []);

  useEffect(() => {
    refreshCount();
    const timer = setInterval(refreshCount, 30000);
    return () => clearInterval(timer);
  }, [refreshCount]);

  useEffect(() => {
    function onClickOutside(event) {
      if (boxRef.current && !boxRef.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  async function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (!next) return;
    setLoading(true);
    try {
      const list = await fetchNotifications();
      const rows = Array.isArray(list) ? list : list?.data || [];
      setItems(rows);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleItemClick(item) {
    try {
      if (!item.read) {
        await markNotificationRead(item.id);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
        setCount((c) => Math.max(0, c - 1));
      }
    } catch {
      /* ignore */
    }
    if (item.link) {
      const role = localStorage.getItem('userRole');
      window.location.assign(resolveNotificationLink(item.link, role));
    }
  }

  async function handleMarkAll() {
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setCount(0);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className={styles.wrap} ref={boxRef}>
      <button
        type="button"
        className={styles.bell}
        aria-label={`Notifications${count ? ` (${count} unread)` : ''}`}
        onClick={toggleOpen}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {count > 0 && <span className={styles.badge}>{count > 9 ? '9+' : count}</span>}
      </button>

      {open && (
        <div className={styles.dropdown} role="dialog" aria-label="Notifications">
          <div className={styles.dropdownHeader}>
            <strong>Notifications</strong>
            <button type="button" className={styles.markAll} onClick={handleMarkAll}>
              Mark all read
            </button>
          </div>
          {loading && <div className={styles.empty}>Loading…</div>}
          {!loading && items.length === 0 && (
            <div className={styles.empty}>No notifications yet.</div>
          )}
          <div className={styles.list}>
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`${styles.item}${item.read ? '' : ' ' + styles.unread}`}
                onClick={() => handleItemClick(item)}
              >
                <span className={styles.itemTitle}>{item.title}</span>
                {item.body && <span className={styles.itemBody}>{item.body}</span>}
                <span className={styles.itemTime}>
                  {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
