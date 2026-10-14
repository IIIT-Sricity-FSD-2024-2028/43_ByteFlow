import { useNavigate } from 'react-router-dom';
import RoleRoute from './RoleRoute';
import { ROLES } from './roles';
import FarmerDashboard from '../pages/farmer/FarmerDashboard/FarmerDashboard';
import Attendance from '../pages/farmer/Attendance/Attendance';
import CropPlanning from '../pages/farmer/CropPlanning/CropPlanning';
import CropTimeline from '../pages/farmer/CropTimeline/CropTimeline';
import FinanceManagement from '../pages/farmer/FinanceManagement/FinanceManagement';
import FindSupervisor from '../pages/farmer/FindSupervisor/FindSupervisor';
import Issues from '../pages/farmer/Issues/Issues';
import Tasks from '../pages/farmer/Tasks/Tasks';

// The farmer pages use view keys from the vanilla app ("dashboard", "crop-planning", ...).
const VIEW_PATHS = {
  dashboard: '/farmer/dashboard',
  attendance: '/farmer/attendance',
  'crop-planning': '/farmer/crops',
  'crop-timeline': '/farmer/crop-timeline',
  finance: '/farmer/finance',
  'find-supervisor': '/farmer/supervisors',
  issues: '/farmer/issues',
  tasks: '/farmer/tasks',
  login: '/login',
};

function withFarmerNav(Page) {
  return function FarmerRoute() {
    const navigate = useNavigate();
    return (
      <Page
        onBack={() => navigate('/farmer/dashboard')}
        onNavigate={(view) => navigate(VIEW_PATHS[view] || '/farmer/dashboard')}
      />
    );
  };
}

const FarmDashboard = withFarmerNav(FarmerDashboard);
const FarmAttendance = withFarmerNav(Attendance);
const FarmCrops = withFarmerNav(CropPlanning);
const FarmCropTimeline = withFarmerNav(CropTimeline);
const FarmFinance = withFarmerNav(FinanceManagement);
const FarmSupervisors = withFarmerNav(FindSupervisor);
const FarmIssues = withFarmerNav(Issues);
const FarmTasks = withFarmerNav(Tasks);

const guard = (element) => <RoleRoute roles={[ROLES.FARMER]}>{element}</RoleRoute>;

export default [
  { path: '/farmer/dashboard', element: guard(<FarmDashboard />) },
  { path: '/farmer/attendance', element: guard(<FarmAttendance />) },
  { path: '/farmer/crops', element: guard(<FarmCrops />) },
  { path: '/farmer/crop-timeline', element: guard(<FarmCropTimeline />) },
  { path: '/farmer/finance', element: guard(<FarmFinance />) },
  { path: '/farmer/supervisors', element: guard(<FarmSupervisors />) },
  { path: '/farmer/issues', element: guard(<FarmIssues />) },
  { path: '/farmer/tasks', element: guard(<FarmTasks />) },
];
