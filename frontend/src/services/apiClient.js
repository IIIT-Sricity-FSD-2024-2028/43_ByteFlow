import { clearSession, getSession, saveSession } from './storage';
import { connectSocket, emitSocket, offSocket, onSocket } from './socket';

export const API_BASE = import.meta.env.VITE_API_BASE || '/api';

// Auth endpoints used by signed-in users still need the session token.
const SIGNED_IN_AUTH_PATHS = ['/auth/change-password', '/auth/me'];

function clockHeaders() {
  const testDate = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('testDate') : null;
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
  if (window.location.pathname !== '/select-role' && window.location.pathname !== '/login') {
    window.location.assign('/select-role');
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

  getWorkerTasks: (workerId) => request(`/tasks/worker/${workerId}`),
  getTask: (id) => request(`/tasks/${id}`),
  updateTask: (id, data) => request(`/tasks/${id}`, { method: 'PUT', body: data }),
  // Worker asks for an inspection; the farmer approves the task or sends it back.
  submitTaskForReview: (id, { note } = {}) =>
    request(`/tasks/${id}/submit-review`, { method: 'POST', body: { note } }),
  reviewTask: (id, decision, reason) =>
    request(`/tasks/${id}/review`, { method: 'POST', body: { decision, reason } }),
  updateTaskStatus: (id, status, progress) =>
    request(`/tasks/${id}/status`, {
      method: 'PATCH',
      body: progress === undefined ? { status } : { status, progress },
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
  createIssue: (data) => request('/issues', { method: 'POST', body: data }),

  getMyWorkerPayments: () => request('/worker-payments/my-payments'),
  getWages: (userId) => request(`/wages/${userId}`),

  getWorkerRequests: () => request(`/worker-farmer-requests/worker/my-requests?t=${Date.now()}`),
  getWorkerInvitations: () => request(`/worker-farmer-requests/worker/my-invitations?t=${Date.now()}`),
  requestFarmer: (farmerId) => request('/worker-farmer-requests/worker/request-farmer', { method: 'POST', body: { farmerId } }),
  respondToInvitation: (requestId, status, rejectionReason) =>
    request(`/worker-farmer-requests/worker/invitations/${requestId}/respond`, {
      method: 'PATCH',
      body: { status, rejectionReason },
    }),

  getMessagesByUser: (userId) => request(`/messages/user/${userId}`),

  // Farmer slice
  getUsers: (query = '') => request(`/users${query}`),
  getTasks: () => request('/tasks'),
  createTask: (payload) => request('/tasks', { method: 'POST', body: payload }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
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
  getSystemPlans: () => request('/plans/system'),
  getSuggestionsByFarmer: (farmerId) => request(`/suggestions/farmer/${farmerId}`),
  requestInspection: (payload) => request('/inspections/requests', { method: 'POST', body: payload }),
  getInspectionRequests: () => request('/inspections/requests/all'),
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
  getFarmerChatInfo: (farmerId) => request(`/messages/farmer/${farmerId}/supervisor-chat`),
  sendMessage: (payload) => request('/messages', { method: 'POST', body: payload }),

  // marketplace
  getAgriBazaarConfig: () => request('/agribazaar/config'),
  getAgriProducts: (query) => {
    if (!query) return request('/agribazaar/products');
    if (typeof query === 'string') return request(`/agribazaar/products${query}`);
    const params = new URLSearchParams(query).toString();
    return request(`/agribazaar/products${params ? `?${params}` : ''}`);
  },
  getAgriProduct: (id) => request(`/agribazaar/products/${id}`),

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
