import RoleRoute from './RoleRoute';
import { ROLES } from './roles';
import AgentDashboard from '../pages/support/agent/AgentDashboard';
import AgentTicketQueue from '../pages/support/agent/AgentTicketQueue';
import AgentTicketDetails from '../pages/support/agent/AgentTicketDetails';
import AgentKnowledgeBase from '../pages/support/agent/AgentKnowledgeBase';
import AgentProfile from '../pages/support/agent/AgentProfile';

const guard = (element) => (
  <RoleRoute roles={[ROLES.CUSTOMER_CARE_AGENT, ROLES.SUPERUSER, ROLES.VERIFICATION_ADMIN]}>{element}</RoleRoute>
);

// Customer Care Agent workstation. Superuser may open it read/manage (the
// backend grants admins the same ticket scope), but agents never reach the
// superuser console because RoleRoute checks the role.
export default [
  { path: '/care/dashboard', element: guard(<AgentDashboard />) },
  { path: '/care/tickets', element: guard(<AgentTicketQueue scope="mine" />) },
  { path: '/care/tickets/unassigned', element: guard(<AgentTicketQueue scope="unassigned" />) },
  { path: '/care/tickets/:ticketId', element: guard(<AgentTicketDetails />) },
  { path: '/care/kb', element: guard(<AgentKnowledgeBase />) },
  { path: '/care/profile', element: guard(<AgentProfile />) },
];
