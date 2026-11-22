import { request } from '../../services/apiClient';

export const getSupervisedFarms = () => request('/farm-weather/farmers');
export const getFarmDetails = (farmerId) => request(`/farm-weather/farmers/${farmerId}`);
export const sendWeatherWarning = (farmerId, warning) =>
  request(`/farm-weather/farmers/${farmerId}/warnings`, { method: 'POST', body: warning, retries: 0 });
export const getMyWeatherWarnings = () => request('/farm-weather/my-warnings');
export const acknowledgeWeatherWarning = (id) =>
  request(`/farm-weather/my-warnings/${id}/acknowledge`, { method: 'PATCH' });
export const saveFarmCoordinates = (coordinates) =>
  request('/farm-weather/my-location', { method: 'PUT', body: coordinates });
