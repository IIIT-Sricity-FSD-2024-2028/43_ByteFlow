import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useToast } from '../../../components/feedback/ToastProvider';
import { allowSaved, taskDeadlineLimits } from '../../../utils/dateLimits';
import useSocketEvent from '../../../hooks/useSocketEvent';
import { cropsSlice, tasksSlice, usersSlice } from '../../../features/farmerDashboard/farmerDashboardSlices';
import { cancelFarmerTask, reviewFarmerTask } from '../../../features/farmerWorkers/farmerWorkersSlice';
import './Tasks.css';
import { announceTask, fetchFarmerBoard } from '../../../features/taskBoard/slices';

/** One week from today, as YYYY-MM-DD for the date input. */
function defaultDeadline() {
  const date = new Date(Date.now() + 7 * 86400000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function todayDate() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dateInputValue(value) {
  return String(value || '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] || '';
}

export default function Tasks({ onBack, onNavigate, embedded = false }) {
  const dispatch = useDispatch();
  const cropsState = useSelector((state) => state.farmerCrops);
  const tasksState = useSelector((state) => state.farmerTasks);
  const usersState = useSelector((state) => state.farmerUsers);
  const tasks = tasksState.items;
  const workerRoster = useMemo(() => usersState.items
    .filter((user) => user && user.role === 'Worker' && user.id != null)
    .map((user) => ({
      id: user.id,
      name: user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.phone || `Worker ${user.id}`,
    })), [usersState.items]);
  const workerRosterLoading = usersState.status === 'idle' || usersState.status === 'loading';
  const workerRosterError = usersState.error;
  const loading = tasksState.status === 'loading' || tasksState.status === 'idle';
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [taskFormError, setTaskFormError] = useState('');
  const [editingTask, setEditingTask] = useState(null);
  const [detailsTask, setDetailsTask] = useState(null);
  const [selectedTimelineActivityId, setSelectedTimelineActivityId] = useState('');

  // Form fields
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [detailedDesc, setDetailedDesc] = useState('');
  const [status, setStatus] = useState('in-progress');
  const [priority, setPriority] = useState('medium');
  const [fieldSize, setFieldSize] = useState('5 acres');
  const [location, setLocation] = useState('');
  const [deadline, setDeadline] = useState('');
  const [minimumDeadline, setMinimumDeadline] = useState(todayDate);
  const [duration, setDuration] = useState('');
  const [equipmentText, setEquipmentText] = useState('');
  const [assignedWorker, setAssignedWorker] = useState('');

  const fetchTasks = useCallback(async () => {
    await dispatch(tasksSlice.fetchItems());
  }, [dispatch]);

  useEffect(() => {
    const timer = setTimeout(fetchTasks, 300);
    return () => clearTimeout(timer);
  }, [fetchTasks, page, pageSize, searchQuery, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  useSocketEvent('tasks:change', fetchTasks);

  const { showToast } = useToast();
  const [reviewingId, setReviewingId] = useState(null);

  const workerName = (id) => workerRoster.find((w) => String(w.id) === String(id))?.name || `Worker #${id}`;
  // Only activities due from today up to 10 days ahead can become tasks.
  const timelineActivities = useMemo(() => {
    const today = todayDate();
    const lastDay = new Date(Date.parse(`${today}T00:00:00Z`) + 10 * 86400000).toISOString().slice(0, 10);
    return cropsState.items.flatMap((crop) => (
      crop.timelineStatus === 'confirmed' && Array.isArray(crop.timeline)
        ? crop.timeline.flatMap((activity, index) => {
          const date = dateInputValue(activity.date);
          if (!activity.title || activity.status === 'completed' || !date || date < today || date > lastDay) return [];
          return [{
            id: `${crop.id}:${index}`,
            activityId: activity.id || null,
            cropId: crop.id,
            cropName: crop.name || crop.cropName || `Crop #${crop.id}`,
            cropLocation: crop.field || crop.fieldLocation || '',
            title: activity.title,
            description: activity.description || '',
            date,
          }];
        })
        : []
    ));
  }, [cropsState.items]);

  useEffect(() => {
    if (cropsState.status === 'idle') dispatch(cropsSlice.fetchItems());
  }, [cropsState.status, dispatch]);

  // After inspecting the work in person: Approve (optional inspection notes)
  // marks it completed; Send Back returns it to the worker with a reason.
  async function handleReview(task, decision) {
    let reason;
    if (decision === 'approve') {
      reason = await window.dialog.prompt('Inspection notes (optional):', '', {
        title: 'Approve after inspection',
        placeholder: 'e.g. Checked beds 1–3, all clear',
        confirmText: 'Approve',
      });
      if (reason === null) return;
    }
    if (decision === 'send-back') {
      reason = await window.dialog.prompt('What still needs to be done?', '', {
        title: 'Send task back',
        placeholder: 'e.g. Rows 4–6 are still dry',
        confirmText: 'Send Back',
      });
      if (reason === null) return;
      if (!reason.trim()) {
        showToast('Tell the worker what still needs doing.', 'error');
        return;
      }
    }
    setReviewingId(task.id);
    try {
      await dispatch(reviewFarmerTask({ taskId: task.id, decision, reason })).unwrap();
      showToast(decision === 'approve' ? 'Inspected and approved — task completed' : 'Task sent back to the worker');
      await fetchTasks();
    } catch (err) {
      showToast(err?.message || 'Could not review the task', 'error');
    } finally {
      setReviewingId(null);
    }
  }

  useEffect(() => {
    if (usersState.status === 'idle') dispatch(usersSlice.fetchItems());
  }, [dispatch, usersState.status]);

  const matchingTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesQuery = !query
        || [task.title, task.description, task.detailedDescription]
          .some((value) => String(value || '').toLowerCase().includes(query));
      return matchesQuery && (statusFilter === 'all' || task.status === statusFilter);
    });
  }, [tasks, searchQuery, statusFilter]);
  const total = matchingTasks.length;
  const taskStats = useMemo(() => tasks.reduce((result, task) => {
    const key = task.status || 'unknown';
    result[key] = (result[key] || 0) + 1;
    return result;
  }, {}), [tasks]);
  const stats = useMemo(() => ({
    total: Object.values(taskStats).reduce((sum, n) => sum + Number(n || 0), 0),
    inProgress: Number(taskStats['in-progress'] || 0),
    completed: Number(taskStats.completed || 0),
    awaitingReview: Number(taskStats['pending-review'] || 0),
  }), [taskStats]);

  const filteredTasks = matchingTasks.slice((page - 1) * pageSize, page * pageSize);

  const openCreateModal = () => {
    dispatch(fetchFarmerBoard()); // who is checked in right now
    setEditingTask(null);
    setSelectedTimelineActivityId('');
    setTaskTitle('');
    setTaskDesc('');
    setDetailedDesc('');
    setStatus('in-progress');
    setPriority('medium');
    setFieldSize('5 acres');
    setLocation('');
    setDeadline(defaultDeadline());
    setMinimumDeadline(todayDate());
    setDuration('');
    setEquipmentText('');
    setAssignedWorker('');
    setShowAddEditModal(true);
  };

  // "Assign Task" on Worker Management links here as ?assign=<workerId>:
  // open the create form with that worker already chosen.
  useEffect(() => {
    if (workerRosterLoading) return;
    const params = new URLSearchParams(window.location.search);
    const workerId = params.get('assign');
    if (!workerId) return;
    openCreateModal();
    if (workerRoster.some((w) => String(w.id) === workerId)) {
      setAssignedWorker(workerId);
    }
    params.delete('assign');
    const query = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workerRosterLoading]);

  const openEditModal = (task) => {
    dispatch(fetchFarmerBoard()); // who is checked in right now
    setEditingTask(task);
    setSelectedTimelineActivityId('');
    setTaskTitle(task.title || '');
    setTaskDesc(task.description || '');
    setDetailedDesc(task.detailedDescription || '');
    setStatus(task.status || 'in-progress');
    setPriority(task.priority || 'medium');
    setFieldSize(task.fieldSize || '5 acres');
    setLocation(task.location || task.field || '');
    setDeadline(dateInputValue(task.deadline));
    setMinimumDeadline(dateInputValue(task.createdAt) || todayDate());
    setDuration(task.duration || '');
    setEquipmentText(Array.isArray(task.equipment) ? task.equipment.join(', ') : '');
    const assignedValue = (Array.isArray(task.assignedWorkers) ? task.assignedWorkers[0] : null)
      ?? task.workerId
      ?? '';
    const matchingWorker = workerRoster.find(
      (worker) => String(worker.id) === String(assignedValue) || worker.name === assignedValue
    );
    setAssignedWorker(matchingWorker ? String(matchingWorker.id) : '');
    setShowAddEditModal(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    setTaskFormError('');
    let payload;
    if (editingTask) {
      const title = String(taskTitle || '').trim();
      if (title.length < 3 || title.length > 120) {
        setTaskFormError('Task title must be between 3 and 120 characters.');
        return;
      }
      if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(String(deadline))) {
        setTaskFormError('Deadline must be a valid date (YYYY-MM-DD).');
        return;
      }
      if (deadline && deadline < minimumDeadline) {
        setTaskFormError('Deadline cannot be earlier than the task assignment date.');
        return;
      }
      // Field size is free text ("5 acres"); only its leading number is checked.
      const sizeText = String(fieldSize ?? '').trim();
      const size = sizeText === '' ? null : parseFloat(sizeText);
      if (size !== null && (!Number.isFinite(size) || size < 0 || size > 100000)) {
        setTaskFormError('Field size must start with a number between 0 and 100000 (e.g. "5 acres").');
        return;
      }
      if (
        ['declined', 'expired'].includes(editingTask.acceptanceStatus)
        && (!assignedWorker || !/^\d+$/.test(String(assignedWorker)))
      ) {
        setTaskFormError('Select another worker to reassign this task.');
        return;
      }
      payload = {
        title: taskTitle,
        description: taskDesc,
        detailedDescription: detailedDesc,
        status,
        priority,
        fieldSize,
        location: location.trim(),
        deadline,
        deadlineTime: null,
        duration: duration.trim(),
        equipment: equipmentText.split(',').map((item) => item.trim()).filter(Boolean),
      };
    } else {
      const activity = timelineActivities.find((item) => item.id === selectedTimelineActivityId);
      if (!activity) {
        setTaskFormError('Select an upcoming activity from a confirmed crop timeline.');
        return;
      }
      // A worker is optional: a task saved without one can be announced to all workers.
      payload = {
        title: activity.title,
        description: activity.description,
        status: 'pending',
        priority: 'medium',
        location: activity.cropLocation,
        ...(activity.date ? { deadline: activity.date } : {}),
        cropId: Number(activity.cropId),
        // The API verifies this id against the plan's accepted timeline; the
        // dropdown value alone is not proof of a valid activity.
        ...(activity.activityId ? { planActivityId: String(activity.activityId) } : {}),
      };
    }
    // The backend links assigned task ownership to registered worker IDs.
    if (assignedWorker && /^\d+$/.test(String(assignedWorker))) {
      payload.workerId = Number(assignedWorker);
      payload.assignedWorkers = [Number(assignedWorker)];
    }

    try {
      if (editingTask) {
          await dispatch(tasksSlice.updateItem({ id: editingTask.id, changes: payload })).unwrap();
          alert('Task updated successfully!');
        } else {
          await dispatch(tasksSlice.createItem(payload)).unwrap();
          alert('Task created successfully!');
        }
        setShowAddEditModal(false);
    } catch (err) {
        setTaskFormError(err?.message || (typeof err === 'string' ? err : 'Failed to save task.'));
    }
  };

  // Announce a created, unassigned task to all workers; the first to take it gets it.
  const announceBusy = useSelector((state) => state.taskBoard.ui.busy);
  // Workers checked in today: only they can take an announced task or be assigned one.
  // null = the server did not say (older backend): do not claim nobody is checked in; the backend still checks.
  const checkedInList = useSelector((state) => state.taskBoard.ui.checkedInWorkers);
  const presenceKnown = Array.isArray(checkedInList);
  const checkedInWorkers = presenceKnown ? checkedInList : [];
  const isCheckedIn = (id) => !presenceKnown || checkedInWorkers.some((w) => String(w.id) === String(id));
  const handleAnnounce = async (task) => {
    try {
      const card = await dispatch(announceTask(task.id)).unwrap();
      showToast(`Announced to ${card.announcedTo} worker${card.announcedTo === 1 ? '' : 's'}. The first to take it gets it.`);
      await fetchTasks();
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Could not announce the task.', 'error');
    }
  };
  const canAnnounce = (task) =>
    task.status === 'pending' && task.assignmentMode !== 'open' && !(task.assignedWorkers || []).length;

  const handleCancelTask = async (task) => {
    if (!window.confirm(`Cancel "${task.title}"? The task and its history are kept.`)) return;
    const reason = window.prompt('Reason for cancelling this task (optional):') || '';
    try {
      await dispatch(cancelFarmerTask({ taskId: task.id, reason })).unwrap();
      alert('Task cancelled.');
      await fetchTasks();
    } catch (err) {
      alert(err?.message || (typeof err === 'string' ? err : 'Failed to cancel task.'));
    }
  };

  return (
    <div className="farmer-tasks-page">
      <div className="tasks-container">
        {/* Header */}
        <header className="page-header">
          <div className="header-left">
            {!embedded && (
              <button
                className="back-btn"
                onClick={() => (onBack ? onBack() : onNavigate ? onNavigate('dashboard') : window.history.back())}
                title="Back to Dashboard"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
              </button>
            )}
            <h1>Tasks Allotment and Management</h1>
          </div>
          <button className="create-task-btn" onClick={openCreateModal}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Create Task
          </button>
        </header>

        {/* Summary Metric Cards */}
        <div className="summary-cards">
          <div className="summary-card total">
            <div className="summary-card-label">Total Tasks</div>
            <div className="summary-card-value">{stats.total}</div>
          </div>
          <div className="summary-card in-progress">
            <div className="summary-card-label">In Progress</div>
            <div className="summary-card-value">{stats.inProgress}</div>
          </div>
          <div className="summary-card completed">
            <div className="summary-card-label">Completed</div>
            <div className="summary-card-value">{stats.completed}</div>
          </div>
          <div className="summary-card awaiting-review" onClick={() => setStatusFilter('pending-review')}>
            <div className="summary-card-label">Awaiting Your Inspection</div>
            <div className="summary-card-value">{stats.awaitingReview}</div>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="tasks-controls">
          <input
            type="text"
            className="search-input"
            placeholder="Search tasks by title or details..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
          />
          <div className="pagination-controls" style={{ display: 'flex', gap: 8, alignItems: 'center', marginLeft: 'auto' }}>
            <button
              type="button"
              className="filter-btn"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </button>
            <span style={{ fontSize: 13, color: '#64748B' }}>
              Page {page} of {Math.max(1, Math.ceil(total / pageSize))} · {total} task{total === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              className="filter-btn"
              disabled={page >= Math.max(1, Math.ceil(total / pageSize))}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
          <div className="filter-buttons">
            <button
              className={`filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All
            </button>
            <button
              className={`filter-btn ${statusFilter === 'in-progress' ? 'active' : ''}`}
              onClick={() => setStatusFilter('in-progress')}
            >
              In Progress
            </button>
            <button
              className={`filter-btn ${statusFilter === 'pending' ? 'active' : ''}`}
              onClick={() => setStatusFilter('pending')}
            >
              Pending
            </button>
            <button
              className={`filter-btn ${statusFilter === 'pending-review' ? 'active' : ''}`}
              onClick={() => setStatusFilter('pending-review')}
            >
              Awaiting Inspection
            </button>
            <button
              className={`filter-btn ${statusFilter === 'completed' ? 'active' : ''}`}
              onClick={() => setStatusFilter('completed')}
            >
              Completed
            </button>
            <button
              className={`filter-btn ${statusFilter === 'cancelled' ? 'active' : ''}`}
              onClick={() => setStatusFilter('cancelled')}
            >
              Cancelled
            </button>
          </div>
        </div>

        {/* Tasks Grid */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#64748B' }}>
            Loading tasks...
          </div>
        ) : tasksState.error ? (
          <div role="alert" style={{ textAlign: 'center', padding: '40px', color: '#991B1B' }}>
            <p>{tasksState.error}</p>
            <button type="button" className="filter-btn" onClick={fetchTasks}>Retry</button>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#64748B' }}>
            No tasks found. Click "Create Task" to assign work!
          </div>
        ) : (
          <div className="tasks-grid">
            {filteredTasks.map((task) => (
              <div key={task.id} className="task-card">
                <div className="task-header">
                  <div className="task-info">
                    <h3>{task.title}</h3>
                    <p>{task.description}</p>
                  </div>
                  <div className="task-badges">
                    <span className={`badge ${task.priority || 'medium'}`}>{task.priority}</span>
                    <span className={`badge ${task.status || 'pending'}`}>
                      {task.status === 'pending-review' ? 'awaiting inspection' : task.status}
                    </span>
                  </div>
                </div>

                {task.acceptanceStatus === 'awaiting' && task.acceptanceDeadline && (
                  <div className="review-panel">
                    Waiting for {workerName(task.assignedWorkers?.[0])} to accept by {new Date(task.acceptanceDeadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
                  </div>
                )}
                {task.assignmentMode === 'open' && task.status !== 'cancelled' && (
                  <div className={task.claimedBy ? 'announce-banner taken' : 'announce-banner'} role="status">
                    {task.claimedBy
                      ? `📣 Announced · taken by ${workerName(task.claimedBy)}.`
                      : '📣 Announced to your workers · waiting for one to take it'}
                  </div>
                )}
                {canAnnounce(task) && (
                  <div className="announce-banner idle" role="status">
                    {!presenceKnown || checkedInWorkers.length
                      ? 'No worker assigned. Announce it so your checked-in workers can take it.'
                      : 'No worker assigned. You can announce it once at least one worker checks in.'}
                  </div>
                )}
                {task.acceptanceStatus === 'expired' && (
                  <div className="error-banner" role="status">
                    Worker did not accept within 10 minutes. Edit this task to assign it to another worker.
                  </div>
                )}
                {task.acceptanceStatus === 'declined' && (
                  <div className="error-banner" role="status">
                    Worker declined. Edit this task to assign it to another worker.
                  </div>
                )}

                <div className="task-meta">
                  <div className="meta-item">
                    <span>📅</span>
                    <span>Deadline: {task.deadline || 'Flexible'}</span>
                  </div>
                  {task.fieldSize && (
                    <div className="meta-item">
                      <span>🌾</span>
                      <span>Area: {task.fieldSize}</span>
                    </div>
                  )}
                  {task.duration && (
                    <div className="meta-item">
                      <span>⏱️</span>
                      <span>Duration: {task.duration}</span>
                    </div>
                  )}
                </div>

                {task.assignedWorkers && task.assignedWorkers.length > 0 && (
                  <div className="worker-tags">
                    {task.assignedWorkers.map((w, idx) => (
                      <span key={idx} className="worker-tag">
                        👷 {workerName(w)}
                      </span>
                    ))}
                  </div>
                )}

                {task.status === 'completed' && task.completionReport?.decision === 'approved' && task.completionReport?.reviewReason && (
                  <p className="inspection-note">Inspection: “{task.completionReport.reviewReason}”</p>
                )}
                {task.status === 'completed' && task.completionReport?.note && (
                  <p className="review-note">Worker's completion note: “{task.completionReport.note}”</p>
                )}

                {task.status === 'pending-review' && (
                  <div className="review-panel">
                    <div className="review-panel-title">
                      {workerName(task.completionReport?.submittedBy)} finished this task — inspect the work
                    </div>
                    {task.completionReport?.note && <p className="review-note">Worker's note: “{task.completionReport.note}”</p>}
                    <div className="review-actions">
                      <button className="action-btn approve" disabled={reviewingId === task.id} onClick={() => handleReview(task, 'approve')}>
                        Inspected — Approve
                      </button>
                      <button className="action-btn send-back" disabled={reviewingId === task.id} onClick={() => handleReview(task, 'send-back')}>
                        Send Back
                      </button>
                    </div>
                  </div>
                )}

                <div className="task-actions">
                  <button
                    className="action-btn view-details"
                    onClick={() => setDetailsTask(task)}
                  >
                    View Details
                  </button>
                  {canAnnounce(task) && (
                    <button
                      className="action-btn announce"
                      disabled={announceBusy === `announce:${task.id}` || (presenceKnown && !checkedInWorkers.length)}
                      title={presenceKnown && !checkedInWorkers.length ? 'No worker is checked in now' : 'Announce to your checked-in workers'}
                      onClick={() => handleAnnounce(task)}
                    >
                      {announceBusy === `announce:${task.id}` ? 'Announcing…' : '📣 Announce to workers'}
                    </button>
                  )}
                  {!(task.assignmentMode === 'open' && !task.claimedBy) && (
                    <button
                      className="action-btn edit"
                      onClick={() => openEditModal(task)}
                    >
                      {task.acceptanceStatus === 'expired' || task.acceptanceStatus === 'declined' ? 'Assign another worker' : 'Edit'}
                    </button>
                  )}
                  {task.status === 'completed' && (
                    <button
                      className="action-btn delete"
                      disabled={reviewingId === task.id}
                      onClick={() => handleReview(task, 'send-back')}
                    >
                      Not completed — reassign
                    </button>
                  )}
                  {task.status !== 'completed' && task.status !== 'cancelled' && (
                    <button
                      className="action-btn delete"
                      onClick={() => handleCancelTask(task)}
                    >
                      Cancel Task
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Task Modal */}
      {showAddEditModal && (
        <div className="modal-overlay active" onClick={() => setShowAddEditModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">{editingTask ? 'Edit Task' : 'Create New Task'}</h3>
            <form onSubmit={handleSaveTask}>
              <div className="form-grid">
                {!editingTask && (
                  <div className="form-group full-width">
                    <label>Crop Timeline Activity *</label>
                    <select
                      value={selectedTimelineActivityId}
                      onChange={(e) => setSelectedTimelineActivityId(e.target.value)}
                      required
                      disabled={cropsState.status === 'loading' || timelineActivities.length === 0}
                    >
                      <option value="">
                        {cropsState.status === 'loading'
                          ? 'Loading crop timelines...'
                          : 'Select an activity due in the next 10 days'}
                      </option>
                      {timelineActivities.map((activity) => (
                        <option key={activity.id} value={activity.id}>
                          {activity.cropName} — {activity.title}{activity.date ? ` (${activity.date})` : ''}
                        </option>
                      ))}
                    </select>
                    {timelineActivities.length === 0 && (
                      <p className="worker-roster-empty">
                        {cropsState.status === 'error'
                          ? cropsState.error || 'Could not load crop timelines.'
                          : 'No crop timeline activity is due in the next 10 days.'}
                      </p>
                    )}
                    {cropsState.status === 'error' && (
                      <button
                        type="button"
                        className="filter-btn"
                        onClick={() => dispatch(cropsSlice.fetchItems())}
                      >
                        Retry loading timelines
                      </button>
                    )}
                  </div>
                )}
                {editingTask && (
                  <>
                <div className="form-group full-width">
                  <label>Task Title *</label>
                  <input
                    type="text"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="e.g. Plow Field A"
                    required
                  />
                </div>

                <div className="form-group full-width">
                  <label>Short Description *</label>
                  <input
                    type="text"
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    placeholder="e.g. Prepare plot for wheat sowing"
                    required={Boolean(editingTask)}
                  />
                </div>

                <div className="form-group">
                  <label>Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="pending">Pending</option>
                    <option value="in-progress">In Progress</option>
                    <option value="pending-review">Awaiting Inspection</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Priority</label>
                  <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Field Size</label>
                  <input
                    type="text"
                    value={fieldSize}
                    onChange={(e) => setFieldSize(e.target.value)}
                    placeholder="e.g. 5 acres"
                  />
                </div>

                <div className="form-group">
                  <label>Location / Field</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. North field"
                  />
                </div>

                <div className="form-group">
                  <label>Deadline Date</label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    {...allowSaved(taskDeadlineLimits(minimumDeadline), editingTask.deadline)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Expected Duration</label>
                  <input
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="e.g. 3 hours"
                  />
                </div>

                <div className="form-group full-width">
                  <label>Equipment Needed</label>
                  <input
                    type="text"
                    value={equipmentText}
                    onChange={(e) => setEquipmentText(e.target.value)}
                    placeholder="Separate items with commas, e.g. Tractor, plow"
                  />
                </div>
                  </>
                )}

                <div className="form-group full-width">
                  <label>Assigned Worker</label>
                  <select
                    value={assignedWorker}
                    onChange={(e) => setAssignedWorker(e.target.value)}
                    disabled={workerRosterLoading || Boolean(workerRosterError)}
                    required={Boolean(editingTask) && ['declined', 'expired'].includes(editingTask.acceptanceStatus)}
                  >
                    <option value="">
                      {workerRosterLoading ? 'Loading workers...' : editingTask ? 'Select a worker' : 'No worker — announce it to all workers after saving'}
                    </option>
                    {workerRoster.map((w) => {
                      const keeps = editingTask && (editingTask.assignedWorkers || []).map(String).includes(String(w.id));
                      const present = isCheckedIn(w.id);
                      return (
                        <option key={`w-${w.id}`} value={String(w.id)} disabled={!present && !keeps}>
                          {w.name}
                          {!presenceKnown ? '' : present ? ' · checked in' : keeps ? '' : ' · not checked in'}
                        </option>
                      );
                    })}
                  </select>
                  {editingTask && ['declined', 'expired'].includes(editingTask.acceptanceStatus) && (
                    <p className="muted">Choose a worker to assign this task again.</p>
                  )}
                  {presenceKnown && !workerRosterLoading && workerRoster.length > 0 && (
                    <p className="muted">
                      {checkedInWorkers.length
                        ? 'Only workers who are checked in today can be given a task.'
                        : 'No worker is checked in now, so a task can only be saved without a worker (and announced later).'}
                    </p>
                  )}
                  {!editingTask && !assignedWorker && (
                    <p className="muted">
                      Leave this empty to announce the task: after saving, press “📣 Announce to workers” on it and the first worker to take it gets it.
                    </p>
                  )}
                  {workerRosterError && <p className="worker-roster-error">{workerRosterError}</p>}
                  {!workerRosterLoading && !workerRosterError && workerRoster.length === 0 && (
                    <p className="worker-roster-empty">No workers have been added to your farm yet.</p>
                  )}
                </div>

                {editingTask && (
                  <>
                <div className="form-group full-width">
                  <label>Detailed Description</label>
                  <textarea
                    rows="3"
                    value={detailedDesc}
                    onChange={(e) => setDetailedDesc(e.target.value)}
                    placeholder="Operational guidance, equipment specs, and safety precautions..."
                  />
                </div>
                  </>
                )}
              </div>

              {taskFormError && (
                <div className="form-error" role="alert" style={{ color: '#b91c1c', marginBottom: 10 }}>
                  {taskFormError}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="action-btn edit"
                  onClick={() => setShowAddEditModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="action-btn view-details" style={{ flex: 'none', padding: '10px 24px' }}>
                  {editingTask ? 'Update Task' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Details Modal */}
      {detailsTask && (
        <div className="modal-overlay active" onClick={() => setDetailsTask(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">{detailsTask.title}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
              <div><strong>Status:</strong> {detailsTask.status}</div>
              <div><strong>Priority:</strong> {detailsTask.priority}</div>
              <div><strong>Description:</strong> {detailsTask.description}</div>
              {detailsTask.detailedDescription && (
                <div><strong>Full Instructions:</strong> {detailsTask.detailedDescription}</div>
              )}
                  {detailsTask.location && <div><strong>Location / Field:</strong> {detailsTask.location}</div>}
              <div><strong>Deadline:</strong> {detailsTask.deadline || 'Flexible'}</div>
                  {detailsTask.duration && <div><strong>Expected Duration:</strong> {detailsTask.duration}</div>}
              <div><strong>Plot / Field:</strong> {detailsTask.fieldSize || 'Standard'}</div>
                  {Array.isArray(detailsTask.equipment) && detailsTask.equipment.length > 0 && (
                    <div><strong>Equipment Needed:</strong> {detailsTask.equipment.join(', ')}</div>
                  )}
              <div>
                <strong>Assigned Workers:</strong>{' '}
                {Array.isArray(detailsTask.assignedWorkers)
                  ? detailsTask.assignedWorkers.join(', ')
                  : 'Unassigned'}
              </div>
            </div>
            <div className="modal-actions" style={{ marginTop: '24px' }}>
              <button
                type="button"
                className="action-btn view-details"
                onClick={() => setDetailsTask(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
