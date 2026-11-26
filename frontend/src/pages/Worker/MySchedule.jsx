import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import TaskCard from '../../components/TaskCard/TaskCard';
import { useToast } from '../../components/feedback/ToastProvider';
import { useAuth } from '../../features/auth/useAuth';
import SubmitForReviewModal from '../../features/tasks/SubmitForReviewModal';
import { useWorkerTasks } from '../../features/tasks/hooks';
import './MySchedule.css';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'in-progress', label: 'In progress' },
  { key: 'pending-review', label: 'Awaiting inspection' },
  { key: 'completed', label: 'Completed' },
  { key: 'unfinished', label: 'Unfinished' },
];

const STATUS_DOTS = {
  all: '#2563eb',
  pending: '#f59e0b',
  'in-progress': '#0ea5e9',
  'pending-review': '#8b5cf6',
  completed: '#10b981',
  unfinished: '#dc2626',
};

function todayLabel() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function EmptyState({ filtered, filterLabel, onShowAll }) {
  return (
    <div className="schedule-empty" role="status">
      <span className="schedule-empty-icon" aria-hidden="true">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="17" rx="3" />
          <path d="M8 3v3M16 3v3M3 9h18" />
          <path d="M8.5 14.5l2.2 2.2 4.8-4.8" />
        </svg>
      </span>
      <h3>{filtered ? 'Nothing in this view' : 'No tasks assigned yet'}</h3>
      <p>
        {filtered
          ? `You don't have any ${filterLabel.toLowerCase()} tasks right now. Try another filter to see the rest of your schedule.`
          : 'When your farmer assigns work, it will show up here with everything you need to get started.'}
      </p>
      {filtered && (
        <button type="button" className="schedule-empty-action" onClick={onShowAll}>
          View all tasks
        </button>
      )}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="schedule-skeleton-card" aria-hidden="true">
      <span className="schedule-skeleton-line w-40" />
      <span className="schedule-skeleton-line w-90" />
      <span className="schedule-skeleton-line w-70" />
      <span className="schedule-skeleton-footer" />
    </div>
  );
}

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

  const counts = useMemo(() => {
    const next = { all: tasks.length };
    FILTERS.forEach((item) => {
      if (item.key !== 'all') next[item.key] = 0;
    });
    tasks.forEach((task) => {
      if (task.status in next) next[task.status] += 1;
    });
    return next;
  }, [tasks]);

  const activeFilter = FILTERS.find((item) => item.key === filter) || FILTERS[0];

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
    <div className="page worker-schedule-page">
      <header className="schedule-hero">
        <div className="schedule-hero-top">
          <BackButton onClick={() => navigate('/worker/dashboard')} />
          <span className="schedule-eyebrow">
            <span className="schedule-eyebrow-dot" aria-hidden="true" />
            Worker workspace
          </span>
        </div>

        <div className="schedule-hero-body">
          <div className="schedule-hero-title">
            <h1>My Schedule</h1>
            <p>Everything lined up for you today, in one clear place.</p>
          </div>
          <div className="schedule-hero-meta">
            <span className="schedule-hero-chip">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="17" rx="3" />
                <path d="M8 3v3M16 3v3M3 9h18" />
              </svg>
              {todayLabel()}
            </span>
            <span className="schedule-hero-chip schedule-hero-chip-count">
              <strong>{counts.all}</strong>
              {counts.all === 1 ? 'task' : 'tasks'}
            </span>
          </div>
        </div>
      </header>

      <section className="schedule-panel" aria-label="Your tasks">
        <div className="schedule-panel-head">
          <div>
            <h2>Your tasks</h2>
            <p className="schedule-panel-sub">
              Showing {visibleTasks.length} of {counts.all} {counts.all === 1 ? 'task' : 'tasks'}
            </p>
          </div>
        </div>

        <div className="filter-tabs schedule-tabs" role="group" aria-label="Filter tasks by status">
          {FILTERS.map((item) => {
            const isActive = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`tab schedule-tab${isActive ? ' active' : ''}`}
                style={{ '--schedule-dot': STATUS_DOTS[item.key] }}
                aria-pressed={isActive}
                onClick={() => setFilter(item.key)}
              >
                <span className="schedule-tab-dot" aria-hidden="true" />
                <span className="schedule-tab-label">{item.label}</span>
                <span className="schedule-tab-count">{counts[item.key]}</span>
              </button>
            );
          })}
        </div>

        {error && <div className="error-banner">{error}</div>}

        {loading && (
          <div className="schedule-skeleton-list" role="status" aria-label="Loading your schedule">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {!loading && visibleTasks.length === 0 && (
          <EmptyState
            filtered={counts.all > 0}
            filterLabel={activeFilter.label}
            onShowAll={() => setFilter('all')}
          />
        )}

        {!loading && visibleTasks.length > 0 && (
          <div className="tasks-list schedule-tasks">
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
        )}
      </section>
      <SubmitForReviewModal task={reviewTask} onClose={() => setReviewTask(null)} onSubmitted={handleSubmitted} />
    </div>
  );
}
