import { useNavigate, useParams } from 'react-router-dom';
import RoleRoute from './RoleRoute';
import { ADMIN_ROLES, ROLES } from './roles';

import AdminDashboard from '../pages/AdminDashboard/AdminDashboard';

const VIEW_PATHS = {
  dashboard: '/admin/dashboard',
  'admin-dashboard': '/admin/dashboard',
  'admin-login': '/login/admin',
  'super-admin-login': '/login/super-admin',
};

function withAdminNav(Page) {
  return function AdminRoute() {
    const navigate = useNavigate();
    const params = useParams();
    return (
      <Page
        onBack={() => navigate('/admin/dashboard')}
        onNavigate={(view) => navigate(VIEW_PATHS[view] || `/admin/${view}`)}
        params={params}
      />
    );
  };
}

const RouteDashboard = withAdminNav(AdminDashboard);

const guard = (element) => <RoleRoute roles={[...ADMIN_ROLES, ROLES.SUPERUSER]}>{element}</RoleRoute>;

export default [{ path: '/admin/dashboard', element: guard(<RouteDashboard />) }];
