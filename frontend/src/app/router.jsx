import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from '../routes/ProtectedRoute';
import RoleRoute from '../routes/RoleRoute';
import { ROLES } from '../routes/roles';
import WorkerDashboard from '../pages/Worker/WorkerDashboard';
import Placeholder from '../pages/Placeholder';
import workerRoutes from '../routes/worker.routes';
import farmerRoutes from '../routes/farmer.routes';
import supervisorRoutes from '../routes/supervisor.routes';
import adminRoutes from '../routes/admin.routes';
import publicRoutes from '../routes/public.routes';

const notFound = { path: '*', element: <Placeholder /> };

export default createBrowserRouter([
  { path: '/', element: <Navigate to="/getting-started" replace /> },
  ...publicRoutes,
  // Worker dashboard renders full-width without the app sidebar/header.
  {
    path: '/worker/dashboard',
    element: (
      <ProtectedRoute>
        <RoleRoute roles={[ROLES.WORKER]}>
          <WorkerDashboard />
        </RoleRoute>
      </ProtectedRoute>
    ),
  },
  {
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [...workerRoutes, ...farmerRoutes, ...supervisorRoutes, ...adminRoutes, notFound],
  },
]);
