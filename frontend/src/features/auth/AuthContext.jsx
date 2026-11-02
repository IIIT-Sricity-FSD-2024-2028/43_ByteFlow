import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { login as loginRequest, request } from '../../services/apiClient';
import { disconnectSocket } from '../../services/socket';
import { clearSession, getSession, hasValidToken, setSessionUser } from '../../services/storage';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    if (!hasValidToken()) {
      clearSession();
      return null;
    }
    const session = getSession();
    return session.userId ? { id: session.userId, name: session.name, email: session.email, role: session.role } : null;
  });

  // Hydrate the authoritative profile (role/onboarding flags) from the API.
  // A late response must never overwrite a *different* session: the response
  // belongs to whichever user the token was issued for, and by the time it
  // lands the tab may already hold a newer session (role switch / re-seed).
  // Writing it back would clobber that session and send the next route guard
  // to the previous role's home.
  const refreshUser = useCallback(async () => {
    if (!hasValidToken()) return null;
    const currentUserId = Number(getSession().userId) || null;
    try {
      const fresh = await request('/auth/me');
      if (fresh && fresh.id) {
        if (currentUserId && Number(fresh.id) !== currentUserId) return null;
        setUser(fresh);
        setSessionUser(fresh);
        return fresh;
      }
    } catch {
      /* keep the cached session if the profile call fails */
    }
    return null;
  }, []);

  useEffect(() => {
    if (user?.id) refreshUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = useCallback(async (identifier, password) => {
    const result = await loginRequest(identifier, password);
    setUser(result.user);
    try {
      const fresh = await request('/auth/me');
      if (fresh && fresh.id) {
        setUser(fresh);
        setSessionUser(fresh);
        return fresh;
      }
    } catch {
      /* ignore */
    }
    return result.user;
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    disconnectSocket();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, signIn, signOut, refreshUser, isAuthenticated: Boolean(user) }),
    [user, signIn, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
