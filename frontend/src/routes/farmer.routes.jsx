import { Navigate, useNavigate, useParams } from 'react-router-dom';
import RoleRoute from './RoleRoute';
import FarmerOnboardingGate from './FarmerOnboardingGate';
import { ROLES } from './roles';

// P1 (farmer core)
import FarmerDashboard from '../pages/FarmerDashboard/FarmerDashboard';
import CropPlanning from '../pages/farmer/CropPlanning/CropPlanning';
import CropTimeline from '../pages/farmer/CropTimeline/CropTimeline';
import FarmerCropPlans from '../pages/farmer/CropPlans/FarmerCropPlans';
import CropPlanWizard from '../pages/farmer/CropPlans/CropPlanWizard';
import FarmerPlanDetail from '../pages/farmer/CropPlans/FarmerPlanDetail';
import FinanceManagement from '../pages/farmer/FinanceManagement/FinanceManagement';
import NearbySupervisors from '../pages/FindSupervisors/NearbySupervisors';
import Issues from '../pages/farmer/Issues/Issues';
import RatingPage from '../pages/Ratings/RatingPage';

// P4 (farmer ops: resources, analytics, workforce, chat)
import ResourceManagement from '../pages/ResourceManagement/ResourceManagement';
import AddNewResource from '../pages/ResourceManagement/AddNewResource';
import EditResource from '../pages/ResourceManagement/EditResource';
import Fertilizers from '../pages/ResourceManagement/Fertilizers';
import Pesticides from '../pages/ResourceManagement/Pesticides';
import ReportAnalytics from '../pages/ReportAnalytics/ReportAnalytics';
import WarningsAlerts from '../pages/WarningsAlerts/WarningsAlerts';
import WarningsViewDetails from '../pages/WarningsAlerts/WarningsViewDetails';
import WarningsTakeAction from '../pages/WarningsAlerts/WarningsTakeAction';
import WorkerManagementFarmer from '../pages/WorkerManagementFarmer/WorkerManagementFarmer';
import AddWorker from '../pages/WorkerManagementFarmer/AddWorker';
import WorkerDetails from '../pages/WorkerManagementFarmer/WorkerDetails';
import ChatWithSupervisor from '../pages/ChatWithSupervisor/ChatWithSupervisor';
import ProfileSettingFarmer from '../pages/ProfileSettingFarmer/ProfileSettingFarmer';
import CompleteFarmerProfile from '../pages/farmer/CompleteFarmerProfile/CompleteFarmerProfile';
import MySupervisionPlans from '../pages/MySupervisionPlans/MySupervisionPlans';
import SubscribePlan from '../pages/farmer/SubscribePlan/SubscribePlan';
import FarmerPayment from '../pages/farmer/Payment/FarmerPayment';
import FarmerInspections from '../pages/farmer/Inspections/Inspections';

// Vanilla view keys -> React paths. Unknown keys fall through to /farmer/<key>,
// which renders the "not migrated yet" placeholder instead of a blank screen.
const VIEW_PATHS = {
  dashboard: '/farmer/dashboard',
  'farmer-dashboard': '/farmer/dashboard',
  attendance: '/farmer/workers?section=attendance',
  crops: '/farmer/crops',
  'crop-planning': '/farmer/crops',
  'crop-timeline': '/farmer/crop-timeline',
  'crop-plans': '/farmer/crop-plans',
  finance: '/farmer/finance',
  wages: '/farmer/workers?section=wages',
  'farmer-wages-management': '/farmer/workers',
  'report-analytics': '/farmer/report-analytics',
  'find-supervisor': '/farmer/supervisors',
  'farmer-supervisors': '/farmer/supervisors',
  'farmer-supervisor': '/farmer/supervisors',
  'find-supervisors': '/farmer/supervisors',
  'choose-supervisor': '/farmer/supervisors',
  supervisors: '/farmer/supervisors',
  issues: '/farmer/issues',
  tasks: '/farmer/workers?section=tasks',
  login: '/login',
  'resource-management': '/farmer/resources',
  'add-new-resource': '/farmer/resources/new',
  fertilizers: '/farmer/fertilizers',
  pesticides: '/farmer/pesticides',
  'warnings-alerts': '/farmer/warnings',
  'warnings-view-details': '/farmer/warnings/view-details',
  'warnings-take-action': '/farmer/warnings/take-action',
  'worker-management-farmer': '/farmer/workers',
  'add-worker': '/farmer/workers/add',
  'chat-with-supervisor': '/farmer/chat',
  'my-supervision-plans': '/farmer/my-plans',
  'my-plans': '/farmer/my-plans',
  'subscribe-plan': '/farmer/subscribe',
  'select-subscription': '/farmer/subscribe',
  subscribe: '/farmer/subscribe',
  payment: '/farmer/payment',
  'farmer-payment': '/farmer/payment',
  'complete-profile': '/farmer/complete-profile',
  'complete-farmer-profile': '/farmer/complete-profile',
  inspections: '/farmer/inspections',
  'farmer-login': '/login',
  settings: '/farmer/settings',
  'profile-setting-farmer': '/farmer/settings',
};

