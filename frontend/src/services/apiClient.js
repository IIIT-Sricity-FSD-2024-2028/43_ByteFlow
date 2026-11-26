import { clearSession, getSession, getTestDate, saveSession, LANDING_URL } from './storage';
import { connectSocket, emitSocket, offSocket, onSocket } from './socket';

export const API_BASE = import.meta.env.VITE_API_BASE || '/api';

/** Build a query string, dropping empty values (server-side filters expect this). */
function supportQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.append(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

// Auth endpoints used by signed-in users still need the session token.
const SIGNED_IN_AUTH_PATHS = ['/auth/change-password', '/auth/me'];

function clockHeaders() {
  const testDate = getTestDate();
  return testDate ? { 'x-test-date': testDate } : {};
}

function buildHeaders(requestPath) {
  const isAuthCall =
    typeof requestPath === 'string' &&
    requestPath.startsWith('/auth/') &&
    !SIGNED_IN_AUTH_PATHS.includes(requestPath);
  if (isAuthCall) {
    return { 'Content-Type': 'application/json', ...clockHeaders() };
  }
  const { token, userId, role } = getSession();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(role ? { 'x-role': role } : {}),
    ...(userId ? { 'x-user-id': String(userId) } : {}),
    ...clockHeaders(),
  };
}

function handleSessionExpired() {
  clearSession();
  if (window.location.pathname !== LANDING_URL) {
    window.location.assign(LANDING_URL); // expired: a full reload is wanted here
  }
}

// Many admin pages call fetch('/api/...') directly instead of request(), so a
// 401 there used to leave the page stuck on "Failed to load". Send any 401 from
// the API (other than a failed sign-in) back to the sign-in screen.
if (typeof window !== 'undefined' && !window.__byteflowFetch401) {
  window.__byteflowFetch401 = true;
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const response = await nativeFetch(input, init);
    // Only when there was a session to expire: public pages (the landing
    // page) call the API anonymously and must not be bounced to sign-in.
    if (response.status === 401 && getSession().token) {
      const url = typeof input === 'string' ? input : input?.url || '';
      const path = url.replace(window.location.origin, '');
      if (path.startsWith(API_BASE) && !path.startsWith(`${API_BASE}/auth/`)) {
        handleSessionExpired();
      }
    }
    return response;
  };
}

async function parse(response, requestPath) {
  // A 401 from the auth endpoints means "bad credentials", not an expired
  // session — surface the backend's message instead of hijacking it.
  const isAuthCall = typeof requestPath === 'string' && requestPath.startsWith('/auth/');
  if (response.status === 401 && !isAuthCall) {
    // Anonymous calls (the Getting Started landing page) just fail quietly;
    // only a real session that expired is sent back to sign-in.
    if (!getSession().token) {
      const error = new Error('Please sign in to see this data.');
      error.status = 401;
      throw error;
    }
    handleSessionExpired();
    const error = new Error('Your session expired. Please log in again.');
    error.status = 401;
    throw error;
  }
  const text = await response.text();
  let payload = {};
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = { message: text };
  }
  if (!response.ok) {
    const message = payload?.message || `Request failed (${response.status})`;
    const error = new Error(Array.isArray(message) ? message.join(', ') : message);
    error.status = response.status;
    // Keep the server's structured detail (services return `fieldErrors` so a
    // form can highlight the exact input instead of showing a generic message).
    error.body = payload;
    if (payload?.fieldErrors && typeof payload.fieldErrors === 'object') {
      error.fieldErrors = payload.fieldErrors;
    }
    if (payload?.errors !== undefined) error.details = payload.errors;
    throw error;
  }
  return payload?.data !== undefined ? payload.data : payload;
}

