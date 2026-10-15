import { api } from '../../services/apiClient';

export const fetchWorkerTasks = (workerId) => api.getWorkerTasks(workerId);
export const fetchTask = (taskId) => api.getTask(taskId);
export const saveTask = (taskId, data) => api.updateTask(taskId, data);
export const setTaskStatus = (taskId, status, progress) => api.updateTaskStatus(taskId, status, progress);