function makeNavigator(navigate) {
  return (view, payload) => {
    if (view === 'edit-resource' && payload?.resourceId) {
      navigate(`/farmer/resources/${payload.resourceId}/edit`);
      return;
    }
    if ((view === 'subscribe-plan' || view === 'select-subscription') && payload?.supervisorId) {
      navigate(`/farmer/subscribe?supervisorId=${payload.supervisorId}`);
      return;
    }
    if (view === 'chat-with-supervisor') {
      navigate('/farmer/chat');
      return;
    }
    if (view === 'view-worker' && payload) {
      navigate(`/farmer/workers/${payload}`);
      return;
    }
    if (view === 'warnings-view-details' && payload != null) {
      navigate(`/farmer/warnings/view-details/${payload}`);
      return;
    }
    if (view === 'warnings-take-action' && payload != null) {
      navigate(`/farmer/warnings/take-action/${payload}`);
      return;
    }
    navigate(VIEW_PATHS[view] || `/farmer/${view}`);
  };
}

function withFarmerNav(Page, paramProp) {
  return function FarmerRoute() {
    const navigate = useNavigate();
    const params = useParams();
    return (
      <Page
        onBack={() => navigate('/farmer/dashboard')}
        onNavigate={makeNavigator(navigate)}
        {...(paramProp ? { [paramProp]: params[paramProp] } : {})}
      />
    );
  };
}

const FarmDashboard = withFarmerNav(FarmerDashboard);
const FarmCrops = withFarmerNav(CropPlanning);
const FarmCropTimeline = withFarmerNav(CropTimeline);
const FarmFinance = withFarmerNav(FinanceManagement);
const FarmNearbySupervisors = withFarmerNav(NearbySupervisors);
const FarmIssues = withFarmerNav(Issues);
const FarmResources = withFarmerNav(ResourceManagement);
const FarmAddResource = withFarmerNav(AddNewResource);
const FarmEditResource = withFarmerNav(EditResource, 'resourceId');
const FarmFertilizers = withFarmerNav(Fertilizers);
const FarmPesticides = withFarmerNav(Pesticides);
const FarmAnalytics = withFarmerNav(ReportAnalytics);
const FarmWarnings = withFarmerNav(WarningsAlerts);
const FarmWarningsViewDetails = withFarmerNav(WarningsViewDetails, 'warningId');
const FarmWarningsTakeAction = withFarmerNav(WarningsTakeAction, 'warningId');
const FarmWorkers = withFarmerNav(WorkerManagementFarmer);
const FarmAddWorker = withFarmerNav(AddWorker);
const FarmWorkerDetails = withFarmerNav(WorkerDetails, 'workerId');
const FarmChat = withFarmerNav(ChatWithSupervisor);
const FarmSettings = withFarmerNav(ProfileSettingFarmer);
const FarmMyPlans = withFarmerNav(MySupervisionPlans);
const FarmSubscribe = withFarmerNav(SubscribePlan);
const FarmPayment = withFarmerNav(FarmerPayment);
const FarmCompleteProfile = withFarmerNav(CompleteFarmerProfile);
const FarmInspections = withFarmerNav(FarmerInspections);

const guard = (element) => <RoleRoute roles={[ROLES.FARMER]}>{element}</RoleRoute>;

// The plan/request step needs a confirmed farm position (discovery is measured
// from it) and a supervisor picked from the nearby list. Direct URL entry is
// redirected to the missing step instead of reaching a form the API will refuse.
const subscribeGuard = (element) =>
  guard(
    <FarmerOnboardingGate requireSupervisor>
      {element}
    </FarmerOnboardingGate>,
  );

// Crop planning and task scheduling only work after the supervisor accepted and
// the plan is paid (the API enforces it too). A locked farmer is sent to the
// step they are missing instead of a form that cannot succeed.
const unlockedGuard = (element) =>
  guard(
    <FarmerOnboardingGate requireUnlocked>
      {element}
    </FarmerOnboardingGate>,
  );