export async function request(path, { method = 'GET', body, retries = 1 } = {}) {
  let attempt = 0;
  for (;;) {
    try {
      const response = await fetch(`${API_BASE}${path}`, {
        method,
        headers: buildHeaders(path),
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return await parse(response, path);
    } catch (error) {
      const isNetworkError = error instanceof TypeError;
      if (isNetworkError && attempt < retries) {
        attempt += 1;
        await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
        continue;
      }
      throw error;
    }
  }
}

export async function login(identifier, password) {
  const value = String(identifier || '').replace(/\s/g, '');
  const body = /^[0-9]{10,15}$/.test(value) ? { phone: value, password } : { email: value, password };
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await parse(response, '/auth/login');
  if (payload?.user) saveSession({ accessToken: payload.accessToken, user: payload.user });
  return payload;
}

export function logout() {
  clearSession();
}

export const api = {
  getUsersByRole: (role) => request(`/users/role/${role}`),
  getUser: (id) => request(`/users/${id}`),
  getMyProfile: () => request('/users/me/profile'),
  unassignWorker: (id) => request(`/users/${id}/unassign-worker`, { method: 'PATCH' }),
  updateMyProfile: (payload) => request('/users/me/profile', { method: 'PATCH', body: payload }),

  getWorkerTasks: (workerId) => request(`/tasks/worker/${workerId}`),
  getTask: (id) => request(`/tasks/${id}`),
  respondToTaskAssignment: (id, accepted) =>
    request(`/tasks/${id}/assignment-response`, { method: 'POST', body: { accepted } }),
  updateTask: (id, data) => request(`/tasks/${id}`, { method: 'PUT', body: data }),
  // Worker asks for an inspection; the farmer approves the task or sends it back.
  submitTaskForReview: (id, { note } = {}) =>
    request(`/tasks/${id}/submit-review`, { method: 'POST', body: { note } }),
  reviewTask: (id, decision, reason) =>
    request(`/tasks/${id}/review`, { method: 'POST', body: { decision, reason } }),
  updateTaskStatus: (id, status, progress, startLocation) =>
    request(`/tasks/${id}/status`, {
      method: 'PATCH',
      body: {
        status,
        ...(progress === undefined ? {} : { progress }),
        ...(startLocation === undefined ? {} : { startLocation }),
      },
    }),

  getAttendance: (userId) => request(`/attendance/user/${userId}`),
  getInspections: () => request('/inspections'),
  getInspection: (id) => request(`/inspections/${id}`),
  uploadFile: (file) => { const form = new FormData(); form.append('file', file); return upload('/upload', form); },
  checkIn: (userId, payload = {}) =>
    request('/attendance/check-in', { method: 'POST', body: { userId, ...payload } }),
  checkOut: () => request('/attendance/check-out', { method: 'PATCH' }),

  getLeaves: (userId) => request(`/leaves/${userId}`),
  applyLeave: (data) => request('/leaves', { method: 'POST', body: data }),

  getIssues: () => request('/issues'),
  getIssuesPaged: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.set(k, String(v)); });
    return request(`/issues/paged?${q.toString()}`);
  },
  createIssue: (data) => request('/issues', { method: 'POST', body: data }),

  getMyWorkerPayments: () => request('/worker-payments/my-payments'),
  getWages: (userId) => request(`/wages/${userId}`),

  getWorkerRequests: () => request(`/worker-farmer-requests/worker/my-requests?t=${Date.now()}`),
  getWorkerInvitations: () => request(`/worker-farmer-requests/worker/my-invitations?t=${Date.now()}`),
  requestFarmer: (farmerId) => request('/worker-farmer-requests/worker/request-farmer', { method: 'POST', body: { farmerId } }),
  leaveFarmer: (farmerId) => request(`/worker-farmer-requests/worker/farmers/${farmerId}`, { method: 'DELETE' }),
  respondToInvitation: (requestId, status, rejectionReason) =>
    request(`/worker-farmer-requests/worker/invitations/${requestId}/respond`, {
      method: 'PATCH',
      body: { status, rejectionReason },
    }),

  getMessagesByUser: (userId) => request(`/messages/user/${userId}`),

  // Farmer slice
  getUsers: (query = '') => request(`/users${query}`),
  getTasks: () => request('/tasks'),
  getTasksPaged: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.set(k, String(v)); });
    return request(`/tasks/paged?${q.toString()}`);
  },
  createTask: (payload) => request('/tasks', { method: 'POST', body: payload }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
  cancelTask: (id, reason) => request(`/tasks/${id}/cancel`, { method: 'PATCH', body: { reason } }),
  getCrops: () => request('/crops'),
  getCrop: (id) => request(`/crops/${id}`),
  createCrop: (payload) => request('/crops', { method: 'POST', body: payload }),
  updateCrop: (id, payload) => request(`/crops/${id}`, { method: 'PUT', body: payload }),
  deleteCrop: (id) => request(`/crops/${id}`, { method: 'DELETE' }),
  requestCropTimeline: (id, payload = {}) =>
    request(`/crops/${id}/timeline/request`, { method: 'POST', body: payload }),
  getAttendanceByDate: (date) => request(`/attendance/by-date/${date}`),
  approveAttendance: (attendanceId) => request('/attendance/approve', { method: 'PATCH', body: { attendanceId } }),
  rejectAttendance: (attendanceId) => request('/attendance/reject', { method: 'PATCH', body: { attendanceId } }),
  updateIssueStatus: (id, status, resolutionNotes, adminName) =>
    request(`/issues/${id}/status`, { method: 'PATCH', body: { status, resolutionNotes, adminName } }),
  getPendingLeaves: () => request('/leaves/pending/all'),
  approveLeave: (id) => request(`/leaves/${id}/approve`, { method: 'PATCH' }),
  rejectLeave: (id) => request(`/leaves/${id}/reject`, { method: 'PATCH' }),
  getFinanceSummary: () => request('/finance/summary'),
  getFinance: () => request('/finance'),
  getExpenses: () => request('/finance/expenses'),
  getFinancialTransactions: (filter = {}) => {
    const params = new URLSearchParams(filter).toString();
    return request(`/finance/transactions${params ? `?${params}` : ''}`);
  },
  saveFinance: (payload) => request('/finance', { method: 'POST', body: payload }),
  getAnalyticsReport: () => request('/analytics/report'),
  requestLatestCropReport: (cropId) =>
    request('/notifications/report-request', { method: 'POST', body: { cropId } }),
  discoverSupervisors: () => request('/supervisions/discover'),
  getMySupervisionStatus: () => request('/supervisions/my-status'),
  getMySupervisionRequests: () => request('/supervisions/my-requests'),
  requestSupervision: (payload) => request('/supervisions/request', { method: 'POST', body: payload }),
  requestSupervisionAgain: (id) => request(`/supervisions/${id}/request-again`, { method: 'POST' }),
  resubmitSupervision: (id, payload) => request(`/supervisions/${id}/resubmit`, { method: 'PATCH', body: payload }),
  getSupervisionHistory: (id) => request(`/supervisions/${id}/history`),
  getSystemPlans: () => request('/plans/system'),
  getSuggestionsByFarmer: (farmerId) => request(`/suggestions/farmer/${farmerId}`),
  requestInspection: (payload) => request('/inspections/requests', { method: 'POST', body: payload }),
  getInspectionRequests: () => request('/inspections/requests/all'),
  getInspectionRequest: (id) => request(`/inspections/requests/${id}`),
  respondToInspectionRequest: (id, data) =>
    request(`/inspections/requests/${id}/respond`, { method: 'PUT', body: data }),
  getResources: () => request('/resources'),
  getLowStock: () => request('/resources/low-stock/all'),
  getPaymentStatus: () => request('/payments/status'),
  initiatePayment: (payload) => request('/payments/initiate', { method: 'POST', body: payload }),
  confirmPayment: (id, payload = {}) => request(`/payments/${id}/confirm`, { method: 'POST', body: payload }),
  getFarmer: (id) => request(`/farmers/${id}`),
  getFarmerProfileStatus: () => request('/onboarding/status'),
  updateFarmerProfile: (id, payload) => request(`/users/${id}/farmer-profile`, { method: 'PUT', body: payload }),
};

