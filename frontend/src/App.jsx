import { useEffect, useState } from 'react';
import ViewDetails from './pages/ViewDetails/ViewDetails';
import StartTask from './pages/StartTask/StartTask';
import FarmerDashboard from './pages/FarmerDashboard/FarmerDashboard';
import WorkerManagementFarmer from './pages/WorkerManagementFarmer/WorkerManagementFarmer';
import AddWorker from './pages/WorkerManagementFarmer/AddWorker';
import ChatWithSupervisor from './pages/ChatWithSupervisor/ChatWithSupervisor';
import ProfileSettingFarmer from './pages/ProfileSettingFarmer/ProfileSettingFarmer';
import WarningsAlerts from './pages/WarningsAlerts/WarningsAlerts';
import WarningsViewDetails from './pages/WarningsAlerts/WarningsViewDetails.jsx';
import WarningsTakeAction from './pages/WarningsAlerts/WarningsTakeAction.jsx';
import ReportAnalytics from './pages/ReportAnalytics/ReportAnalytics';

import ResourceManagement from './pages/ResourceManagement/ResourceManagement';
import AddNewResource from './pages/ResourceManagement/AddNewResource';
import EditResource from './pages/ResourceManagement/EditResource';
import Fertilizers from './pages/ResourceManagement/Fertilizers';
import Pesticides from './pages/ResourceManagement/Pesticides';

function getInitialPage() {
  const path = window.location.pathname.toLowerCase();
  const search = new URLSearchParams(window.location.search);
  const hash = window.location.hash.toLowerCase();
  const role = (localStorage.getItem('userRole') || '').toLowerCase();

  if (
    path.includes('farmer') ||
    search.get('page') === 'farmer' ||
    search.get('page') === 'farmer-dashboard' ||
    search.get('view') === 'farmer' ||
    search.get('role') === 'farmer' ||
    hash.includes('farmer') ||
    role === 'farmer'
  ) {
    return 'farmer-dashboard';
  }

   return 'farmer-dashboard';
}

export default function App() {
  const [page, setPage] = useState(getInitialPage);
  const [taskId, setTaskId] = useState(null);

  useEffect(() => {
    function handleLocationChange() {
      setPage(getInitialPage());
    }
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  function navigate(view, id = null) {
    setPage(view);
    setTaskId(id);
  }

  if (page === 'farmer-dashboard' || page === 'farmer') {
    return <FarmerDashboard onNavigate={navigate} />;
  }

  if (page === 'worker-management-farmer') {
    return <WorkerManagementFarmer onNavigate={navigate} />;
  }

  if (page === 'view-details') {
    return <ViewDetails taskId={taskId} onBack={() => navigate('dashboard')} />;
  }

  if (page === 'start-task') {
    return <StartTask taskId={taskId} onBack={() => navigate('dashboard')} />;
  }

  if (page === 'add-worker') {
    return <AddWorker onNavigate={navigate} />;
  }

  if (page === 'chat-with-supervisor') {
    return <ChatWithSupervisor onNavigate={navigate} />;
  }

  if (page === 'profile-setting-farmer') {
    return <ProfileSettingFarmer onNavigate={navigate} />;
  }

  if (page === 'warnings-alerts') {
    return <WarningsAlerts onNavigate={navigate} />;
  }

  if (page === 'warnings-view-details') {
    return <WarningsViewDetails onNavigate={navigate} warningId={taskId} />;
  }

  if (page === 'warnings-take-action') {
    return <WarningsTakeAction onNavigate={navigate} warningId={taskId} />;
  }

  if (page === 'report-analytics') {
    return <ReportAnalytics onNavigate={navigate} />;
  }

  

  if (page === 'resource-management') {
    return <ResourceManagement onNavigate={navigate} />;
  }

  if (page === 'add-new-resource') {
    return <AddNewResource onNavigate={navigate} />;
  }

  if (page === 'edit-resource') {
    return <EditResource onNavigate={navigate} resourceId={taskId} />;
  }

  if (page === 'fertilizers') {
    return <Fertilizers onNavigate={navigate} />;
  }

  if (page === 'pesticides') {
    return <Pesticides onNavigate={navigate} />;
  }

  return <FarmerDashboard onNavigate={navigate} />;
}