export default [
  { path: '/farmer/dashboard', element: guard(<FarmDashboard />) },
  { path: '/farmer/attendance', element: guard(<Navigate to="/farmer/workers?section=attendance" replace />) },
  { path: '/farmer/crops', element: guard(<FarmCrops />) },
  { path: '/farmer/crop-planning', element: guard(<FarmCrops />) },
  { path: '/crop-planning', element: guard(<FarmCrops />) },
  { path: '/farmer/crop-timeline', element: guard(<FarmCropTimeline />) },
  { path: '/farmer/crop-plans', element: unlockedGuard(<FarmerCropPlans />) },
  { path: '/farmer/crop-plans/new', element: unlockedGuard(<CropPlanWizard />) },
  { path: '/farmer/crop-plans/:planId', element: unlockedGuard(<FarmerPlanDetail />) },
  { path: '/farmer/crop-plans/:planId/edit', element: unlockedGuard(<CropPlanWizard />) },
  { path: '/farmer/finance', element: guard(<FarmFinance />) },
  // Nearby discovery: configured radius from the SAVED farm location. The
  // legacy directory pages bypassed the radius and coordinates entirely, so
  // every old URL now lands on the radius-enforced page.
  { path: '/farmer/supervisors', element: guard(<FarmNearbySupervisors />) },
  { path: '/farmer/find-supervisors', element: guard(<FarmNearbySupervisors />) },
  { path: '/farmer/find-supervisor', element: <Navigate to="/farmer/supervisors" replace /> },
  { path: '/farmer/choose-supervisor', element: <Navigate to="/farmer/supervisors" replace /> },
  { path: '/farmer/find-supervisors/index.html', element: <Navigate to="/farmer/supervisors" replace /> },
  { path: '/find-supervisors', element: <Navigate to="/farmer/supervisors" replace /> },
  { path: '/find-supervisors/index.html', element: <Navigate to="/farmer/supervisors" replace /> },
  { path: '/farmer/issues', element: guard(<FarmIssues />) },
  { path: '/farmer/tasks', element: guard(<Navigate to="/farmer/workers?section=tasks" replace />) },
  { path: '/farmer/resources', element: guard(<FarmResources />) },
  { path: '/farmer/resources/new', element: guard(<FarmAddResource />) },
  { path: '/farmer/resources/:resourceId/edit', element: guard(<FarmEditResource />) },
  { path: '/farmer/fertilizers', element: guard(<FarmFertilizers />) },
  { path: '/farmer/pesticides', element: guard(<FarmPesticides />) },
  { path: '/farmer/analytics', element: guard(<FarmAnalytics />) },
  { path: '/farmer/report-analytics', element: guard(<FarmAnalytics />) },
  { path: '/farmer/warnings', element: guard(<FarmWarnings />) },
  { path: '/farmer/warnings/view-details/:warningId', element: guard(<FarmWarningsViewDetails />) },
  { path: '/farmer/warnings/take-action/:warningId', element: guard(<FarmWarningsTakeAction />) },

  { path: '/farmer/workers', element: guard(<FarmWorkers />) },
  { path: '/farmer/wages', element: guard(<FarmWorkers />) },
  { path: '/farmer/worker-management-farmer', element: guard(<FarmWorkers />) },
  { path: '/farmer/wages-management', element: guard(<FarmWorkers />) },
  { path: '/farmer-wages-management', element: guard(<FarmWorkers />) },
  { path: '/farmer-wages-management/index.html', element: guard(<FarmWorkers />) },
  { path: '/farmer/workers/add', element: guard(<FarmAddWorker />) },
  { path: '/farmer/workers/:workerId', element: guard(<FarmWorkerDetails />) },
  { path: '/farmer/chat', element: guard(<FarmChat />) },
  { path: '/farmer/settings', element: guard(<FarmSettings />) },
  // Farmer supervision plans / payment-gating page (was mis-mounted under the
  // supervisor role where its farmer-only endpoints return 403).
  { path: '/farmer/my-plans', element: guard(<FarmMyPlans />) },
  { path: '/farmer/subscribe', element: subscribeGuard(<FarmSubscribe />) },
  { path: '/farmer/select-subscription', element: subscribeGuard(<FarmSubscribe />) },
  { path: '/farmer/select-subscription/index.html', element: subscribeGuard(<FarmSubscribe />) },
  { path: '/select-subscription', element: subscribeGuard(<FarmSubscribe />) },
  { path: '/select-subscription/index.html', element: subscribeGuard(<FarmSubscribe />) },
  { path: '/farmer/payment', element: guard(<FarmPayment />) },
  { path: '/farmer-payment', element: guard(<FarmPayment />) },
  { path: '/farmer-payment/index.html', element: guard(<FarmPayment />) },
  { path: '/farmer/complete-profile', element: guard(<FarmCompleteProfile />) },
  { path: '/complete-farmer-profile', element: guard(<FarmCompleteProfile />) },
  { path: '/complete-farmer-profile/index.html', element: guard(<FarmCompleteProfile />) },
  { path: '/farmer/inspections', element: guard(<FarmInspections />) },
  { path: '/farmer/ratings', element: guard(<RatingPage />) },
];
