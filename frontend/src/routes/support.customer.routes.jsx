import RoleRoute from './RoleRoute';
import { ROLES } from './roles';
import SupportHome from '../pages/support/customer/SupportHome';
import CreateTicket from '../pages/support/customer/CreateTicket';
import MyTickets from '../pages/support/customer/MyTickets';
import TicketDetails from '../pages/support/customer/TicketDetails';
import KnowledgeBase from '../pages/support/customer/KnowledgeBase';
import KnowledgeArticle from '../pages/support/customer/KnowledgeArticle';

// "Help & Support" is the same product surface for farmers, workers and
// supervisors; only the URL prefix and the guard differ. Building the route
// table from one list keeps the three areas from drifting apart.
const CUSTOMER_AREAS = [
  { base: '/farmer', roles: [ROLES.FARMER] },
  { base: '/worker', roles: [ROLES.WORKER] },
  { base: '/supervisor', roles: [ROLES.SUPERVISOR] },
];

function routesFor({ base, roles }) {
  const guard = (element) => <RoleRoute roles={roles}>{element}</RoleRoute>;
  return [
    { path: `${base}/support`, element: guard(<SupportHome roleBase={base} />) },
    { path: `${base}/support/new`, element: guard(<CreateTicket roleBase={base} />) },
    { path: `${base}/support/tickets`, element: guard(<MyTickets roleBase={base} />) },
    { path: `${base}/support/tickets/:ticketId`, element: guard(<TicketDetails roleBase={base} />) },
    { path: `${base}/support/kb`, element: guard(<KnowledgeBase roleBase={base} />) },
    { path: `${base}/support/kb/:slug`, element: guard(<KnowledgeArticle roleBase={base} />) },
  ];
}

export default CUSTOMER_AREAS.flatMap(routesFor);
