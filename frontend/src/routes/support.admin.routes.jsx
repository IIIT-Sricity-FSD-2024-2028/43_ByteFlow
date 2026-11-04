import RoleRoute from './RoleRoute';
import { ROLES, ADMIN_ROLES } from './roles';
import SupportDashboard from '../pages/support/admin/SupportDashboard';
import SupportTicketQueue from '../pages/support/admin/SupportTicketQueue';
import SupportAgentManagement from '../pages/support/admin/SupportAgentManagement';
import SupportCategoryManagement from '../pages/support/admin/SupportCategoryManagement';
import SupportSlaSettings from '../pages/support/admin/SupportSlaSettings';
import SupportAnalytics from '../pages/support/admin/SupportAnalytics';
import SupportKnowledgeManagement from '../pages/support/admin/SupportKnowledgeManagement';

// Support management lives inside the existing superuser/admin console.
const guard = (element) => (
  <RoleRoute roles={[ROLES.SUPERUSER, ...ADMIN_ROLES, ROLES.VERIFICATION_ADMIN]}>{element}</RoleRoute>
);

export default [
  { path: '/admin/support', element: guard(<SupportDashboard />) },
  { path: '/admin/support/tickets', element: guard(<SupportTicketQueue />) },
  { path: '/admin/support/agents', element: guard(<SupportAgentManagement />) },
  { path: '/admin/support/categories', element: guard(<SupportCategoryManagement />) },
  { path: '/admin/support/sla', element: guard(<SupportSlaSettings />) },
  { path: '/admin/support/analytics', element: guard(<SupportAnalytics />) },
  { path: '/admin/support/kb', element: guard(<SupportKnowledgeManagement />) },
];
