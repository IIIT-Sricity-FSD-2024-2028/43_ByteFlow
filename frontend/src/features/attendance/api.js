import { api } from '../../services/apiClient';

export const fetchAttendance = (userId) => api.getAttendance(userId);
export const sendCheckIn = (userId) => api.checkIn(userId);
export const sendCheckOut = () => api.checkOut();
