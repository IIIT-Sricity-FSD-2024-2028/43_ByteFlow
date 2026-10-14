/** Subscribe/unsubscribe to a socket event with cleanup. */
import { useEffect } from 'react';
import { on, off } from '../services/socket';

export function useSocket(event, callback) {
  useEffect(() => {
    if (!event || !callback) return undefined;
    on(event, callback);
    return () => {
      off(event, callback);
    };
  }, [event, callback]);
}

export default useSocket;
