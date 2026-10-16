import { createContext, useCallback, useMemo, useState } from 'react';
import { login as loginRequest } from '../../services/apiClient';
import { disconnectSocket } from '../../services/socket';
import { clearSession, getSession, hasValidToken } from '../../services/storage';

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

  const signIn = useCallback(async (identifier, password) => {
    const result = await loginRequest(identifier, password);
    setUser(result.user);
    return result.user;
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    disconnectSocket();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, signIn, signOut, isAuthenticated: Boolean(user) }),
    [user, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
