import { api } from '../../services/apiClient';

export const fetchMyWorkerPayments = () => api.getMyWorkerPayments();
