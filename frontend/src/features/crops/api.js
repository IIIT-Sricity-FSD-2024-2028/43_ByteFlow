import { request } from '../../services/apiClient';

export const cropsApi = {
  list: () => request('/crops'),
  getOne: (id) => request(`/crops/${id}`),
  create: (body) => request('/crops', { method: 'POST', body }),
  update: ({ id, changes }) => request(`/crops/${id}`, { method: 'PUT', body: changes }),
  remove: (id) => request(`/crops/${id}`, { method: 'DELETE' }),
  getTimeline: (id) => request(`/crops/${id}/timeline`),
  saveTimeline: ({ id, timeline }) => request(`/crops/${id}/timeline`, { method: 'PUT', body: { timeline } }),
  confirmTimeline: ({ id, timeline }) => request(`/crops/${id}/timeline/confirm`, { method: 'POST', body: { timeline } }),
  requestTimeline: (id) => request(`/crops/${id}/timeline/request`, { method: 'POST' }),
};
