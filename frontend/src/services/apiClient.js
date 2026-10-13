import { socketService } from './socket';

const API_BASE = window.BYTEFLOW_API_BASE || window.__API_BASE__ || '/api';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('accessToken');
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-role': localStorage.getItem('userRole') || 'Farmer',
      'x-user-id': localStorage.getItem('userId') || '',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data ?? payload;
}

export const apiClient = {
  // SOCKET METHODS
  getSocket: () => socketService.getSocket(),
  ensureSocketConnected: () => socketService.ensureSocketConnected(),
  on: (event, callback) => socketService.on(event, callback),
  off: (event, callback) => socketService.off(event, callback),
  emit: (event, data) => socketService.emit(event, data),
  registerSocket: (role, userId) => socketService.registerSocket(role, userId),
  isSocketConnected: () => socketService.isConnected(),

  // USERS
  getUsersByRole: (role) => request(`/users/role/${role}`),
  getUsers: () => request('/users'),
  getUser: (id) => request(`/users/${id}`),
  createUser: (data) => request('/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id, data) => request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),

  // WORKER-FARMER REQUESTS
  getFarmerPendingRequests: () => request('/worker-farmer-requests/farmer/pending-requests'),
  respondToWorkerRequest: (requestId, status, rejectionReason) =>
    request(`/worker-farmer-requests/farmer/requests/${requestId}/respond`, {
      method: 'PATCH',
      body: JSON.stringify({ status, rejectionReason }),
    }),

  // WORKER PAYMENTS
  createWorkerPayment: (data) => request('/worker-payments', { method: 'POST', body: JSON.stringify(data) }),
  getWorkerPayments: (filter = {}) => {
    const params = new URLSearchParams();
    if (filter.workerId) params.append('workerId', filter.workerId);
    if (filter.status) params.append('status', filter.status);
    if (filter.fromDate) params.append('fromDate', filter.fromDate);
    if (filter.toDate) params.append('toDate', filter.toDate);
    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/worker-payments${query}`);
  },
  getWorkerPaymentSummary: () => request('/worker-payments/summary'),
  calculateWorkerPayment: (data) => request('/worker-payments/calculate', { method: 'POST', body: JSON.stringify(data) }),

  // MESSAGES
  getFarmerChatInfo: (farmerId) => request(`/messages/farmer/${farmerId}/supervisor-chat`),
  getConversation: (user1Id, user2Id) => request(`/messages/conversation?user1Id=${user1Id}&user2Id=${user2Id}`),
  sendMessage: (data) => request('/messages', { method: 'POST', body: JSON.stringify(data) }),
  getSupervisorConversations: (supervisorId) => request(`/messages/supervisor/${supervisorId}/conversations`),
  markConversationAsRead: (user1Id, user2Id) => request(`/messages/conversation/read?user1Id=${user1Id}&user2Id=${user2Id}`, { method: 'PUT' }),

  // RESOURCES
  getResources: () => request('/resources'),
  getResource: (id) => request(`/resources/${id}`),
  getResourcesByType: (type) => request(`/resources/type/${type}`),
  getPesticides: () => request('/resources/pesticides'),
  getFertilizers: () => request('/resources/fertilizers'),
  getLowStockResources: () => request('/resources/low-stock/all'),
  createResource: (data) => request('/resources', { method: 'POST', body: JSON.stringify(data) }),
  updateResource: (id, data) => request(`/resources/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteResource: (id) => request(`/resources/${id}`, { method: 'DELETE' }),

  // AGRIBAZAAR
  getAgriBazaarConfig: () => request('/agribazaar/config'),
  getAgriProducts: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.q) params.append('q', filters.q);
    if (filters.category && filters.category !== 'all') params.append('category', filters.category);
    if (filters.sort) params.append('sort', filters.sort);
    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/agribazaar/products${query}`);
  },
  getAgriProduct: (id) => request(`/agribazaar/products/${id}`),
};

export default apiClient;