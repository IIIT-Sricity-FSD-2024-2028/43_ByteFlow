import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { clearSession, hasValidToken } from '../services/storage';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  // The token can expire while the app is open; check it on every navigation.
  const signedIn = isAuthenticated && hasValidToken();

  // Clearing can update the Redux store, which must not happen during render.
  useEffect(() => {
    if (!signedIn) clearSession();
  }, [signedIn]);

  if (!signedIn) {
    return <Navigate to="/select-role" state={{ from: location.pathname }} replace />;
  }

  return children;
}
