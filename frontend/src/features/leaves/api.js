import { api } from '../../services/apiClient';

export const fetchLeaves = (userId) => api.getLeaves(userId);
export const createLeave = (payload) => api.applyLeave(payload);
