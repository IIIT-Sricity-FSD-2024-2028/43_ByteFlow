// The only place Verification Admin talks to the backend.
// One group per backend controller; the thunks call these, components never do.
import { apiClient, request } from '../../services/apiClient';
import {
  adminLogin,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/endpoints';

const BASE = '/verification-admin';

export const authApi = {
  login: ({ email, password }) => adminLogin(email, password, 'SupervisorVerificationAdmin'),
};

// VerificationAdminController: roles SupervisorVerificationAdmin, Superuser
export const verificationApi = {
  stats: () => request(`${BASE}/stats`),
  list: () => request(`${BASE}/queue`),
  get: (id) => request(`${BASE}/verification/${id}`),
  process: ({ id, ...body }) => request(`${BASE}/verification/${id}/process`, { method: 'PATCH', body }),
  supervisors: () => request(`${BASE}/supervisors`),
  approveSupervisor: (userId) => request(`${BASE}/supervisors/${userId}/approve`, { method: 'PATCH' }),
  rejectSupervisor: ({ userId, rejectionReason }) =>
    request(`${BASE}/supervisors/${userId}/reject`, { method: 'PATCH', body: { rejectionReason } }),
  history: async () => (await request(`${BASE}/history?limit=200`))?.entries || [],
};

// SupportAgentController
export const ticketApi = {
  async list() {
    let result;
    try {
      result = await apiClient.getAgentTickets({ scope: 'all', limit: 100 });
    } catch {
      result = await apiClient.getSupportAdminTickets({ limit: 100 });
    }
    return result?.items || (Array.isArray(result) ? result : []);
  },
  get: (id) => apiClient.getAgentTicket(id),
  respond({ id, action, text }) {
    if (action === 'RESOLVE') return apiClient.resolveAgentTicket(id, text, 'Resolved by Verification Admin');
    if (action === 'REQUEST_INFO') return apiClient.requestMoreInfo(id, text);
    if (action === 'NOTE') return apiClient.addInternalNote(id, text);
    if (action === 'REOPEN') return apiClient.reopenAgentTicket(id, text);
    return apiClient.replyAgentTicket(id, text);
  },
  download: ({ ticketId, attachmentId }) => apiClient.downloadSupportAttachment(ticketId, attachmentId),
};

// NotificationsController: always scoped to the signed-in user
export const notificationApi = {
  list: async () => {
    const result = await fetchNotifications();
    return Array.isArray(result) ? result : result?.data || [];
  },
  unreadCount: async () => Number((await fetchUnreadNotificationCount())?.count || 0),
  markRead: markNotificationRead,
  markAllRead: markAllNotificationsRead,
};
