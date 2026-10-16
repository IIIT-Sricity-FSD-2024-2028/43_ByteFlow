import { useMemo } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import RoleRoute from './RoleRoute';
import SupervisorStatusRoute from './SupervisorStatusRoute';
import { ROLES } from './roles';

import SupervisorDashboard from '../pages/SupervisorDashboard/SupervisorDashboard';
import SupervisorHome from '../pages/SupervisorHome/SupervisorHome';
import SupervisorAnalytics from '../pages/SupervisorAnalytics/SupervisorAnalytics';
import SupervisorPlans from '../pages/SupervisorPlans/SupervisorPlans';
import SupervisorSettings from '../pages/SupervisorSettings/SupervisorSettings';
import SupervisorVerification from '../pages/SupervisorVerification/SupervisorVerification';
import InspectSupervisor from '../pages/InspectSupervisor/InspectSupervisor';
import FarmerDetails from '../pages/FarmerDetails/FarmerDetails';
import CropTimelines from '../pages/CropTimelines/CropTimelines';
import MySchedule from '../pages/MySchedule/MySchedule';
import WorkerAttendance from '../pages/WorkerAttendance/WorkerAttendance';
import WorkerWages from '../pages/WorkerWages/WorkerWages';
import ReportNewIssueWorker from '../pages/ReportNewIssueWorker/ReportNewIssueWorker';
import ChatWithSupervisor from '../pages/ChatWithSupervisor/ChatWithSupervisor';
import Issues from '../pages/farmer/Issues/Issues';

const VIEW_PATHS = {
  dashboard: '/supervisor/dashboard',
  'farmer-dashboard': '/supervisor/dashboard', // shared ChatWithSupervisor "back" target
  'supervisor-dashboard': '/supervisor/dashboard',
  'supervisor-home': '/supervisor/home',
  'supervisor-analytics': '/supervisor/analytics',
  'supervisor-plans': '/supervisor/plans',
  'supervisor-settings': '/supervisor/settings',
  'supervisor-verification': '/supervisor/verification',
  'inspect-supervisor': '/supervisor/inspections',
  'farmer-details': '/supervisor/farmer-details',
  'crop-timelines': '/supervisor/crop-timelines',
  'chat-with-supervisor': '/supervisor/chat',
  'my-schedule': '/supervisor/my-schedule',
  'worker-attendance': '/supervisor/worker-attendance',
  'worker-wages': '/supervisor/worker-wages',
  'report-issue': '/supervisor/report-issue',
  'issues': '/supervisor/issues',
  'supervisor-login': '/login/supervisor',
};

// Pages pass ids as a payload (e.g. { farm: 12 } for an inspection, { id } for
// farmer details). Carry it in the query string and hand it back as `params`;
// dropping it opened those pages with nothing selected.
function toQuery(payload) {
  if (!payload || typeof payload !== 'object') return '';
  const search = new URLSearchParams();
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

function withSupervisorNav(Page) {
  return function SupervisorRoute() {
    const navigate = useNavigate();
    const routeParams = useParams();
    const [searchParams] = useSearchParams();
    const query = searchParams.toString();
    // Memoised: pages re-run their data effects whenever `params` changes.
    const params = useMemo(
      () => ({ ...Object.fromEntries(new URLSearchParams(query)), ...routeParams }),
      [query, routeParams],
    );
    return (
      <Page
        onBack={() => navigate('/supervisor/dashboard')}
        onNavigate={(view, payload) => navigate(`${VIEW_PATHS[view] || `/supervisor/${view}`}${toQuery(payload)}`)}
        params={params}
      />
    );
  };
}

const RouteDashboard = withSupervisorNav(SupervisorDashboard);
const RouteHome = withSupervisorNav(SupervisorHome);
const RouteAnalytics = withSupervisorNav(SupervisorAnalytics);
const RoutePlans = withSupervisorNav(SupervisorPlans);
const RouteSettings = withSupervisorNav(SupervisorSettings);
const RouteVerification = withSupervisorNav(SupervisorVerification);
const RouteInspections = withSupervisorNav(InspectSupervisor);
const RouteFarmerDetails = withSupervisorNav(FarmerDetails);
const RouteCropTimelines = withSupervisorNav(CropTimelines);
const RouteMySchedule = withSupervisorNav(MySchedule);
const RouteWorkerAttendance = withSupervisorNav(WorkerAttendance);
const RouteWorkerWages = withSupervisorNav(WorkerWages);
const RouteReportIssue = withSupervisorNav(ReportNewIssueWorker);
const RouteChat = withSupervisorNav(ChatWithSupervisor);
const RouteIssues = withSupervisorNav(Issues);


const guard = (element) => <RoleRoute roles={[ROLES.SUPERVISOR]}>{element}</RoleRoute>;

// Supervisor pages other than the verification flow additionally require an
// admin-approved (verified) supervisor account; pending/rejected supervisors are
// redirected to /supervisor/verification by the guard.
const approvedGuard = (element) =>
  guard(<SupervisorStatusRoute>{element}</SupervisorStatusRoute>);

export default [
  // The farmer-side FindSupervisors page previously mis-mounted here was unmounted;
  // keep deep links alive by landing on the supervisor dashboard instead.
  { path: '/supervisor/find-supervisors', element: <Navigate to="/supervisor/dashboard" replace /> },
  { path: '/supervisor/dashboard', element: approvedGuard(<RouteDashboard />) },
  { path: '/supervisor/home', element: approvedGuard(<RouteHome />) },
  { path: '/supervisor/analytics', element: approvedGuard(<RouteAnalytics />) },
  { path: '/supervisor/plans', element: approvedGuard(<RoutePlans />) },
  { path: '/supervisor/settings', element: approvedGuard(<RouteSettings />) },
  // The verification page must stay reachable for unapproved supervisors —
  // it is where they submit, and later monitor, their application.
  { path: '/supervisor/verification', element: guard(<RouteVerification />) },
  { path: '/supervisor/inspections', element: approvedGuard(<RouteInspections />) },
  { path: '/supervisor/farmer-details', element: approvedGuard(<RouteFarmerDetails />) },
  { path: '/supervisor/crop-timelines', element: approvedGuard(<RouteCropTimelines />) },
  { path: '/supervisor/my-schedule', element: approvedGuard(<RouteMySchedule />) },
  { path: '/supervisor/worker-attendance', element: approvedGuard(<RouteWorkerAttendance />) },
  { path: '/supervisor/worker-wages', element: approvedGuard(<RouteWorkerWages />) },
  { path: '/supervisor/report-issue', element: approvedGuard(<RouteReportIssue />) },
  { path: '/supervisor/issues', element: approvedGuard(<RouteIssues />) },
  { path: '/supervisor/chat', element: approvedGuard(<RouteChat />) },
];
