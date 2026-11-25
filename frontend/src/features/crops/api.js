import { request } from '../../services/apiClient';

export const cropsApi = {
  list: () => request('/crops'),
  create: (body) => request('/crops', { method: 'POST', body }),
  update: ({ id, changes }) => request(`/crops/${id}`, { method: 'PUT', body: changes }),
  remove: (id) => request(`/crops/${id}`, { method: 'DELETE' }),
};
