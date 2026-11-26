import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  currentUserSlice,
  fetchCurrentUser,
  resetFarmerSession,
} from '../farmerDashboard/farmerDashboardSlices';
import { updateAccount } from './slices/accountSlice';
import { login as loginRequest } from '../../services/apiClient';
import { disconnectSocket } from '../../services/socket';
import { clearSession, getSession, hasValidToken, isMemoryOnlyRole, setSessionUser } from '../../services/storage';
import { selectAccount } from './selectors';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const dispatch = useDispatch();
  const currentUser = useSelector((state) => state.currentUser.user);
  const accountUser = useSelector(selectAccount).user;
  const [storedUser, setUser] = useState(() => {
    if (!hasValidToken()) {
      clearSession();
      return null;
    }
    if (isMemoryOnlyRole(getSession().role)) {
      return null;
    }
    const session = getSession();
    return session.userId ? { id: session.userId, name: session.name, email: session.email, role: session.role } : null;
  });

  // Memory-only roles are read from the store; the other roles from the state above.
  const user = accountUser || storedUser;
  useEffect(() => {
    if (accountUser) setUser(null); // no second copy that could outlive logout
  }, [accountUser]);

  // Hydrate the authoritative profile (role/onboarding flags) from the API.
  // A late response must never overwrite a *different* session: the response
  // belongs to whichever user the token was issued for, and by the time it
  // lands the tab may already hold a newer session (role switch / re-seed).
  // Writing it back would clobber that session and send the next route guard
  // to the previous role's home.
  const refreshUser = useCallback(async () => {
    if (!hasValidToken()) return null;
    try {
      const fresh = await dispatch(fetchCurrentUser()).unwrap();
      if (fresh && fresh.id) {
        const currentUserId = Number(getSession().userId) || null;
        if (currentUserId && Number(fresh.id) !== currentUserId) return null;
        setUser(fresh);
        setSessionUser(fresh);
        return fresh;
      }
    } catch {
      /* keep the cached session if the profile call fails */
    }
    return null;
  }, [dispatch]);

  // Login does not reload the page, so load the full profile whenever the account changes.
  useEffect(() => {
    if (user?.id) refreshUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountUser?.id]);

  useEffect(() => {
    const sessionUserId = Number(getSession().userId) || null;
    if (currentUser?.id && Number(currentUser.id) === sessionUserId) {
      setUser(currentUser);
      setSessionUser(currentUser);
    }
  }, [currentUser]);

  const signIn = useCallback(async (identifier, password) => {
    const result = await loginRequest(identifier, password);
    dispatch(resetFarmerSession());
    setUser(result.user);
    dispatch(currentUserSlice.setUser(result.user));
    setSessionUser(result.user);
    try {
      const fresh = await dispatch(fetchCurrentUser()).unwrap();
      if (fresh && fresh.id) {
        setUser(fresh);
        setSessionUser(fresh);
        return fresh;
      }
    } catch {
      /* ignore */
    }
    return result.user;
  }, [dispatch]);

  const syncUser = useCallback((fresh) => {
    if (!fresh?.id) return;
    setUser(fresh);
    setSessionUser(fresh);
    dispatch(currentUserSlice.setUser(fresh));
    dispatch(updateAccount(fresh));
  }, [dispatch]);

  const signOut = useCallback(() => {
    clearSession();
    disconnectSocket();
    setUser(null);
    dispatch(resetFarmerSession());
  }, [dispatch]);

  const value = useMemo(
    () => ({ user, signIn, signOut, refreshUser, syncUser, isAuthenticated: Boolean(user) }),
    [user, signIn, signOut, refreshUser, syncUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
