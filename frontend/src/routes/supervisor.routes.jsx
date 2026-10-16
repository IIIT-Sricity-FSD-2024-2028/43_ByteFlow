import { Navigate, useNavigate, useParams } from 'react-router-dom';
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

function withSupervisorNav(Page) {
  return function SupervisorRoute() {
    const navigate = useNavigate();
    const params = useParams();
    return (
      <Page
        onBack={() => navigate('/supervisor/dashboard')}
        onNavigate={(view, payload) => navigate(VIEW_PATHS[view] || `/supervisor/${view}`)}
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

export default [
  // The farmer-side FindSupervisors page previously mis-mounted here was unmounted;
  // keep deep links alive by landing on the supervisor dashboard instead.
  { path: '/supervisor/find-supervisors', element: <Navigate to="/supervisor/dashboard" replace /> },
  { path: '/supervisor/dashboard', element: guard(<RouteDashboard />) },
  { path: '/supervisor/home', element: guard(<RouteHome />) },
  { path: '/supervisor/analytics', element: guard(<RouteAnalytics />) },
  { path: '/supervisor/plans', element: guard(<RoutePlans />) },
  { path: '/supervisor/settings', element: guard(<RouteSettings />) },
  { path: '/supervisor/verification', element: guard(<RouteVerification />) },
  { path: '/supervisor/inspections', element: guard(<RouteInspections />) },
  { path: '/supervisor/farmer-details', element: guard(<RouteFarmerDetails />) },
  { path: '/supervisor/crop-timelines', element: guard(<RouteCropTimelines />) },
  { path: '/supervisor/my-schedule', element: guard(<RouteMySchedule />) },
  { path: '/supervisor/worker-attendance', element: guard(<RouteWorkerAttendance />) },
  { path: '/supervisor/worker-wages', element: guard(<RouteWorkerWages />) },
  { path: '/supervisor/report-issue', element: guard(<RouteReportIssue />) },
  { path: '/supervisor/issues', element: guard(<RouteIssues />) },
  { path: '/supervisor/chat', element: guard(<RouteChat />) },
];
