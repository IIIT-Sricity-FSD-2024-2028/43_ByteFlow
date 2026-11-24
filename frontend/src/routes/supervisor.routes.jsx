import { useMemo } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import RoleRoute from './RoleRoute';
import { ROLES } from './roles';

import SupervisorDashboard from '../pages/SupervisorDashboard/SupervisorDashboard';
import SupervisorHome from '../pages/SupervisorHome/SupervisorHome';
import SupervisorAnalytics from '../pages/SupervisorAnalytics/SupervisorAnalytics';
import SupervisorPlans from '../pages/SupervisorPlans/SupervisorPlans';
import SupervisorSettings from '../pages/SupervisorSettings/SupervisorSettings';
import SupervisorVerification from '../pages/SupervisorVerification/SupervisorVerification';
import InspectSupervisor from '../pages/InspectSupervisor/InspectSupervisor';
import FarmerDetails from '../pages/FarmerDetails/FarmerDetails';
import SupervisorWeatherAlerts from '../pages/SupervisorWeatherAlerts/SupervisorWeatherAlerts';
import CropTimelines from '../pages/CropTimelines/CropTimelines';
import SupervisorCropPlans from '../pages/supervisor/CropPlans/SupervisorCropPlans';
import SupervisorPlanDetail from '../pages/supervisor/CropPlans/SupervisorPlanDetail';
import MySchedule from '../pages/MySchedule/MySchedule';
import WorkerAttendance from '../pages/WorkerAttendance/WorkerAttendance';
import WorkerWages from '../pages/WorkerWages/WorkerWages';
import ChatWithSupervisor from '../pages/ChatWithSupervisor/ChatWithSupervisor';
import Issues from '../pages/farmer/Issues/Issues';
import SupervisorPaymentProofs from '../pages/SupervisorPaymentProofs/SupervisorPaymentProofs';
import RatingPage from '../pages/Ratings/RatingPage';

const VIEW_PATHS = {
  dashboard: '/supervisor/dashboard',
  'farmer-dashboard': '/supervisor/dashboard', // shared ChatWithSupervisor "back" target
  'supervisor-dashboard': '/supervisor/dashboard',
  'supervisor-home': '/supervisor/home',
  'supervisor-analytics': '/supervisor/analytics',
  'supervisor-plans': '/supervisor/plans',
  'payment-proofs': '/supervisor/payment-proofs',
  'supervisor-settings': '/supervisor/settings',
  'supervisor-verification': '/supervisor/verification',
  'inspect-supervisor': '/supervisor/inspections',
  'farmer-details': '/supervisor/farmer-details',
  'weather-alerts': '/supervisor/weather-alerts',
  'crop-timelines': '/supervisor/crop-timelines',
  'crop-plans': '/supervisor/crop-plans',
  'chat-with-supervisor': '/supervisor/chat',
  'my-schedule': '/supervisor/my-schedule',
  'worker-attendance': '/supervisor/worker-attendance',
  'worker-wages': '/supervisor/worker-wages',
  'issues': '/supervisor/issues',
  'supervisor-login': '/login',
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
const RoutePaymentProofs = withSupervisorNav(SupervisorPaymentProofs);
const RouteSettings = withSupervisorNav(SupervisorSettings);
const RouteVerification = withSupervisorNav(SupervisorVerification);
const RouteInspections = withSupervisorNav(InspectSupervisor);
const RouteFarmerDetails = withSupervisorNav(FarmerDetails);
const RouteWeatherAlerts = withSupervisorNav(SupervisorWeatherAlerts);
const RouteCropTimelines = withSupervisorNav(CropTimelines);
const RouteMySchedule = withSupervisorNav(MySchedule);
const RouteWorkerAttendance = withSupervisorNav(WorkerAttendance);
const RouteWorkerWages = withSupervisorNav(WorkerWages);
const RouteChat = withSupervisorNav(ChatWithSupervisor);
const RouteIssues = withSupervisorNav(Issues);
const RouteReportIssue = withSupervisorNav(function ReportIssuePage(props) {
  return <Issues {...props} initialCreateOpen />;
});


const guard = (element) => <RoleRoute roles={[ROLES.SUPERVISOR]}>{element}</RoleRoute>;

export default [
  // The farmer-side FindSupervisors page previously mis-mounted here was unmounted;
  // keep deep links alive by landing on the supervisor dashboard instead.
  { path: '/supervisor/find-supervisors', element: <Navigate to="/supervisor/dashboard" replace /> },
  { path: '/supervisor/dashboard', element: guard(<RouteDashboard />) },
  { path: '/supervisor/home', element: guard(<RouteHome />) },
  { path: '/supervisor/analytics', element: guard(<RouteAnalytics />) },
  { path: '/supervisor/plans', element: guard(<RoutePlans />) },
  { path: '/supervisor/payment-proofs', element: guard(<RoutePaymentProofs />) },
  { path: '/supervisor/settings', element: guard(<RouteSettings />) },
  { path: '/supervisor/verification', element: guard(<RouteVerification />) },
  { path: '/supervisor/inspections', element: guard(<RouteInspections />) },
  { path: '/supervisor/farmer-details', element: guard(<RouteFarmerDetails />) },
  { path: '/supervisor/weather-alerts', element: guard(<RouteWeatherAlerts />) },
  { path: '/supervisor/crop-timelines', element: guard(<RouteCropTimelines />) },
  { path: '/supervisor/crop-plans', element: guard(<SupervisorCropPlans />) },
  { path: '/supervisor/crop-plans/:planId', element: guard(<SupervisorPlanDetail />) },
  { path: '/supervisor/my-schedule', element: guard(<RouteMySchedule />) },
  { path: '/supervisor/worker-attendance', element: guard(<RouteWorkerAttendance />) },
  { path: '/supervisor/worker-wages', element: guard(<RouteWorkerWages />) },
  { path: '/supervisor/issues', element: guard(<RouteIssues />) },
  { path: '/supervisor/report-issue', element: guard(<RouteReportIssue />) },
  { path: '/supervisor/chat', element: guard(<RouteChat />) },
  { path: '/supervisor/ratings', element: guard(<RatingPage />) },
];
