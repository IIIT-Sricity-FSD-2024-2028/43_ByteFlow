import { Navigate, useLocation } from 'react-router-dom';
import RoleRoute from './RoleRoute';
import { ROLES } from './roles';
import WorkerDashboard from '../pages/Worker/WorkerDashboard';
import MySchedule from '../pages/Worker/MySchedule';
import TaskDetails from '../pages/Worker/TaskDetails';
import Attendance from '../pages/Worker/Attendance';
import Wages from '../pages/Worker/Wages';
import Issues from '../pages/Worker/Issues';
import Requests from '../pages/Worker/Requests';
import FindFarmer from '../pages/Worker/FindFarmer';
import WorkerSettings from '../pages/Worker/WorkerSettings';
import RatingPage from '../pages/Ratings/RatingPage';

const guard = (element) => <RoleRoute roles={[ROLES.WORKER]}>{element}</RoleRoute>;

// Old standalone pages now live as tabs on the unified Attendance page.
function RedirectToLeaveTab() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.set('tab', 'leave');
  return <Navigate to={`/worker/attendance?${params.toString()}`} replace />;
}

// Old standalone pages now live as tabs on the unified Issues page.
function RedirectToNewIssueTab() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.set('tab', 'new');
  return <Navigate to={`/worker/issues?${params.toString()}`} replace />;
}

export default [
  { path: '/worker/dashboard', element: guard(<WorkerDashboard />) },
  { path: '/worker/schedule', element: guard(<MySchedule />) },
  { path: '/worker/tasks/:taskId', element: guard(<TaskDetails />) },
  { path: '/worker/attendance', element: guard(<Attendance />) },
  { path: '/worker/leave', element: guard(<RedirectToLeaveTab />) },
  { path: '/worker/wages', element: guard(<Wages />) },
  { path: '/worker/issues', element: guard(<Issues />) },
  { path: '/worker/issues/new', element: guard(<RedirectToNewIssueTab />) },
  { path: '/worker/requests', element: guard(<Requests />) },
  { path: '/worker/find-farmer', element: guard(<FindFarmer />) },
  { path: '/worker/settings', element: guard(<WorkerSettings />) },
  { path: '/worker/ratings', element: guard(<RatingPage />) },
];
