import { api } from '../../services/apiClient';

export const fetchAttendance = (userId) => api.getAttendance(userId);
export const sendCheckIn = (userId, payload) => api.checkIn(userId, payload);
export const sendCheckOut = () => api.checkOut();
