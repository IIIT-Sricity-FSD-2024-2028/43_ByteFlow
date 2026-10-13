import { useState } from 'react';
import WorkerDashboard from './pages/WorkerDashboard/WorkerDashboard';
import ViewDetails from './pages/ViewDetails/ViewDetails';
import StartTask from './pages/StartTask/StartTask';
import UnifiedLogin from './pages/UnifiedLogin/UnifiedLogin';
import FarmerLogin from './pages/FarmerLogin/FarmerLogin';
import WorkerLogin from './pages/WorkerLogin/WorkerLogin';
import Register from './pages/Register/Register';
import SupervisorLogin from './pages/SupervisorLogin/SupervisorLogin';
import AdminLogin from './pages/AdminLogin/AdminLogin';
import Admin3Login from './pages/Admin3Login/Admin3Login';
import SuperAdminLogin from './pages/SuperAdminLogin/SuperAdminLogin';
import OperationsAdminLogin from './pages/OperationsAdminLogin/OperationsAdminLogin';
import TechnicalAdminLogin from './pages/TechnicalAdminLogin/TechnicalAdminLogin';
import VerificationAdminLogin from './pages/VerificationAdminLogin/VerificationAdminLogin';
import SupervisorDashboard from './pages/SupervisorDashboard/SupervisorDashboard';
import SupervisorHome from './pages/SupervisorHome/SupervisorHome';
import SupervisorAnalytics from './pages/SupervisorAnalytics/SupervisorAnalytics';
import SupervisorPlans from './pages/SupervisorPlans/SupervisorPlans';
import FarmerDetails from './pages/FarmerDetails/FarmerDetails';
import CropTimelines from './pages/CropTimelines/CropTimelines';
import SupervisorVerification from './pages/SupervisorVerification/SupervisorVerification';
import SupervisorSettings from './pages/SupervisorSettings/SupervisorSettings';
import InspectSupervisor from './pages/InspectSupervisor/InspectSupervisor';
import FindSupervisors from './pages/FindSupervisors/FindSupervisors';
import ChatWithSupervisor from './pages/ChatWithSupervisor/ChatWithSupervisor';
import GettingStarted from './pages/GettingStarted/GettingStarted';
import MySupervisionPlans from './pages/MySupervisionPlans/MySupervisionPlans';
import MySchedule from './pages/MySchedule/MySchedule';
import WorkerWages from './pages/WorkerWages/WorkerWages';
import ReportNewIssueWorker from './pages/ReportNewIssueWorker/ReportNewIssueWorker';
import AdminDashboard from './pages/AdminDashboard/AdminDashboard';
import WorkerAttendance from './pages/WorkerAttendance/WorkerAttendance';
import RoleSelect from './pages/RoleSelect/RoleSelect';
import ToastHost from './components/feedback/Toast';
import DialogHost from './components/feedback/Dialog';

// Navigation buttons for the header
export const NAV_BUTTONS = [
  { key: 'getting-started', label: 'Getting Started', icon: '📋', variant: 'primary' },
];

// Page registry: string keys → components. Later groups append their pages here.
export const PAGES = {
  dashboard: WorkerDashboard,
  'view-details': ViewDetails,
  'start-task': StartTask,
  'unified-login': UnifiedLogin,
  'farmer-login': FarmerLogin,
  'worker-login': WorkerLogin,
  register: Register,
  'supervisor-login': SupervisorLogin,
  'admin-login': AdminLogin,
  'admin3-login': Admin3Login,
  'super-admin-login': SuperAdminLogin,
  'operations-admin-login': OperationsAdminLogin,
  'technical-admin-login': TechnicalAdminLogin,
  'verification-admin-login': VerificationAdminLogin,
  'supervisor-dashboard': SupervisorDashboard,
  'supervisor-home': SupervisorHome,
  'supervisor-analytics': SupervisorAnalytics,
  'supervisor-plans': SupervisorPlans,
  'farmer-details': FarmerDetails,
  'crop-timelines': CropTimelines,
  'supervisor-verification': SupervisorVerification,
  'supervisor-settings': SupervisorSettings,
  'inspect-supervisor': InspectSupervisor,
  'find-supervisors': FindSupervisors,
  'chat-with-supervisor': ChatWithSupervisor,
  'getting-started': GettingStarted,
  'my-supervision-plans': MySupervisionPlans,
  'my-schedule': MySchedule,
  'worker-wages': WorkerWages,
  'report-new-issue-worker': ReportNewIssueWorker,
  'admin-dashboard': AdminDashboard,
  'worker-attendance': WorkerAttendance,
  'role-select': RoleSelect,
};

export function normalizeParams(params) {
  if (params === null || params === undefined) return {};
  if (typeof params === 'object') return params;
  return { taskId: params };
}

function readInitialPage() {
  if (typeof window === 'undefined') return 'dashboard';
  const q = new URLSearchParams(window.location.search).get('page');
  return q && PAGES[q] ? q : 'dashboard';
}

export default function App() {
  const [page, setPage] = useState(readInitialPage);
  const [params, setParams] = useState({});

  function navigate(view, nextParams = {}) {
    setPage(view);
    setParams(normalizeParams(nextParams));
  }

  const taskId = params.taskId ?? params.id ?? null;
  const goDashboard = () => navigate('dashboard');

  let content;
  if (page === 'view-details') {
    content = <ViewDetails taskId={taskId} onBack={goDashboard} />;
  } else if (page === 'start-task') {
    content = <StartTask taskId={taskId} onBack={goDashboard} />;
  } else {
    const Page = PAGES[page] || WorkerDashboard;
    content = <Page onNavigate={navigate} params={params} />;
  }

  return (
    <>
      {content}
      <ToastHost />
      <DialogHost />
    </>
  );
}
