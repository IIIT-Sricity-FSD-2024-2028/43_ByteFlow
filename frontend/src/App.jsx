import { useEffect, useState } from 'react';
import WorkerDashboard from './pages/WorkerDashboard/WorkerDashboard';
import ViewDetails from './pages/ViewDetails/ViewDetails';
import StartTask from './pages/StartTask/StartTask';
import FarmerDashboard from './pages/FarmerDashboard/FarmerDashboard';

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

  return 'dashboard';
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

  if (page === 'view-details') {
    return <ViewDetails taskId={taskId} onBack={() => navigate('dashboard')} />;
  }

  if (page === 'start-task') {
    return <StartTask taskId={taskId} onBack={() => navigate('dashboard')} />;
  }

  return <WorkerDashboard onNavigate={navigate} />;
}
