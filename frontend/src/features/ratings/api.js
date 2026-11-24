import { request } from '../../services/apiClient';

/**
 * Reciprocal rating API. All calls go through the shared client so the signed-in
 * session's JWT and role headers are attached automatically.
 */
export const ratingsApi = {
  myRating: () => request('/ratings/me'),
  config: () => request('/ratings/config'),
  scores: (ids) => {
    const list = (Array.isArray(ids) ? ids : [ids])
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id) && id > 0);
    if (!list.length) return Promise.resolve({});
    return request(`/ratings/scores?ids=${encodeURIComponent(list.join(','))}`);
  },
  history: () => request('/ratings/history'),
  penalties: () => request('/ratings/penalties'),
  submit: (payload) =>
    request('/ratings/evaluations', { method: 'POST', body: payload }),

  admin: {
    config: () => request('/admin/ratings/config'),
    updateConfig: (payload) =>
      request('/admin/ratings/config', { method: 'PUT', body: payload }),
    penalties: (userId) =>
      request(`/admin/ratings/penalties${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`),
    reviewPenalty: (id, payload) =>
      request(`/admin/ratings/penalties/${id}`, { method: 'PATCH', body: payload }),
    transactions: (limit = 100) => request(`/admin/ratings/transactions?limit=${limit}`),
    evaluations: (limit = 100) => request(`/admin/ratings/evaluations?limit=${limit}`),
    userHistory: (userId) => request(`/admin/ratings/users/${userId}/history`),
  },
};

export default ratingsApi;
