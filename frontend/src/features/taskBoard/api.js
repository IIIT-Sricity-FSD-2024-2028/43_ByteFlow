// Backend calls for the task board. Only thunks call these.
import { request } from '../../services/apiClient';

const base = '/task-board';

export const taskBoardApi = {
  farmerBoard: () => request(`${base}/farmer`),
  announce: (taskId) => request(`${base}/${taskId}/announce`, { method: 'POST', retries: 0 }),
  setTip: ({ id, amount }) => request(`${base}/${id}/tip`, { method: 'PUT', body: { amount }, retries: 0 }),
  workerBoard: () => request(`${base}/open`),
  claim: (id) => request(`${base}/${id}/claim`, { method: 'POST', retries: 0 }),
};
