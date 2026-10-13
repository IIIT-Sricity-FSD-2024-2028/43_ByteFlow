/** Shared auth state: user from storage + logout clearing + login redirect. */
import { useCallback, useState } from 'react';
import { clearAll, isLoggedIn, LANDING_URL } from '../services/storage';

function readUser() {
  return {
    userId: localStorage.getItem('userId') || '',
    userRole: localStorage.getItem('userRole') || '',
    userName: localStorage.getItem('userName') || '',
    userEmail: localStorage.getItem('userEmail') || '',
  };
}

export function useAuth() {
  const [user, setUser] = useState(readUser);
  const [loggedIn, setLoggedIn] = useState(() => isLoggedIn());

  const refresh = useCallback(() => {
    setUser(readUser());
    setLoggedIn(isLoggedIn());
  }, []);

  const logout = useCallback(() => {
    clearAll();
    setUser(readUser());
    setLoggedIn(false);
    window.location.href = LANDING_URL;
  }, []);

  return { user, loggedIn, refresh, logout };
}

export default useAuth;
