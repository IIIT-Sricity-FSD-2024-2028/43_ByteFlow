import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import TaskCard from '../../components/TaskCard/TaskCard';
import { useToast } from '../../components/feedback/ToastProvider';
import { useAuth } from '../../features/auth/useAuth';
import SubmitForReviewModal from '../../features/tasks/SubmitForReviewModal';
import { useWorkerTasks } from '../../features/tasks/hooks';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'in-progress', label: 'In progress' },
  { key: 'pending-review', label: 'Awaiting inspection' },
  { key: 'completed', label: 'Completed' },
];

export default function MySchedule() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { tasks, loading, error, reload } = useWorkerTasks(user?.id);
  const [filter, setFilter] = useState('all');
  const [reviewTask, setReviewTask] = useState(null);

  const visibleTasks = useMemo(
    () => (filter === 'all' ? tasks : tasks.filter((task) => task.status === filter)),
    [tasks, filter],
  );

  // "Done" asks the farmer to inspect; they approve it or send it back.
  function handleMarkComplete(taskId) {
    setReviewTask(tasks.find((task) => task.id === taskId) || null);
  }

  async function handleSubmitted() {
    setReviewTask(null);
    showToast('Inspection requested — your farmer will check the work');
    reload();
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
      <SubmitForReviewModal task={reviewTask} onClose={() => setReviewTask(null)} onSubmitted={handleSubmitted} />
    </div>
  );
}