export default api;

// Parity helper for pages written against the offline/cached client: this client
// does not cache GETs, so there is nothing to invalidate.
export function invalidateCacheFor() {}

// Compatibility surface for the pages written against the vanilla `apiClient`
// object (named export) — same transport, plus the socket helpers they call.
export const apiClient = {
  ...api,

  // resources
  getResources: () => request('/resources'),
  getPesticides: () => request('/resources/pesticides'),
  getFertilizers: () => request('/resources/fertilizers'),
  getResource: (id) => request(`/resources/${id}`),
  createResource: (payload) => request('/resources', { method: 'POST', body: payload }),
  updateResource: (id, payload) => request(`/resources/${id}`, { method: 'PUT', body: payload }),
  deleteResource: (id) => request(`/resources/${id}`, { method: 'DELETE' }),

  // users / worker-farmer linking
  createUser: (payload) => request('/users', { method: 'POST', body: payload }),
  getFarmerPendingRequests: () => request('/worker-farmer-requests/farmer/pending-requests'),
  respondToWorkerRequest: (requestId, status, rejectionReason) =>
    request(`/worker-farmer-requests/farmer/requests/${requestId}/respond`, {
      method: 'PATCH',
      body: { status, rejectionReason },
    }),
  createWorkerPayment: (payload) => request('/worker-payments', { method: 'POST', body: payload }),
  getPendingWorkerPayments: () => request('/worker-payments/pending'),
  getWorkerPaymentSummary: () => request('/worker-payments/summary'),
  confirmWorkerPayment: (id, payload = {}) => request(`/worker-payments/${id}/confirm`, { method: 'POST', body: payload }),
  cancelWorkerPayment: (id) => request(`/worker-payments/${id}`, { method: 'DELETE' }),
  getWorkerPayments: () => request('/worker-payments'),
  getWorkerPaymentsByWorker: (workerId) => request(`/worker-payments/worker/${workerId}`),

  // messages
  getConversation: (user1Id, user2Id) =>
    request(`/messages/conversation?user1Id=${user1Id}&user2Id=${user2Id}`),
  getSupervisorConversations: (supervisorId) =>
    request(`/messages/supervisor/${supervisorId}/conversations`),
  getUnreadMessageCount: () => request('/messages/unread-count'),
  markConversationAsRead: (user1Id, user2Id) =>
    request(`/messages/conversation/read?user1Id=${user1Id}&user2Id=${user2Id}`, { method: 'PUT' }),
  getFarmerChatInfo: (farmerId) => request(`/messages/farmer/${farmerId}/supervisor-chat`),
  sendMessage: (payload) => request('/messages', { method: 'POST', body: payload }),
  updateMessage: (id, payload) => request(`/messages/${id}`, { method: 'PUT', body: payload }),
  deleteMessage: (id) => request(`/messages/${id}`, { method: 'DELETE' }),

  // marketplace
  getAgriBazaarConfig: () => request('/agribazaar/config'),
  getAgriProducts: (query) => {
    if (!query) return request('/agribazaar/products');
    if (typeof query === 'string') return request(`/agribazaar/products${query}`);
    const params = new URLSearchParams(query).toString();
    return request(`/agribazaar/products${params ? `?${params}` : ''}`);
  },
  getAgriProduct: (id) => request(`/agribazaar/products/${id}`),

  // ---------------------------------------------------------------- support
  // Customer (Farmer / Worker / Supervisor)
  supportCategories: () => request('/support/categories'),
  supportSummary: () => request('/support/summary'),
  createSupportTicket: (payload) => request('/support/tickets', { method: 'POST', body: payload }),
  getSupportTickets: (params = {}) => request(`/support/tickets${supportQuery(params)}`),
  getSupportTicket: (id) => request(`/support/tickets/${id}`),
  getSupportMessages: (id) => request(`/support/tickets/${id}/messages`),
  sendSupportMessage: (id, body) => request(`/support/tickets/${id}/messages`, { method: 'POST', body: { body } }),
  uploadSupportAttachment: (id, file) => {
    const form = new FormData();
    form.append('file', file);
    return upload(`/support/tickets/${id}/attachments`, form);
  },
  downloadSupportAttachment: (id, attachmentId) => fetchBlob(`/support/tickets/${id}/attachments/${attachmentId}`),
  confirmSupportResolution: (id) => request(`/support/tickets/${id}/confirm-resolution`, { method: 'POST' }),
  reopenSupportTicket: (id, reason) => request(`/support/tickets/${id}/reopen`, { method: 'POST', body: { reason } }),
  submitSupportFeedback: (id, payload) => request(`/support/tickets/${id}/feedback`, { method: 'POST', body: payload }),
  getSupportKb: (params = {}) => request(`/support/kb${supportQuery(params)}`),
  getSupportKbArticle: (slug) => request(`/support/kb/${slug}`),

  // Customer care agent
  getAgentDashboard: () => request('/support/agent/dashboard'),
  getAgentTickets: (params = {}) => request(`/support/agent/tickets${supportQuery(params)}`),
  getAgentUnassigned: (params = {}) => request(`/support/agent/tickets/unassigned${supportQuery(params)}`),
  getAgentTicket: (id) => request(`/support/agent/tickets/${id}`),
  assignAgentTicket: (id, agentId) => request(`/support/agent/tickets/${id}/assign`, { method: 'POST', body: agentId ? { agentId } : {} }),
  transferAgentTicket: (id, agentId) => request(`/support/agent/tickets/${id}/transfer`, { method: 'POST', body: { agentId } }),
  setAgentTicketStatus: (id, status, note) => request(`/support/agent/tickets/${id}/status`, { method: 'PATCH', body: { status, note } }),
  setAgentTicketPriority: (id, priority, reason) => request(`/support/agent/tickets/${id}/priority`, { method: 'PATCH', body: { priority, reason } }),
  replyAgentTicket: (id, body, attachmentIds) => request(`/support/agent/tickets/${id}/reply`, { method: 'POST', body: { body, attachmentIds } }),
  addInternalNote: (id, body) => request(`/support/agent/tickets/${id}/internal-notes`, { method: 'POST', body: { body } }),
  requestMoreInfo: (id, body) => request(`/support/agent/tickets/${id}/request-info`, { method: 'POST', body: { body } }),
  resolveAgentTicket: (id, body, resolutionNote) => request(`/support/agent/tickets/${id}/resolve`, { method: 'POST', body: { body, resolutionNote } }),
  reopenAgentTicket: (id, reason) => request(`/support/agent/tickets/${id}/reopen`, { method: 'POST', body: { reason } }),
  getAgentAnalytics: (params = {}) => request(`/support/agent/analytics${supportQuery(params)}`),
  getAssignableAgents: () => request('/support/agent/agents'),
  getAgentProfile: () => request('/support/agent/profile'),
  uploadAgentAttachment: (id, file, visibility = 'CUSTOMER') => {
    const form = new FormData();
    form.append('file', file);
    form.append('visibility', visibility);
    return upload(`/support/agent/tickets/${id}/attachments`, form);
  },

  // Superuser / Admin support management
  getSupportAdminDashboard: () => request('/admin/support/dashboard'),
  getSupportAdminTickets: (params = {}) => request(`/admin/support/tickets${supportQuery(params)}`),
  getSupportAgents: () => request('/admin/support/agents'),
  createSupportAgent: (payload) => request('/admin/support/agents', { method: 'POST', body: payload }),
  updateSupportAgent: (id, payload) => request(`/admin/support/agents/${id}`, { method: 'PATCH', body: payload }),
  setSupportAgentActive: (id, active) => request(`/admin/support/agents/${id}/${active ? 'activate' : 'deactivate'}`, { method: 'PATCH' }),
  adminAssignTicket: (id, agentId) => request(`/admin/support/tickets/${id}/assign`, { method: 'POST', body: { agentId } }),
  getSupportAdminAnalytics: (params = {}) => request(`/admin/support/analytics${supportQuery(params)}`),
  getSupportCategoriesAdmin: () => request('/admin/support/categories'),
  createSupportCategory: (payload) => request('/admin/support/categories', { method: 'POST', body: payload }),
  updateSupportCategory: (id, payload) => request(`/admin/support/categories/${id}`, { method: 'PATCH', body: payload }),
  getSupportSla: () => request('/admin/support/sla'),
  updateSupportSlaPolicy: (priority, payload) => request(`/admin/support/sla/${priority}`, { method: 'PUT', body: payload }),
  getSupportSettings: () => request('/admin/support/settings'),
  updateSupportSettings: (payload) => request('/admin/support/settings', { method: 'PATCH', body: payload }),
  getSupportKbArticles: (params = {}) => request(`/admin/support/kb/articles${supportQuery(params)}`),
  createSupportKbArticle: (payload) => request('/admin/support/kb/articles', { method: 'POST', body: payload }),
  updateSupportKbArticle: (id, payload) => request(`/admin/support/kb/articles/${id}`, { method: 'PATCH', body: payload }),
  publishSupportKbArticle: (id) => request(`/admin/support/kb/articles/${id}/publish`, { method: 'POST' }),
  unpublishSupportKbArticle: (id) => request(`/admin/support/kb/articles/${id}/unpublish`, { method: 'POST' }),
  getSupportFeedback: (params = {}) => request(`/admin/support/feedback${supportQuery(params)}`),

  // sockets
  ensureSocketConnected: async () => {
    const socket = connectSocket();
    socket.emit('register', getSession());
    return socket;
  },
  registerSocket: (role, userId) => emitSocket('register', { role, userId }),
  on: (event, handler) => onSocket(event, handler),
  off: (event, handler) => offSocket(event, handler),
};

/** Multipart upload — the browser sets the multipart boundary. */
export async function upload(requestPath, formData) {
  const { token, userId, role } = getSession();
  const response = await fetch(`${API_BASE}${requestPath}`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(role ? { "x-role": role } : {}),
      ...(userId ? { "x-user-id": String(userId) } : {}),
    },
    body: formData,
  });
  return parse(response, requestPath);
}

/** Authenticated binary fetch (private issue photos are not public URLs). */
export async function fetchBlob(requestPath) {
  const { token, userId, role } = getSession();
  const response = await fetch(`${API_BASE}${requestPath}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(role ? { "x-role": role } : {}),
      ...(userId ? { "x-user-id": String(userId) } : {}),
    },
  });
  if (!response.ok) {
    throw new Error(`Could not load attachment (${response.status})`);
  }
  return response.blob();
}
