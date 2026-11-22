import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/endpoints';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { getSession, isMemoryOnlyRole } from '../../services/storage';
import { ROLES } from '../../routes/roles';
import { selectNotifications } from '../../features/verificationAdmin/selectors';
import {
  clearNotifications,
  fetchAdminNotifications,
  fetchUnreadCount,
  readAllNotifications,
  readNotification,
  setBellOpen,
} from '../../features/verificationAdmin/slices/notificationsSlice';
import styles from './NotificationBell.module.css';
import { resolveNotificationLink } from '../../features/notifications/links';

/**
 * In-app notification bell (Features 4 & 8).
 * Polls the unread count and shows a dropdown with the latest notifications.
 */
function GeneralBell() {
  const navigate = useNavigate();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const close = useCallback(() => setOpen(false), []);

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
      const { role } = getSession();
      const link = resolveNotificationLink(item.link, role);
      if (isMemoryOnlyRole(role)) {
        setOpen(false);
        navigate(link); // a reload would empty the store and sign the user out
      } else {
        window.location.assign(link);
      }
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
    <BellView
      count={count}
      open={open}
      items={items}
      loading={loading}
      onToggle={toggleOpen}
      onClose={close}
      onSelect={handleItemClick}
      onMarkAll={handleMarkAll}
    />
  );
}

// The Verification Admin's bell: same view, all state in Redux.
function VerificationAdminBell() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, unread, open, status, error } = useSelector(selectNotifications);
  const close = useCallback(() => dispatch(setBellOpen(false)), [dispatch]);

  useEffect(() => {
    dispatch(fetchUnreadCount());
    const timer = setInterval(() => dispatch(fetchUnreadCount()), 30000);
    return () => {
      clearInterval(timer);
      dispatch(clearNotifications());
    };
  }, [dispatch]);

  function toggle() {
    dispatch(setBellOpen(!open));
    if (!open) dispatch(fetchAdminNotifications());
  }

  async function select(item) {
    if (!item.read) await dispatch(readNotification(item.id));
    close();
    // Not location.assign: a reload would empty the store and sign the admin out.
    if (item.link) navigate(resolveNotificationLink(item.link, 'SupervisorVerificationAdmin'));
  }

  return (
    <BellView
      count={unread}
      open={open}
      items={items}
      loading={status === 'loading'}
      error={error}
      onToggle={toggle}
      onClose={close}
      onSelect={select}
      onMarkAll={() => dispatch(readAllNotifications())}
    />
  );
}

export default function NotificationBell() {
  const { user } = useAuth();
  return user?.role === ROLES.VERIFICATION_ADMIN ? <VerificationAdminBell /> : <GeneralBell />;
}

function BellView({ count, open, items, loading, error, onToggle, onClose, onSelect, onMarkAll }) {
  const boxRef = useRef(null);

  useEffect(() => {
    function onClickOutside(event) {
      if (boxRef.current && !boxRef.current.contains(event.target)) onClose();
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [onClose]);

  return (
    <div className={styles.wrap} ref={boxRef}>
      <button
        type="button"
        className={styles.bell}
        aria-label={`Notifications${count ? ` (${count} unread)` : ''}`}
        onClick={onToggle}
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
            <button type="button" className={styles.markAll} onClick={onMarkAll}>
              Mark all read
            </button>
          </div>
          {loading && <div className={styles.empty}>Loading…</div>}
          {!loading && items.length === 0 && (
            <div className={styles.empty}>{error || 'No notifications yet.'}</div>
          )}
          <div className={styles.list}>
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`${styles.item}${item.read ? '' : ' ' + styles.unread}`}
                onClick={() => onSelect(item)}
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
