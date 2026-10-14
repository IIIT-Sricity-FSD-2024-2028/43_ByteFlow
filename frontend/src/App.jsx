import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import AdminRoleSelectPage from './pages/AdminRoleSelectPage';
import TechnicalAdminLogin from './pages/auth/TechnicalAdminLogin';
import VerificationAdminLogin from './pages/auth/VerificationAdminLogin';
import OperationsAdminLogin from './pages/auth/OperationsAdminLogin';
import SuperAdminLogin from './pages/auth/SuperAdminLogin';
import Admin3Login from './pages/auth/Admin3Login';
import TechnicalAdminDashboard from './pages/admin/TechnicalAdminDashboard';
import VerificationAdminDashboard from './pages/admin/VerificationAdminDashboard';
import OperationsAdminDashboard from './pages/admin/OperationsAdminDashboard';
import SuperAdminDashboard from './pages/admin/SuperAdminDashboard';
import SuperAdminPaymentRecords from './pages/admin/SuperAdminPaymentRecords';
import SuperAdminTransactionDetails from './pages/admin/SuperAdminTransactionDetails';
import SuperAdminUsers from './pages/admin/SuperAdminUsers';
import SuperAdminAccounts from './pages/admin/SuperAdminAccounts';
import SuperAdminPermissions from './pages/admin/SuperAdminPermissions';
import SuperAdminAudit from './pages/admin/SuperAdminAudit';
import SuperAdminEscalations from './pages/admin/SuperAdminEscalations';
import UserManagement from './pages/admin/UserManagement';
import RolesPermissions from './pages/admin/RolesPermissions';
import AuditLogs from './pages/admin/AuditLogs';
import Admin3Dashboard from './pages/admin/Admin3Dashboard';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/admin-role-select" element={<AdminRoleSelectPage />} />

        <Route path="/auth/technical-admin-login" element={<TechnicalAdminLogin />} />
        <Route path="/auth/verification-admin-login" element={<VerificationAdminLogin />} />
        <Route path="/auth/operations-admin-login" element={<OperationsAdminLogin />} />
        <Route path="/auth/super-admin-login" element={<SuperAdminLogin />} />
        <Route path="/auth/admin3-login" element={<Admin3Login />} />

        <Route path="/admin/technical/*" element={<TechnicalAdminDashboard />} />
        <Route path="/admin/verification/*" element={<VerificationAdminDashboard />} />
        <Route path="/admin/operations/*" element={<OperationsAdminDashboard />} />
        <Route path="/admin/super/*" element={<SuperAdminDashboard />} />

        <Route path="/admin/super/payment-records" element={<SuperAdminPaymentRecords />} />
        <Route path="/admin/super/transaction-details" element={<SuperAdminTransactionDetails />} />
        <Route path="/admin/super/users" element={<SuperAdminUsers />} />
        <Route path="/admin/super/accounts" element={<SuperAdminAccounts />} />
        <Route path="/admin/super/permissions" element={<SuperAdminPermissions />} />
        <Route path="/admin/super/audit" element={<SuperAdminAudit />} />
        <Route path="/admin/super/escalations" element={<SuperAdminEscalations />} />

        <Route path="/user-management" element={<UserManagement />} />
        <Route path="/roles-permissions" element={<RolesPermissions />} />
        <Route path="/audit-logs" element={<AuditLogs />} />
        <Route path="/admin/admin3" element={<Admin3Dashboard />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
