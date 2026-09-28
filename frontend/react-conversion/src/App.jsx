import { useState } from 'react';
import WorkerDashboard from './pages/WorkerDashboard/WorkerDashboard';
import ViewDetails from './pages/ViewDetails/ViewDetails';
import StartTask from './pages/StartTask/StartTask';

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [taskId, setTaskId] = useState(null);

  function navigate(view, id = null) {
    setPage(view);
    setTaskId(id);
  }

  if (page === 'view-details') {
    return <ViewDetails taskId={taskId} onBack={() => navigate('dashboard')} />;
  }

  if (page === 'start-task') {
    return <StartTask taskId={taskId} onBack={() => navigate('dashboard')} />;
  }

  return <WorkerDashboard onNavigate={navigate} />;
}
