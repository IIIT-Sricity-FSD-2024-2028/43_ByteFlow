import { useCallback, useEffect, useState } from 'react';
import { getUnreadMessageCount } from '../../services/endpoints';
import { getSession } from '../../services/storage';
import { on } from '../../services/socket';
import styles from './ChatUnreadBadge.module.css';
import { goTo } from '../../services/navigation';

/**
 * Chat-specific unread badge, separate from the business notification bell.
 * Refreshes on socket message events and on a slow poll as a fallback.
 */
export default function ChatUnreadBadge() {
  const [count, setCount] = useState(0);
  const session = getSession();
  const role = session.role || '';
  const isSupervisor = /^supervisor$/i.test(role); // not SupervisorVerificationAdmin
  const isFarmer = /farmer/i.test(role);
  const visible = isSupervisor || isFarmer;
  const target = isSupervisor ? '/supervisor/chat' : '/farmer/chat';

  const refresh = useCallback(async () => {
    if (!visible) return;
    try {
      const data = await getUnreadMessageCount();
      const value = data?.count ?? data?.data?.count ?? 0;
      setCount(Number(value) || 0);
    } catch {
      /* signed out or transient */
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return undefined;
    refresh();
    const timer = setInterval(refresh, 30000);
    const unsubscribe = on('messages:change', refresh);
    return () => {
      clearInterval(timer);
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [refresh, visible]);

  if (!visible) return null;

  return (
    <button
      type="button"
      className={styles.button}
      title="Chat messages"
      aria-label={`Chat messages${count ? ` (${count} unread)` : ''}`}
      onClick={() => goTo(target)}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
      {count > 0 && <span className={styles.badge}>{count > 9 ? '9+' : count}</span>}
    </button>
  );
}
