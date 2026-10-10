import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import GettingStartedPage from './pages/GettingStartedPage';
import AdminRoleSelectPage from './pages/AdminRoleSelectPage';
import TechnicalAdminLogin from './pages/auth/TechnicalAdminLogin';
import VerificationAdminLogin from './pages/auth/VerificationAdminLogin';
import OperationsAdminLogin from './pages/auth/OperationsAdminLogin';
import SuperAdminLogin from './pages/auth/SuperAdminLogin';
import Admin3Login from './pages/auth/Admin3Login';
import './styles/global.css';

function PublicRoute({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: string[] }) {
  // In a real app, you'd check auth context here
  // For now, we'll allow all access
  return <>{children}</>;
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <div className="app">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<PublicRoute><GettingStartedPage /></PublicRoute>} />
              <Route path="/auth/admin-role-select" element={<PublicRoute><AdminRoleSelectPage /></PublicRoute>} />
              <Route path="/auth/technical-admin-login" element={<PublicRoute><TechnicalAdminLogin /></PublicRoute>} />
              <Route path="/auth/verification-admin-login" element={<PublicRoute><VerificationAdminLogin /></PublicRoute>} />
              <Route path="/auth/operations-admin-login" element={<PublicRoute><OperationsAdminLogin /></PublicRoute>} />
              <Route path="/auth/super-admin-login" element={<PublicRoute><SuperAdminLogin /></PublicRoute>} />
              <Route path="/auth/admin3-login" element={<PublicRoute><Admin3Login /></PublicRoute>} />

              {/* Protected Routes - Dashboards (to be implemented) */}
              <Route path="/dashboard/technical-admin/*" element={<ProtectedRoute allowedRoles={['TechnicalAdmin']}><div>Technical Admin Dashboard - Coming Soon</div></ProtectedRoute>} />
              <Route path="/dashboard/verification-admin/*" element={<ProtectedRoute allowedRoles={['SupervisorVerificationAdmin']}><div>Verification Admin Dashboard - Coming Soon</div></ProtectedRoute>} />
              <Route path="/dashboard/operations-admin/*" element={<ProtectedRoute allowedRoles={['OperationsAdmin']}><div>Operations Admin Dashboard - Coming Soon</div></ProtectedRoute>} />
              <Route path="/dashboard/super-admin/*" element={<ProtectedRoute allowedRoles={['Superuser']}><div>Super Admin Dashboard - Coming Soon</div></ProtectedRoute>} />
              <Route path="/dashboard/admin3/*" element={<ProtectedRoute allowedRoles={['Admin3']}><div>Admin3 Dashboard - Coming Soon</div></ProtectedRoute>} />

              {/* Redirect unknown routes to home */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;