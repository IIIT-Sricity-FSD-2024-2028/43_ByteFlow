import { Navigate } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { roleHome } from './roles';

export default function RoleRoute({ roles, children }) {
  const { user } = useAuth();

  if (!roles.includes(user?.role)) {
    return <Navigate to={roleHome(user?.role, user)} replace />;
  }

  return children;
}
