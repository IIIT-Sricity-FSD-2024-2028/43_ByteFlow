import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import TaskCard from '../../components/TaskCard/TaskCard';
import { useToast } from '../../components/feedback/ToastProvider';
import { useAuth } from '../../features/auth/useAuth';
import { setTaskStatus } from '../../features/tasks/api';
import { useWorkerTasks } from '../../features/tasks/hooks';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'in-progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
];

export default function MySchedule() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { tasks, loading, error, reload } = useWorkerTasks(user?.id);
  const [filter, setFilter] = useState('all');

  const visibleTasks = useMemo(
    () => (filter === 'all' ? tasks : tasks.filter((task) => task.status === filter)),
    [tasks, filter],
  );

  async function handleMarkComplete(taskId) {
    try {
      await setTaskStatus(taskId, 'completed');
      showToast('Task marked complete');
      reload();
    } catch (err) {
      showToast(err?.message || 'Could not update the task', 'error');
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <BackButton onClick={() => navigate('/worker/dashboard')} />
        <h1>My Schedule</h1>
      </div>

      <div className="card">
        <div className="filter-tabs">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`tab${filter === item.key ? ' active' : ''}`}
              onClick={() => setFilter(item.key)}
            >
              {item.label} ({item.key === 'all' ? tasks.length : tasks.filter((task) => task.status === item.key).length})
            </button>
          ))}
        </div>

        {error && <div className="error-banner">{error}</div>}
        {loading && <div className="loading-state">Loading your schedule…</div>}
        {!loading && visibleTasks.length === 0 && (
          <div className="empty-state">No tasks in this view.</div>
        )}

        <div className="tasks-list">
          {visibleTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onStartTask={(id) => navigate(`/worker/tasks/${id}`)}
              onMarkComplete={handleMarkComplete}
              onViewDetails={(id) => navigate(`/worker/tasks/${id}`)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
