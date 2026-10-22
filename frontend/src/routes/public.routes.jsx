import { useNavigate } from 'react-router-dom';

import WorkerLogin from '../pages/WorkerLogin/WorkerLogin';
import FarmerLogin from '../pages/FarmerLogin/FarmerLogin';
import SupervisorLogin from '../pages/SupervisorLogin/SupervisorLogin';
import SuperAdminLogin from '../pages/SuperAdminLogin/SuperAdminLogin';
import AdminLogin from '../pages/AdminLogin/AdminLogin';
import Admin3Login from '../pages/Admin3Login/Admin3Login';
import OperationsAdminLogin from '../pages/OperationsAdminLogin/OperationsAdminLogin';
import TechnicalAdminLogin from '../pages/TechnicalAdminLogin/TechnicalAdminLogin';
import VerificationAdminLogin from '../pages/VerificationAdminLogin/VerificationAdminLogin';
import UnifiedLogin from '../pages/UnifiedLogin/UnifiedLogin';
import RoleSelect from '../pages/RoleSelect/RoleSelect';
import Register from '../pages/Register/Register';
import GettingStarted from '../pages/GettingStarted/GettingStarted';
import AdminRoleSelectPage from '../pages/AdminRoleSelectPage';
import ForgotPassword from '../pages/ForgotPassword/ForgotPassword';

// Vanilla view keys -> paths, so the pre-existing onNavigate calls land correctly.
const PUBLIC_PATHS = {
  'unified-login': '/select-role',
  'worker-login': '/login/worker',
  'farmer-login': '/login/farmer',
  'supervisor-login': '/login/supervisor',
  'super-admin-login': '/login/super-admin',
  'admin-login': '/login/admin',
  'admin3-login': '/login/admin3',
  'operations-admin-login': '/login/ops',
  'technical-admin-login': '/login/tech',
  'verification-admin-login': '/login/verification',
  'admin-role-select': '/admin-role-select',
  'register': '/register',
  'role-select': '/select-role',
  'getting-started': '/getting-started',
  'forgot-password': '/forgot-password',
  'dashboard': '/select-role',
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

const WorkerLoginRoute = withNav(WorkerLogin);
const FarmerLoginRoute = withNav(FarmerLogin);
const SupervisorLoginRoute = withNav(SupervisorLogin);
const SuperAdminLoginRoute = withNav(SuperAdminLogin);
const AdminLoginRoute = withNav(AdminLogin);
const Admin3LoginRoute = withNav(Admin3Login);
const OpsLoginRoute = withNav(OperationsAdminLogin);
const TechLoginRoute = withNav(TechnicalAdminLogin);
const VerifyLoginRoute = withNav(VerificationAdminLogin);
const UnifiedLoginRoute = withNav(UnifiedLogin);
const RoleSelectRoute = withNav(RoleSelect);
const RegisterRoute = withNav(Register);
const ForgotPasswordRoute = withNav(ForgotPassword);
const GettingStartedRoute = withNav(GettingStarted);
const AdminRoleSelectRoute = withNav(AdminRoleSelectPage);

export default [
  { path: '/login/worker', element: <WorkerLoginRoute /> },
  { path: '/login/farmer', element: <FarmerLoginRoute /> },
  { path: '/login/supervisor', element: <SupervisorLoginRoute /> },
  { path: '/login/super-admin', element: <SuperAdminLoginRoute /> },
  { path: '/login/admin', element: <AdminLoginRoute /> },
  { path: '/login/admin3', element: <Admin3LoginRoute /> },
  { path: '/login/ops', element: <OpsLoginRoute /> },
  { path: '/login/tech', element: <TechLoginRoute /> },
  { path: '/login/verification', element: <VerifyLoginRoute /> },
  { path: '/login/all', element: <UnifiedLoginRoute /> },
  { path: '/select-role', element: <RoleSelectRoute /> },
  { path: '/admin-role-select', element: <AdminRoleSelectRoute /> },
  { path: '/register', element: <RegisterRoute /> },
  { path: '/forgot-password', element: <ForgotPasswordRoute /> },
  { path: '/login/forgot', element: <ForgotPasswordRoute /> },
  { path: '/getting-started', element: <GettingStartedRoute /> },

  // Direct aliases matching original V0 directory paths
  { path: '/farmer-login', element: <FarmerLoginRoute /> },
  { path: '/worker-login', element: <WorkerLoginRoute /> },
  { path: '/supervisor-login', element: <SupervisorLoginRoute /> },
  { path: '/technical-admin-login', element: <TechLoginRoute /> },
  { path: '/verification-admin-login', element: <VerifyLoginRoute /> },
  { path: '/operations-admin-login', element: <OpsLoginRoute /> },
  { path: '/super-admin-login', element: <SuperAdminLoginRoute /> },
  { path: '/admin-login', element: <AdminLoginRoute /> },
  { path: '/global', element: <RoleSelectRoute /> },

  { path: '/auth/super-admin-login', element: <SuperAdminLoginRoute /> },
  { path: '/auth/operations-admin-login', element: <OpsLoginRoute /> },
  { path: '/auth/technical-admin-login', element: <TechLoginRoute /> },
  { path: '/auth/verification-admin-login', element: <VerifyLoginRoute /> },
  { path: '/auth/admin3-login', element: <Admin3LoginRoute /> },
];
