import { useEffect } from 'react';
import { onSocket } from '../services/socket';

export default function useSocketEvent(events, handler) {
  useEffect(() => {
    if (!handler) return undefined;
    const list = Array.isArray(events) ? events : [events];
    const unsubscribers = list.map((event) => onSocket(event, handler));
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [Array.isArray(events) ? events.join(',') : events, handler]);
}
