import { api, upload } from '../../services/apiClient';

export const fetchWorkerTasks = (workerId) => api.getWorkerTasks(workerId);
export const fetchTask = (taskId) => api.getTask(taskId);
export const saveTask = (taskId, data) => api.updateTask(taskId, data);
export const setTaskStatus = (taskId, status, progress) => api.updateTaskStatus(taskId, status, progress);

/** Upload the optional proof photo, then send the task to the farmer for review. */
export async function submitForReview(taskId, { note, photo } = {}) {
  let photoUrl;
  if (photo) {
    const formData = new FormData();
    formData.append('file', photo);
    photoUrl = (await upload('/upload', formData))?.url;
  }
  return api.submitTaskForReview(taskId, { note: note || undefined, photoUrl });
}

export const reviewTask = (taskId, decision, reason) => api.reviewTask(taskId, decision, reason);
