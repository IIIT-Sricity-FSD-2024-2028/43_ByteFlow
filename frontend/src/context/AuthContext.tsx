import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { AuthContextType, AuthState, User, AdminRole, LoginCredentials } from '../types/auth';
import { loginApi, refreshTokenApi, getCurrentUserApi, logoutApi } from '../services/auth';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'accessToken',
  REFRESH_TOKEN: 'refreshToken',
  USER: 'user',
  ROLE: 'userRole',
} as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    accessToken: null,
    refreshToken: null,
    isAuthenticated: false,
    isLoading: true,
    error: null,
  });

  const loadStoredAuth = useCallback(() => {
    try {
      const accessToken = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
      const userStr = localStorage.getItem(STORAGE_KEYS.USER);
      const role = localStorage.getItem(STORAGE_KEYS.ROLE) as AdminRole | null;

      if (accessToken && userStr && role) {
        const user = JSON.parse(userStr);
        setState({
          user,
          accessToken,
          refreshToken,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
      } else {
        setState(prev => ({ ...prev, isLoading: false }));
      }
    } catch {
      setState(prev => ({ ...prev, isLoading: false }));
    }
  }, []);

  useEffect(() => {
    loadStoredAuth();
  }, [loadStoredAuth]);

  const login = async (credentials: LoginCredentials, role: AdminRole) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const response = await loginApi(credentials, role);

      if (!response.success || !response.data) {
        setState(prev => ({
          ...prev,
          isLoading: false,
          error: response.message || 'Login failed',
        }));
        return;
      }

      const { accessToken, refreshToken, user } = response.data;

      localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
      localStorage.setItem(STORAGE_KEYS.ROLE, role);

      setState({
        user,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } catch (error) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'An unexpected error occurred',
      }));
    }
  };

  const logout = useCallback(() => {
    const { accessToken } = state;
    if (accessToken) {
      logoutApi(accessToken).catch(console.error);
    }

    Object.values(STORAGE_KEYS).forEach(key => localStorage.removeItem(key));

    setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  }, [state.accessToken]);

  const refreshAccessToken = useCallback(async () => {
    const { refreshToken } = state;
    if (!refreshToken) return;

    try {
      const { accessToken } = await refreshTokenApi(refreshToken);
      localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
      setState(prev => ({ ...prev, accessToken }));
    } catch {
      logout();
    }
  }, [state.refreshToken, logout]);

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, logout, refreshAccessToken, clearError }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}