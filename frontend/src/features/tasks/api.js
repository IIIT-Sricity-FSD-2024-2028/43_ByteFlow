import { api } from '../../services/apiClient';

export const fetchWorkerTasks = (workerId) => api.getWorkerTasks(workerId);
export const fetchTask = (taskId) => api.getTask(taskId);
export const saveTask = (taskId, data) => api.updateTask(taskId, data);
export const setTaskStatus = (taskId, status, progress, startLocation) =>
  api.updateTaskStatus(taskId, status, progress, startLocation);
export const respondToTaskAssignment = (taskId, accepted) =>
  api.respondToTaskAssignment(taskId, accepted);

/** Ask the farmer to inspect a finished task, with an optional note. */
export const submitForReview = (taskId, { note } = {}) =>
  api.submitTaskForReview(taskId, { note: note || undefined });

export const reviewTask = (taskId, decision, reason) => api.reviewTask(taskId, decision, reason);
