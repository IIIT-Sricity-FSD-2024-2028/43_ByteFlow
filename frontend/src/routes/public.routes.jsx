import { Navigate, useNavigate } from 'react-router-dom';

import SuperAdminLogin from '../pages/SuperAdminLogin/SuperAdminLogin';
import AdminLogin from '../pages/AdminLogin/AdminLogin';
import Admin3Login from '../pages/Admin3Login/Admin3Login';
import OperationsAdminLogin from '../pages/OperationsAdminLogin/OperationsAdminLogin';
import TechnicalAdminLogin from '../pages/TechnicalAdminLogin/TechnicalAdminLogin';
import VerificationAdminLogin from '../pages/VerificationAdminLogin/VerificationAdminLogin';
import UnifiedLogin from '../pages/UnifiedLogin/UnifiedLogin';
import Register from '../pages/Register/Register';
import GettingStarted from '../pages/GettingStarted/GettingStarted';
import AdminRoleSelectPage from '../pages/AdminRoleSelectPage';
import ForgotPassword from '../pages/ForgotPassword/ForgotPassword';

// Vanilla view keys -> paths, so the pre-existing onNavigate calls land correctly.
const PUBLIC_PATHS = {
  'unified-login': '/login',
  'worker-login': '/login',
  'farmer-login': '/login',
  'supervisor-login': '/login',
  'super-admin-login': '/login/super-admin',
  'admin-login': '/login/admin',
  'admin3-login': '/login/admin3',
  'operations-admin-login': '/login/ops',
  'technical-admin-login': '/login/tech',
  'verification-admin-login': '/login/verification',
  'admin-role-select': '/admin-role-select',
  'register': '/register',
  'role-select': '/login',
  'getting-started': '/getting-started',
  'forgot-password': '/forgot-password',
  'dashboard': '/login',
  'worker-dashboard': '/worker/dashboard',
  'farmer-dashboard': '/farmer/dashboard',
  'supervisor-dashboard': '/supervisor/dashboard',
  'admin-dashboard': '/admin/dashboard',
  'technical-dashboard': '/technical/dashboard',
  'operations-dashboard': '/operations/dashboard',
  'verification-dashboard': '/verification/dashboard',
};

function withNav(Page) {
  return function PublicPage() {
    const navigate = useNavigate();
    return <Page onNavigate={(view, payload) => navigate(PUBLIC_PATHS[view] || `/${view}`)} params={undefined} />;
  };
}

const SuperAdminLoginRoute = withNav(SuperAdminLogin);
const AdminLoginRoute = withNav(AdminLogin);
const Admin3LoginRoute = withNav(Admin3Login);
const OpsLoginRoute = withNav(OperationsAdminLogin);
const TechLoginRoute = withNav(TechnicalAdminLogin);
const VerifyLoginRoute = withNav(VerificationAdminLogin);
const RegisterRoute = withNav(Register);
const ForgotPasswordRoute = withNav(ForgotPassword);
const GettingStartedRoute = withNav(GettingStarted);
const AdminRoleSelectRoute = withNav(AdminRoleSelectPage);

// The old role-based login addresses all open the one login form.
const OLD_LOGIN_PATHS = [
  '/select-role', '/global', '/login/all', '/login/farmer', '/login/worker', '/login/supervisor',
  '/farmer-login', '/worker-login', '/supervisor-login',
];

export default [
  { path: '/login', element: <UnifiedLogin /> },
  ...OLD_LOGIN_PATHS.map((path) => ({ path, element: <Navigate to="/login" replace /> })),
  { path: '/login/super-admin', element: <SuperAdminLoginRoute /> },
  { path: '/login/admin', element: <AdminLoginRoute /> },
  { path: '/login/admin3', element: <Admin3LoginRoute /> },
  { path: '/login/ops', element: <OpsLoginRoute /> },
  { path: '/login/tech', element: <TechLoginRoute /> },
  { path: '/login/verification', element: <VerifyLoginRoute /> },
  { path: '/admin-role-select', element: <AdminRoleSelectRoute /> },
  { path: '/register', element: <RegisterRoute /> },
  { path: '/forgot-password', element: <ForgotPasswordRoute /> },
  { path: '/login/forgot', element: <ForgotPasswordRoute /> },
  { path: '/getting-started', element: <GettingStartedRoute /> },

  // Direct aliases matching original V0 directory paths
  { path: '/technical-admin-login', element: <TechLoginRoute /> },
  { path: '/verification-admin-login', element: <VerifyLoginRoute /> },
  { path: '/operations-admin-login', element: <OpsLoginRoute /> },
  { path: '/super-admin-login', element: <SuperAdminLoginRoute /> },
  { path: '/admin-login', element: <AdminLoginRoute /> },

  { path: '/auth/super-admin-login', element: <SuperAdminLoginRoute /> },
  { path: '/auth/operations-admin-login', element: <OpsLoginRoute /> },
  { path: '/auth/technical-admin-login', element: <TechLoginRoute /> },
  { path: '/auth/verification-admin-login', element: <VerifyLoginRoute /> },
  { path: '/auth/admin3-login', element: <Admin3LoginRoute /> },
];
