import { useNavigate, useParams } from 'react-router-dom';
import RoleRoute from './RoleRoute';
import { ADMIN_ROLES, ROLES } from './roles';

// Super admin suite
import SuperAdminDashboard from '../pages/admin/SuperAdminDashboard';
import SuperAdminAccounts from '../pages/admin/SuperAdminAccounts';
import SuperAdminUsers from '../pages/admin/SuperAdminUsers';
import SuperAdminPermissions from '../pages/admin/SuperAdminPermissions';
import SuperAdminAudit from '../pages/admin/SuperAdminAudit';
import SuperAdminEscalations from '../pages/admin/SuperAdminEscalations';
import SuperAdminPaymentRecords from '../pages/admin/SuperAdminPaymentRecords';
import SuperAdminTransactionDetails from '../pages/admin/SuperAdminTransactionDetails';
import UserManagement from '../pages/admin/UserManagement';
import RolesPermissions from '../pages/admin/RolesPermissions';
import AuditLogs from '../pages/admin/AuditLogs';
import RatingConfiguration from '../pages/admin/RatingConfiguration';

// Role consoles
import OperationsAdminDashboard from '../pages/admin/OperationsAdminDashboard';
import TechnicalAdminDashboard from '../pages/admin/TechnicalAdminDashboard';
import VerificationAdminDashboard from '../pages/admin/VerificationAdminDashboard';
import Admin3Dashboard from '../pages/admin/Admin3Dashboard';
import AdminRoleSelectPage from '../pages/AdminRoleSelectPage';
import LandingPage from '../pages/LandingPage';

const SUPER_ADMIN = [...ADMIN_ROLES, ROLES.SUPERUSER];
const OPS = [ROLES.OPERATIONS_ADMIN, ROLES.SUPERUSER, ...ADMIN_ROLES];
const TECH = [ROLES.TECHNICAL_ADMIN, ROLES.SUPERUSER, ...ADMIN_ROLES];
const VERIFY = [ROLES.VERIFICATION_ADMIN, ROLES.SUPERUSER, ...ADMIN_ROLES];

const guard = (roles, element) => <RoleRoute roles={roles}>{element}</RoleRoute>;

export default [
  { path: '/admin/super', element: guard(SUPER_ADMIN, <SuperAdminDashboard />) },
  { path: '/admin/dashboard', element: guard(SUPER_ADMIN, <SuperAdminDashboard />) },
  { path: '/admin/super/accounts', element: guard(SUPER_ADMIN, <SuperAdminAccounts />) },
  { path: '/admin/super/users', element: guard(SUPER_ADMIN, <SuperAdminUsers />) },
  { path: '/admin/super/permissions', element: guard(SUPER_ADMIN, <SuperAdminPermissions />) },
  { path: '/admin/super/audit', element: guard(SUPER_ADMIN, <SuperAdminAudit />) },
  { path: '/admin/super/escalations', element: guard(SUPER_ADMIN, <SuperAdminEscalations />) },
  { path: '/admin/super/payment-records', element: guard(SUPER_ADMIN, <SuperAdminPaymentRecords />) },
  { path: '/admin/super/transaction-details', element: guard(SUPER_ADMIN, <SuperAdminTransactionDetails />) },
  { path: '/admin/super/ratings', element: guard(SUPER_ADMIN, <RatingConfiguration />) },
  { path: '/admin/users', element: guard(SUPER_ADMIN, <UserManagement />) },
  { path: '/admin/management', element: guard(SUPER_ADMIN, <UserManagement />) },
  { path: '/admin/roles-permissions', element: guard(SUPER_ADMIN, <RolesPermissions />) },
  { path: '/admin/audit-logs', element: guard(SUPER_ADMIN, <AuditLogs />) },
  { path: '/admin-role-select', element: guard(SUPER_ADMIN, <AdminRoleSelectPage />) },
  { path: '/landing', element: <LandingPage /> },

  { path: '/operations/dashboard', element: guard(OPS, <OperationsAdminDashboard />) },
  { path: '/technical/dashboard', element: guard(TECH, <TechnicalAdminDashboard />) },
  { path: '/verification/dashboard', element: guard(VERIFY, <VerificationAdminDashboard />) },
  { path: '/admin3/dashboard', element: guard([ROLES.ADMIN_3, ...ADMIN_ROLES, ROLES.SUPERUSER], <Admin3Dashboard />) },

  // Alias paths used by roleHome(), the dedicated console login pages and
  // legacy deep links. Without these the user landed on the "Not migrated yet"
  // placeholder (or bounced to /login) instead of the console dashboard.
  { path: '/ops/dashboard', element: guard(OPS, <OperationsAdminDashboard />) },
  { path: '/tech/dashboard', element: guard(TECH, <TechnicalAdminDashboard />) },
  { path: '/admin/operations', element: guard(OPS, <OperationsAdminDashboard />) },
  { path: '/admin/technical', element: guard(TECH, <TechnicalAdminDashboard />) },
  { path: '/admin/verification', element: guard(VERIFY, <VerificationAdminDashboard />) },
  { path: '/admin/admin3', element: guard([ROLES.ADMIN_3, ...ADMIN_ROLES, ROLES.SUPERUSER], <Admin3Dashboard />) },
];
