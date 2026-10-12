import React, { useState, useEffect } from 'react';

// Worker Portal Pages (Preserved from existing team implementation)
import WorkerDashboard from './pages/WorkerDashboard/WorkerDashboard';
import ViewDetails from './pages/ViewDetails/ViewDetails';
import StartTask from './pages/StartTask/StartTask';

// Farmer Portal Pages (Converted to React)
import FarmerDashboard from './pages/farmer/FarmerDashboard/FarmerDashboard';
import FindSupervisor from './pages/farmer/FindSupervisor/FindSupervisor';
import CropPlanning from './pages/farmer/CropPlanning/CropPlanning';
import CropTimeline from './pages/farmer/CropTimeline/CropTimeline';
import FinanceManagement from './pages/farmer/FinanceManagement/FinanceManagement';
import Tasks from './pages/farmer/Tasks/Tasks';
import Attendance from './pages/farmer/Attendance/Attendance';
import Issues from './pages/farmer/Issues/Issues';

export default function App() {
  // Determine initial portal & route
  const getInitialRoute = () => {
    const hash = window.location.hash.replace(/^#\/?/, '');
    if (hash) return hash;

    const storedRole = localStorage.getItem('userRole');
    if (storedRole === 'Farmer') return 'farmer/dashboard';
    if (storedRole === 'Worker') return 'worker/dashboard';

    // Default to farmer portal if testing farmer, or worker dashboard
    return 'farmer/dashboard';
  };

  const [route, setRoute] = useState(getInitialRoute);
  const [workerTaskId, setWorkerTaskId] = useState(null);

  // Sync route changes with window hash for browser back/forward & reload resilience
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '');
      if (hash) {
        setRoute(hash);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = (toRoute, params = {}) => {
    if (toRoute === 'view-details' || toRoute === 'worker/view-details') {
      setWorkerTaskId(params.id || 1);
      window.location.hash = '#/worker/view-details';
      setRoute('worker/view-details');
      return;
    }
    if (toRoute === 'start-task' || toRoute === 'worker/start-task') {
      setWorkerTaskId(params.id || 1);
      window.location.hash = '#/worker/start-task';
      setRoute('worker/start-task');
      return;
    }

    const fullRoute = toRoute.startsWith('farmer/') || toRoute.startsWith('worker/')
      ? toRoute
      : `farmer/${toRoute}`;

    window.location.hash = `#/${fullRoute}`;
    setRoute(fullRoute);
  };


  const isFarmerRoute = route.startsWith('farmer/') || route === 'farmer';

  // Render appropriate view
  const renderContent = () => {
    switch (route) {
      // ---- Farmer Portal Pages ----
      case 'farmer':
      case 'farmer/':
      case 'farmer/dashboard':
        return <FarmerDashboard onNavigate={(sub) => navigate(sub)} />;

      case 'farmer/find-supervisor':
        return (
          <FindSupervisor
            onBack={() => navigate('farmer/dashboard')}
            onNavigate={(sub) => navigate(sub)}
          />
        );

      case 'farmer/crop-planning':
        return (
          <CropPlanning
            onBack={() => navigate('farmer/dashboard')}
            onNavigate={(sub) => navigate(sub)}
          />
        );

      case 'farmer/crop-timeline':
        return (
          <CropTimeline
            onBack={() => navigate('farmer/dashboard')}
            onNavigate={(sub) => navigate(sub)}
          />
        );

      case 'farmer/finance':
        return (
          <FinanceManagement
            onBack={() => navigate('farmer/dashboard')}
            onNavigate={(sub) => navigate(sub)}
          />
        );

      case 'farmer/tasks':
        return (
          <Tasks
            onBack={() => navigate('farmer/dashboard')}
            onNavigate={(sub) => navigate(sub)}
          />
        );

      case 'farmer/attendance':
        return (
          <Attendance
            onBack={() => navigate('farmer/dashboard')}
            onNavigate={(sub) => navigate(sub)}
          />
        );

      case 'farmer/issues':
        return (
          <Issues
            onBack={() => navigate('farmer/dashboard')}
            onNavigate={(sub) => navigate(sub)}
          />
        );

      // ---- Worker Portal Pages (Preserved) ----
      case 'worker/view-details':
        return (
          <ViewDetails
            taskId={workerTaskId}
            onBack={() => navigate('worker/dashboard')}
          />
        );

      case 'worker/start-task':
        return (
          <StartTask
            taskId={workerTaskId}
            onBack={() => navigate('worker/dashboard')}
          />
        );

      case 'worker':
      case 'worker/dashboard':
      default:
        // Default fallback: if farmer subpage not found, go to farmer dashboard; if worker, WorkerDashboard
        if (isFarmerRoute) {
          return <FarmerDashboard onNavigate={(sub) => navigate(sub)} />;
        }
        return (
          <WorkerDashboard
            onNavigate={(view, id) => navigate(`worker/${view}`, { id })}
          />
        );
    }
  };

  return (
    <div className="byteflow-app">
      <main className="app-main">{renderContent()}</main>
    </div>
  );
}
