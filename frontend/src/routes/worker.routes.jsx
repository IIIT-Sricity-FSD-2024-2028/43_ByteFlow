import RoleRoute from './RoleRoute';
import { ROLES } from './roles';
import WorkerDashboard from '../pages/Worker/WorkerDashboard';
import MySchedule from '../pages/Worker/MySchedule';
import TaskDetails from '../pages/Worker/TaskDetails';
import Attendance from '../pages/Worker/Attendance';
import Wages from '../pages/Worker/Wages';
import ReportIssue from '../pages/Worker/ReportIssue';
import MyIssues from '../pages/Worker/MyIssues';
import Requests from '../pages/Worker/Requests';
import FindFarmer from '../pages/Worker/FindFarmer';
import ApplyLeave from '../pages/Worker/ApplyLeave';
import WorkerSettings from '../pages/Worker/WorkerSettings';

const guard = (element) => <RoleRoute roles={[ROLES.WORKER]}>{element}</RoleRoute>;

export default [
  { path: '/worker/dashboard', element: guard(<WorkerDashboard />) },
  { path: '/worker/schedule', element: guard(<MySchedule />) },
  { path: '/worker/tasks/:taskId', element: guard(<TaskDetails />) },
  { path: '/worker/attendance', element: guard(<Attendance />) },
  { path: '/worker/leave', element: guard(<ApplyLeave />) },
  { path: '/worker/wages', element: guard(<Wages />) },
  { path: '/worker/issues', element: guard(<MyIssues />) },
  { path: '/worker/issues/new', element: guard(<ReportIssue />) },
  { path: '/worker/requests', element: guard(<Requests />) },
  { path: '/worker/find-farmer', element: guard(<FindFarmer />) },
  { path: '/worker/settings', element: guard(<WorkerSettings />) },
];
