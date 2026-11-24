import { api } from '../../services/apiClient';

export const fetchFarmers = () => api.getUsersByRole('Farmer');
export const fetchWorkerRequests = () => api.getWorkerRequests();
export const fetchWorkerInvitations = () => api.getWorkerInvitations();
export const sendFarmerRequest = (farmerId) => api.requestFarmer(farmerId);
export const leaveFarmer = (farmerId) => api.leaveFarmer(farmerId);
export const respondToInvitation = (requestId, status, rejectionReason) =>
  api.respondToInvitation(requestId, status, rejectionReason);
