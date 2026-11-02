import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from '../routes/ProtectedRoute';
import Login from '../pages/Login/Login';
import Placeholder from '../pages/Placeholder';
import workerRoutes from '../routes/worker.routes';
import farmerRoutes from '../routes/farmer.routes';
import supervisorRoutes from '../routes/supervisor.routes';
import adminRoutes from '../routes/admin.routes';
import publicRoutes from '../routes/public.routes';
import careRoutes from '../routes/care.routes';
import supportAdminRoutes from '../routes/support.admin.routes';
import supportCustomerRoutes from '../routes/support.customer.routes';

const notFound = { path: '*', element: <Placeholder /> };

export default createBrowserRouter([
  { path: '/', element: <Navigate to="/getting-started" replace /> },
  { path: '/login', element: <Navigate to="/select-role" replace /> },
  ...publicRoutes,
  {
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      ...workerRoutes,
      ...farmerRoutes,
      ...supervisorRoutes,
      ...adminRoutes,
      ...careRoutes,
      ...supportAdminRoutes,
      ...supportCustomerRoutes,
      notFound,
    ],
  },
]);
