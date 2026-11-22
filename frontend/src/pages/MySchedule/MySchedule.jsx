/**
 * MySchedule — React port of frontend_V0/worker-dashboard/my-schedule/.
 * Loads the worker's tasks from the API (fallback to all tasks), renders
 * task cards with status/details, and supports View Details / Start Task /
 * Mark Complete actions plus socket + polling refresh.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getWorkerTasks, getTasks, updateTaskStatus } from '../../services/endpoints';
import { on, registerSocket } from '../../services/socket';
import { showToast } from '../../components/feedback/Toast';
import './MySchedule.css';
import { getSession } from '../../services/storage';

const statusLabels = {
  pending: 'Not Started',
  'in-progress': 'In Progress',
  in_progress: 'In Progress',
  completed: 'Completed',
};

function getStatusLabel(status) {
  return statusLabels[status] || status || 'Pending';
}

function getWorkerId() {
  return Number(getSession().userId);
}

export default function MySchedule({ onNavigate }) {
  const [tasks, setTasks] = useState(null); // null = loading
  const [currentDate, setCurrentDate] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  const loadTasks = useCallback(async () => {
    const workerId = getWorkerId();
    let list = [];
    try {
      if (workerId) list = await getWorkerTasks(workerId);
      if (!list || list.length === 0) list = await getTasks();
    } catch (error) {
      console.error('Failed to load tasks:', error);
      list = [];
    }
    setTasks(Array.isArray(list) ? list : []);
  }, []);

  useEffect(() => {
    setCurrentDate(
      new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    );
    loadTasks();

    const offTasks = on('tasks:change', loadTasks);
    registerSocket(getSession().role || 'Worker', getWorkerId());
    const pollId = setInterval(loadTasks, 10000);
    return () => {
      offTasks();
      clearInterval(pollId);
    };
  }, [loadTasks]);

  const markTaskComplete = useCallback(
    async (taskId) => {
      try {
        await updateTaskStatus(taskId, 'completed');
        showToast('Task marked as complete!', 'success');
        await loadTasks();
      } catch (error) {
        console.error('Failed to update task:', error);
        showToast('Failed to update task status', 'error');
      }
    },
    [loadTasks],
  );

  const taskCount = useMemo(() => (Array.isArray(tasks) ? tasks.length : 0), [tasks]);

  return (
    <div className="page worker-schedule-page">
      <header className="page-header">
        <button
          className="btn-back"
          onClick={() => onNavigate && onNavigate('dashboard')}
          aria-label="Go back"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="header-content">
          <h1>Today's Tasks</h1>
          <p className="subtitle">{taskCount} Tasks Assigned</p>
          <p className="date">{currentDate}</p>
        </div>
      </header>

      <main className="main-content">
        <div className="tasks-container">
          {tasks === null ? (
            <div className="loading">Loading tasks...</div>
          ) : tasks.length === 0 ? (
            <div className="no-tasks">No tasks assigned yet.</div>
          ) : (
            tasks.map((task, index) => {
              const status = task.status || 'pending';
              const isCompleted = status === 'completed';
              const isInProgress = status === 'in-progress' || status === 'in_progress';
              const priority = task.priority || 'medium';
              return (
                <div
                  key={task.id}
                  className={`task-card${isCompleted ? ' completed' : ''}`}
                  style={{ animationDelay: `${Math.min(index, 4) * 0.05}s` }}
                >
                  <div className="task-card-header">
                    <h2 className="task-title">{task.title || task.taskName || 'Untitled Task'}</h2>
                    <span className={`status-badge ${status}`}>{getStatusLabel(status)}</span>
                  </div>
                  <p className="task-desc">{task.description || task.shortDesc || ''}</p>

                  <div className="task-details">
                    {task.location ? (
                      <div className="detail-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        <span>{task.location}</span>
                      </div>
                    ) : null}
                    {task.distance ? (
                      <div className="detail-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        <span>{task.distance}</span>
                      </div>
                    ) : null}
                    {task.currentWorkers !== undefined ? (
                      <div className="detail-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                          <circle cx="9" cy="7" r="4" />
                          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                        <span>
                          {task.currentWorkers || 0}/{task.totalWorkers || 1} workers
                        </span>
                      </div>
                    ) : null}
                    {task.deadlineTime || task.deadline ? (
                      <div className="detail-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10" />
                          <polyline points="12 6 12 12 16 14" />
                        </svg>
                        <span>{task.deadlineTime || task.deadline}</span>
                      </div>
                    ) : null}
                    <div className={`detail-item priority-${priority}`}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                        <line x1="12" y1="9" x2="12" y2="13" />
                        <line x1="12" y1="17" x2="12.01" y2="17" />
                      </svg>
                      <span>{priority.charAt(0).toUpperCase() + priority.slice(1)} Priority</span>
                    </div>
                  </div>

                  <div className="task-actions">
                    <button
                      className="btn-action btn-details"
                      onClick={() => setExpandedId(expandedId === task.id ? null : task.id)}
                    >
                      {expandedId === task.id ? 'Hide Details' : 'View Details'}
                    </button>
                    {isCompleted ? (
                      <button className="btn-action btn-complete" disabled>
                        Completed
                      </button>
                    ) : (
                      <button className="btn-action btn-mark-complete" onClick={() => markTaskComplete(task.id)}>
                        {isInProgress ? 'Mark Complete' : 'Start Task'}
                      </button>
                    )}
                  </div>

                  {expandedId === task.id && (
                    <div
                      className="task-expanded-details"
                      style={{ marginTop: 12, padding: '12px 14px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 10, fontSize: 13, color: '#334155', display: 'grid', gap: 4 }}
                    >
                      <div><strong>Status:</strong> {getStatusLabel(task.status)}</div>
                      {task.description ? <div><strong>Description:</strong> {task.description}</div> : null}
                      {task.location ? <div><strong>Location:</strong> {task.location}</div> : null}
                      {task.deadline || task.deadlineTime ? (
                        <div><strong>Due:</strong> {[task.deadline, task.deadlineTime].filter(Boolean).join(' ')}</div>
                      ) : null}
                      {task.workerName || task.assignedTo ? <div><strong>Assigned:</strong> {task.workerName || task.assignedTo}</div> : null}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}