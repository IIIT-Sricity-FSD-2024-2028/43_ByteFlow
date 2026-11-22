import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  currentUserSlice,
  fetchCurrentUser,
  resetFarmerSession,
} from '../farmerDashboard/farmerDashboardSlices';
import { login as loginRequest } from '../../services/apiClient';
import { disconnectSocket } from '../../services/socket';
import { clearSession, getSession, hasValidToken, setSessionUser } from '../../services/storage';
import { selectSession } from '../verificationAdmin/selectors';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const dispatch = useDispatch();
  const currentUser = useSelector((state) => state.farmerCurrentUser.user);
  const verificationUser = useSelector(selectSession).user;
  const [storedUser, setUser] = useState(() => {
    if (!hasValidToken()) {
      clearSession();
      return null;
    }
    const session = getSession();
    return session.userId ? { id: session.userId, name: session.name, email: session.email, role: session.role } : null;
  });

  // A Verification Admin is read from the store; every other role from the state above.
  const user = verificationUser || storedUser;
  useEffect(() => {
    if (!verificationUser) return;
    setUser(null); // no second copy that could outlive logout
    disconnectSocket(); // login no longer reloads the page, so drop the previous user's socket
    dispatch(resetFarmerSession());
  }, [dispatch, verificationUser?.id]);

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

  useEffect(() => {
    if (user?.id) refreshUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
