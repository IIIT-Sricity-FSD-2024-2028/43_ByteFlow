/**
 * ByteFlow endpoint wrappers — thin functions over apiClient.
 * Endpoint paths copied exactly from frontend_V0/api-client.js. No redesign.
 *
 * NOTE (Phase 6): pass raw objects as `body` — apiClient.request() stringifies
 * exactly once. Pre-stringifying here double-encoded every mutation payload and
 * the API rejected them (400: body is not valid JSON / unknown properties).
 */
import {
  request,
  login as apiLogin,
  upload as apiUpload,
  fetchBlob,
} from './apiClient';
import { saveSession } from './storage';

export { setSessionUser, ensureFarmerUser } from './socket';

// ---------- AUTH ----------
// All sign-in pages go through the backend so the session carries the real
// user id and a signed JWT. (The former offline mock accepted any password and
// gave every non-demo account a fixed id, so the API rejected their requests.)

/** Login by email or phone; the backend decides the role. */
export const login = (identifier, password) => apiLogin(identifier, password);

/**
 * Login from a role-specific sign-in page. The page checks the returned
 * user's role itself and shows "registered as X" when it doesn't match.
 */
export const loginAsRole = (role, identifier, password) => apiLogin(identifier, password);

export const register = (userData) => request('/auth/register', { method: 'POST', body: userData });

export const changePassword = (currentPassword, newPassword) =>
  request('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });

/** Request a single-use 6-digit reset code (Feature 1). */
export const forgotPassword = (identifier, role) =>
  request('/auth/forgot-password', { method: 'POST', body: { identifier, role } });

/** Complete the reset with the emailed code and a new password (Feature 1). */
export const resetPassword = ({ identifier, resetToken, newPassword, role }) =>
  request('/auth/reset-password', {
    method: 'POST',
    body: { identifier, resetToken, newPassword, role },
  });

// ---------- ISSUE PHOTOS (Feature 3) ----------
/** Generic file upload (POST /api/upload) used for inspection evidence. */
export const uploadFile = (file) => {
  const form = new FormData();
  form.append('file', file);
  return apiUpload('/upload', form);
};

export const uploadIssueAttachment = (issueId, file) => {
  const formData = new FormData();
  formData.append('file', file);
  return apiUpload(`/issues/${issueId}/attachment`, formData);
};

export const fetchIssueAttachment = (issueId, filename) =>
  fetchBlob(`/issues/${issueId}/attachment/${encodeURIComponent(filename)}`);

/** Admin-area login: the backend rejects the account unless it has requestedRole. */
export async function adminLogin(email, password, requestedRole) {
  const payload = await request('/auth/admin-login', {
    method: 'POST',
    body: { email: String(email || '').trim(), password, requestedRole },
  });
  if (payload?.user) saveSession({ accessToken: payload.accessToken, user: payload.user });
  return payload;
}

// ---------- FARMERS ----------

export const createFarmer = (data) => request('/farmers', { method: 'POST', body: data });
export const getFarmer = (id) => request(`/farmers/${id}`);
export const updateFarmer = (id, data) =>
  request(`/farmers/${id}`, { method: 'PATCH', body: data });

// ---------- USERS ----------

export const getUsers = () => request('/users');
export const getUser = (id) => request(`/users/${id}`);
export const getSupervisionPricing = () => request('/supervisions/pricing');
export const getMyProfile = () => request('/users/me/profile');
export const unassignWorker = (id) => request(`/users/${id}/unassign-worker`, { method: 'PATCH' });
export const updateMyProfile = (payload) => request('/users/me/profile', { method: 'PATCH', body: payload });
export const getFarmersOverview = (supervisorId) =>
  request(`/users/farmers/overview?supervisorId=${supervisorId || ''}`);
export const getFarmersBySupervisor = (supervisorId) => request(`/users/supervisor/${supervisorId}/farmers`);
export const getUsersByRole = (role) => request(`/users/role/${role}`);
export const searchUsers = (q) => request(`/users/search/query?q=${encodeURIComponent(q || '')}`);
export const createUser = (data) => request('/users', { method: 'POST', body: data });
export const updateUser = (id, data) =>
  request(`/users/${id}`, { method: 'PUT', body: data });
export const updateFarmerProfile = (id, data) =>
  request(`/users/${id}/farmer-profile`, { method: 'PUT', body: data });
export const deleteUser = (id) => request(`/users/${id}`, { method: 'DELETE' });
export const getPendingApprovals = () => request('/users/pending-approvals');
export const approveUser = (id) => request(`/users/${id}/approve`, { method: 'PATCH' });
export const rejectUser = (id) => request(`/users/${id}/reject`, { method: 'PATCH' });
export const getUserStats = () => request('/users/stats');

// ---------- ADMIN ACCOUNTS ----------

export const getAdminAccounts = () => request('/admin/accounts');
export const createAdminAccount = (data) =>
  request('/admin/accounts', { method: 'POST', body: data });
export const updateAdminAccount = (id, data) =>
  request(`/admin/accounts/${id}`, { method: 'PUT', body: data });
export const updateAdminStatus = (id, status) =>
  request(`/admin/accounts/${id}/status`, { method: 'PATCH', body: { status } });
export const deleteAdminAccount = (id) => request(`/admin/accounts/${id}`, { method: 'DELETE' });

// ---------- SUPERVISOR APPROVAL (admin only) ----------

export const getPendingSupervisors = () => request('/verifications/supervisors/pending');
export const getAllSupervisorsForAdmin = () => request('/verifications/supervisors');
export const approveSupervisor = (userId) =>
  request(`/verifications/supervisors/${userId}/approve`, { method: 'PATCH' });
export const rejectSupervisor = (userId, rejectionReason) =>
  request(`/verifications/supervisors/${userId}/reject`, {
    method: 'PATCH',
    body: { rejectionReason },
  });

// ---------- WORKER-FARMER REQUESTS ----------

export const requestFarmer = (farmerId) =>
  request('/worker-farmer-requests/worker/request-farmer', {
    method: 'POST',
    body: { farmerId },
  });
export const inviteWorker = (workerIdentifier, dailyWageRate) =>
  request('/worker-farmer-requests/farmer/invite-worker', {
    method: 'POST',
    body: { workerIdentifier, dailyWageRate: Number(dailyWageRate) },
  });
export const getWorkerRequests = () => request(`/worker-farmer-requests/worker/my-requests?t=${Date.now()}`);
export const getWorkerInvitations = () =>
  request(`/worker-farmer-requests/worker/my-invitations?t=${Date.now()}`);
export const respondToInvitation = (requestId, status, rejectionReason) =>
  request(`/worker-farmer-requests/worker/invitations/${requestId}/respond`, {
    method: 'PATCH',
    body: { status, rejectionReason },
  });
export const getFarmerRequests = () => request(`/worker-farmer-requests/farmer/my-requests?t=${Date.now()}`);
export const getFarmerPendingRequests = () =>
  request(`/worker-farmer-requests/farmer/pending-requests?t=${Date.now()}`);
export const respondToWorkerRequest = (requestId, status, rejectionReason) =>
  request(`/worker-farmer-requests/farmer/requests/${requestId}/respond`, {
    method: 'PATCH',
    body: { status, rejectionReason },
  });
export const cancelWorkerFarmerRequest = (requestId) =>
  request(`/worker-farmer-requests/${requestId}`, { method: 'DELETE' });

// ---------- PRESENCE ----------

export const getOnlineUsers = () => request('/presence/online');

// ---------- TASKS ----------

export const getTasks = () => request('/tasks');
export const getTasksPaged = (params = {}) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.set(k, String(v)); });
  return request(`/tasks/paged?${q.toString()}`);
};
export const getTask = (id) => request(`/tasks/${id}`);
export const getWorkerTasks = (workerId) => request(`/tasks/worker/${workerId}`);
export const createTask = (data) => request('/tasks', { method: 'POST', body: data });
export const updateTask = (id, data) =>
  request(`/tasks/${id}`, { method: 'PUT', body: data });
export const updateTaskStatus = (id, status) =>
  request(`/tasks/${id}/status`, { method: 'PATCH', body: { status } });
export const deleteTask = (id) => request(`/tasks/${id}`, { method: 'DELETE' });
export const cancelTask = (id, reason) => request(`/tasks/${id}/cancel`, { method: 'PATCH', body: { reason } });

// ---------- CROPS ----------

export const getCrops = () => request('/crops');
export const getCrop = (id) => request(`/crops/${id}`);
export const getCropsByField = (field) => request(`/crops/field/${field}`);
export const getCropsBySeason = (season) => request(`/crops/season/${season}`);
export const createCrop = (data) => request('/crops', { method: 'POST', body: data });
export const updateCrop = (id, data) =>
  request(`/crops/${id}`, { method: 'PUT', body: data });
export const deleteCrop = (id) => request(`/crops/${id}`, { method: 'DELETE' });
export const getCropTimeline = (id) => request(`/crops/${id}/timeline`);
export const saveCropTimeline = (id, timeline) =>
  request(`/crops/${id}/timeline`, { method: 'PUT', body: { timeline } });
export const confirmCropTimeline = (id, timeline) =>
  request(`/crops/${id}/timeline/confirm`, { method: 'POST', body: { timeline } });
export const requestCropTimeline = (id) => request(`/crops/${id}/timeline/request`, { method: 'POST' });

// ---------- RESOURCES ----------

export const getResources = () => request('/resources');
export const getResource = (id) => request(`/resources/${id}`);
export const getResourcesByType = (type) => request(`/resources/type/${type}`);
export const getPesticides = () => request('/resources/pesticides');
export const getFertilizers = () => request('/resources/fertilizers');
export const getLowStockResources = () => request('/resources/low-stock/all');
export const createResource = (data) =>
  request('/resources', { method: 'POST', body: data });
export const updateResource = (id, data) =>
  request(`/resources/${id}`, { method: 'PUT', body: data });
export const deleteResource = (id) => request(`/resources/${id}`, { method: 'DELETE' });

// ---------- AGRIBAZAAR ----------

export const getAgriBazaarConfig = () => request('/agribazaar/config');
export const getAgriProducts = (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.q) params.append('q', filters.q);
  if (filters.category && filters.category !== 'all') params.append('category', filters.category);
  if (filters.sort) params.append('sort', filters.sort);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/agribazaar/products${query}`);
};
export const searchAgriProducts = (query) =>
  request(`/agribazaar/products/search?q=${encodeURIComponent(query || '')}`);
export const getAgriProductsByCategory = (category) =>
  request(`/agribazaar/products/category/${encodeURIComponent(category)}`);
export const getAgriProduct = (id) => request(`/agribazaar/products/${id}`);

// ---------- ISSUES / COMPLAINTS ----------

export const getIssues = () => request('/issues');
export const getIssuesPaged = (params = {}) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.set(k, String(v)); });
  return request(`/issues/paged?${q.toString()}`);
};
export const getIssue = (id) => request(`/issues/${id}`);
export const getIssuesByStatus = (status) => request(`/issues/status/${status}`);
export const getIssuesByCategory = (category) => request(`/issues/category/${category}`);
export const getComplaintStats = () => request('/issues/stats/overview');
export const createIssue = (data) => request('/issues', { method: 'POST', body: data });
export const updateIssue = (id, data) =>
  request(`/issues/${id}`, { method: 'PUT', body: data });
export const updateIssueStatus = (id, status, resolutionNotes, adminName) =>
  request(`/issues/${id}/status`, {
    method: 'PATCH',
    body: {
      status,
      resolutionNotes,
      adminName: adminName || localStorage.getItem('userName') || 'Admin',
    },
  });
export const assignIssue = (id, assigneeId, adminName) =>
  request(`/issues/${id}/assign`, {
    method: 'PATCH',
    body: {
      assigneeId,
      adminName: adminName || localStorage.getItem('userName') || 'Admin',
    },
  });
export const deleteIssue = (id) => request(`/issues/${id}`, { method: 'DELETE' });

// ---------- INSPECTIONS ----------

export const getInspections = () => request('/inspections');
export const getInspection = (id) => request(`/inspections/${id}`);
export const createInspection = (data) =>
  request('/inspections', { method: 'POST', body: data });
export const updateInspection = (id, data) =>
  request(`/inspections/${id}`, { method: 'PUT', body: data });
export const deleteInspection = (id) => request(`/inspections/${id}`, { method: 'DELETE' });

// ---------- INSPECTION REQUESTS ----------

export const getInspectionRequests = () => request('/inspections/requests/all');
export const getInspectionRequest = (id) =>
  request(`/inspections/requests/${id}`);
export const createInspectionRequest = (data) => {
  const farmerId = localStorage.getItem('userId');
  const farmerName = localStorage.getItem('userName');
  return request('/inspections/requests', {
    method: 'POST',
    body: { ...data, farmerId, farmerName, status: 'pending' },
  });
};
export const updateInspectionRequestStatus = (id, status) =>
  request(`/inspections/requests/${id}/status`, { method: 'PATCH', body: { status } });
export const respondToInspectionRequest = (id, data) =>
  request(`/inspections/requests/${id}/respond`, { method: 'PUT', body: data });

// ---------- ATTENDANCE ----------

export const checkIn = (userId) =>
  request('/attendance/check-in', { method: 'POST', body: { userId } });
export const checkOut = (userId) => {
  if (userId) {
    return request('/attendance/check-out', { method: 'PATCH', body: { userId } });
  }
  return request('/attendance/check-out', { method: 'PATCH' });
};
export const approveAttendance = (userId) =>
  request('/attendance/approve', { method: 'PATCH', body: { userId } });
export const approveAttendanceById = (attendanceId) =>
  request('/attendance/approve', { method: 'PATCH', body: { attendanceId } });
export const rejectAttendance = (attendanceId) =>
  request('/attendance/reject', { method: 'PATCH', body: { attendanceId } });
export const rejectAttendanceByWorkerId = (workerId) =>
  request('/attendance/reject', { method: 'PATCH', body: { workerId } });
export const getAttendance = (userId) => request(`/attendance/user/${userId}`);
export const getAttendanceByDate = (date) => request(`/attendance/by-date/${date}`);
export const getAttendanceByFarmer = (farmerId) => request(`/attendance/farmer/${farmerId}`);
export const requestCheckIn = (workerId) => checkIn(workerId);
export const requestCheckOut = (workerId) => checkOut(workerId);

// ---------- WAGES ----------

export const getWages = (userId) => request(`/wages/${userId}`);
export const calculateWage = (data) =>
  request('/wages/calculate', { method: 'POST', body: data });
export const markWagePaid = (id) => request(`/wages/${id}/paid`, { method: 'PATCH' });

// ---------- LEAVES ----------

export const getLeaves = (userId) => request(`/leaves/${userId}`);
export const getPendingLeaves = () => request('/leaves/pending/all');
export const applyLeave = (data) => request('/leaves', { method: 'POST', body: data });
export const approveLeave = (id) => request(`/leaves/${id}/approve`, { method: 'PATCH' });
export const rejectLeave = (id) => request(`/leaves/${id}/reject`, { method: 'PATCH' });

// ---------- SUGGESTIONS ----------

export const createSuggestion = (data) =>
  request('/suggestions', { method: 'POST', body: data });
export const getSuggestionsByFarmer = (farmerId) => request(`/suggestions/farmer/${farmerId}`);
export const getSuggestionsBySupervisor = (supervisorId) => request(`/suggestions/supervisor/${supervisorId}`);
export const updateSuggestion = (id, data) =>
  request(`/suggestions/${id}`, { method: 'PUT', body: data });
export const deleteSuggestion = (id) => request(`/suggestions/${id}`, { method: 'DELETE' });

// ---------- FINANCE ----------

export const getFinance = () => request('/finance');
export const getFinanceSummary = () => request('/finance/summary');
export const getAnalytics = () => request('/analytics/report');
export const saveFinance = (data) => request('/finance', { method: 'POST', body: data });
export const updateFinance = (data) => request('/finance', { method: 'PUT', body: data });
export const getFinancialTransactions = (filter = {}) => {
  const params = new URLSearchParams();
  if (filter.type) params.append('type', filter.type);
  if (filter.fromDate) params.append('fromDate', filter.fromDate);
  if (filter.toDate) params.append('toDate', filter.toDate);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/finance/transactions${query}`);
};

// ---------- WORKER PAYMENTS ----------

export const getWorkerPayments = (filter = {}) => {
  const params = new URLSearchParams();
  if (filter.workerId) params.append('workerId', filter.workerId);
  if (filter.status) params.append('status', filter.status);
  if (filter.fromDate) params.append('fromDate', filter.fromDate);
  if (filter.toDate) params.append('toDate', filter.toDate);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/worker-payments${query}`);
};
export const getWorkerPaymentSummary = () => request('/worker-payments/summary');
export const getWorkerPaymentsPending = () => request('/worker-payments/pending');
export const getWorkerPayment = (id) => request(`/worker-payments/${id}`);
export const getWorkerPaymentsByWorker = (workerId) => request(`/worker-payments/worker/${workerId}`);
export const getMyWorkerPayments = () => request('/worker-payments/my-payments');
export const calculateWorkerPayment = (data) =>
  request('/worker-payments/calculate', { method: 'POST', body: data });
export const createWorkerPayment = (data) =>
  request('/worker-payments', { method: 'POST', body: data });
export const confirmWorkerPayment = (id, data = {}) =>
  request(`/worker-payments/${id}/confirm`, { method: 'POST', body: data });
export const cancelWorkerPayment = (id) => request(`/worker-payments/${id}`, { method: 'DELETE' });

// ---------- MESSAGES ----------

export const getMessages = () => request('/messages');
export const getConversation = (user1Id, user2Id) =>
  request(`/messages/conversation?user1Id=${user1Id}&user2Id=${user2Id}`);
export const getMessagesByUser = (userId) => request(`/messages/user/${userId}`);
export const getMessage = (id) => request(`/messages/${id}`);
export const sendMessage = (data) => request('/messages', { method: 'POST', body: data });
export const updateMessage = (id, data) =>
  request(`/messages/${id}`, { method: 'PUT', body: data });
export const markMessageAsRead = (id) => request(`/messages/${id}/read`, { method: 'PUT' });
export const getUnreadMessageCount = () => request('/messages/unread-count');
export const markConversationAsRead = (user1Id, user2Id) =>
  request(`/messages/conversation/read?user1Id=${user1Id}&user2Id=${user2Id}`, { method: 'PUT' });
export const deleteMessage = (id) => request(`/messages/${id}`, { method: 'DELETE' });
export const getSupervisorConversations = (supervisorId) =>
  request(`/messages/supervisor/${supervisorId}/conversations`);
export const getFarmerChatInfo = (farmerId) => request(`/messages/farmer/${farmerId}/supervisor-chat`);

// ---------- NOTIFICATIONS ----------

export const getNotifications = (userId) => request(`/messages/user/${userId}`);

// ---------- PLANS (read-only) ----------

export const getSystemPlans = () => request('/plans/system');
export const getSupervisorPlans = (supervisorId) => request(`/plans/supervisor/${supervisorId}`);
export const getSupervisorPlanCapacity = (supervisorId) =>
  request(`/plans/supervisor/${supervisorId}/capacity`);
export const getPlan = (id) => request(`/plans/${id}`);

// ---------- SUPERVISIONS ----------

export const discoverSupervisors = (filters = {}, cropArg = '') => {
  let opts = {};
  if (typeof filters === 'string') {
    opts = { search: filters, crop: cropArg };
  } else {
    opts = filters || {};
  }
  const params = new URLSearchParams();
  if (opts.search) params.append('search', opts.search);
  if (opts.crop) params.append('crop', opts.crop);
  if (opts.experience) params.append('experience', opts.experience);
  if (opts.location) params.append('location', opts.location);
  if (opts.minPrice) params.append('minPrice', opts.minPrice);
  if (opts.maxPrice) params.append('maxPrice', opts.maxPrice);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/supervisions/discover${query}`);
};
export const getSupervisorProfile = (supervisorId) =>
  request(`/supervisions/supervisor/${supervisorId}/profile`);
export const requestSupervision = (data) =>
  request('/supervisions/request', { method: 'POST', body: data });

// G-20 lifecycle
export const requestSupervisionAgain = (id) =>
  request(`/supervisions/${id}/request-again`, { method: 'POST' });
export const resubmitSupervision = (id, data) =>
  request(`/supervisions/${id}/resubmit`, { method: 'PATCH', body: data });
export const getSupervisionHistory = (id) => request(`/supervisions/${id}/history`);
export const getMyFarmerSupervisions = () => request('/supervisions/my-requests');
export const getMySupervisionStatus = () => request('/supervisions/my-status');
export const getMySupervisorSupervisions = () => request('/supervisions/incoming');
export const respondSupervisionRequest = (id, data) =>
  request(`/supervisions/${id}/respond`, { method: 'PATCH', body: data });
export const cancelSupervision = (id, reason) =>
  request(`/supervisions/${id}/cancel`, { method: 'PATCH', body: { reason } });

// ---------- ONBOARDING / PAYMENTS ----------

export const getOnboardingStatus = () => request('/onboarding/status');
export const getPaymentStatus = () => request('/payments/status');
export const initiatePayment = () => request('/payments/initiate', { method: 'POST', body: {} });
export const confirmPayment = (paymentId) =>
  request(`/payments/${paymentId}/confirm`, { method: 'POST', body: {} });
export const getSupervisorConnectedFarmers = () => request('/payments/supervisor/farmers');
export const getSupervisorPayments = (supervisorId) =>
  supervisorId ? request(`/payments/supervisor/${supervisorId}`) : request('/payments/supervisor');
export const getAdminPaymentTransactions = () => request('/payments/transactions');
export const getAdminPaymentTransaction = (id) => request(`/payments/transactions/${id}`);

// ---------- PERMISSIONS ----------

export const getPermissionMatrix = () => request('/permissions/matrix');
export const getModulesWithActions = () => request('/permissions/modules');
export const getRolePermissions = (role) => request(`/permissions/role/${role}`);
export const checkPermission = (module, action) =>
  request(`/permissions/check?module=${module}&action=${action}`);
export const updateRolePermission = (data) =>
  request('/permissions/role', { method: 'PATCH', body: data });
export const bulkUpdateRolePermissions = (data) =>
  request('/permissions/role/bulk', { method: 'POST', body: data });
export const getUserPermissions = (userId) => request(`/permissions/user/${userId}`);
export const setUserPermission = (data) =>
  request('/permissions/user', { method: 'POST', body: data });
export const removeUserPermission = (userId, module, action) =>
  request(`/permissions/user/${userId}/${module}/${action}`, { method: 'DELETE' });
export const getRoles = () => request('/permissions/roles');
export const getModulesEnum = () => request('/permissions/modules/enum');
export const getActionsEnum = () => request('/permissions/actions/enum');

// ---------- TECHNICAL ERRORS ----------

export const getTechnicalErrors = () => request('/technical-errors');
export const getTechnicalErrorStats = () => request('/technical-errors/stats');
export const getTechnicalError = (id) => request(`/technical-errors/${id}`);
export const updateTechnicalErrorStatus = (id, status, resolutionNote) => {
  const body = { status };
  if (resolutionNote) body.resolutionNote = resolutionNote;
  return request(`/technical-errors/${id}/status`, { method: 'PATCH', body: body });
};
export const addTechnicalErrorNote = (id, note, addedBy) =>
  request(`/technical-errors/${id}/notes`, { method: 'POST', body: { note, addedBy } });

// ---------- NOTIFICATIONS (Features 4 & 8) ----------
export const fetchNotifications = () => request('/notifications');
export const fetchUnreadNotificationCount = () => request('/notifications/unread-count');
export const markNotificationRead = (id) =>
  request(`/notifications/${id}/read`, { method: 'PATCH' });
export const markAllNotificationsRead = () =>
  request('/notifications/read-all', { method: 'PATCH' });

// ---------- ISSUE REOPEN / ESCALATION (Feature 4) ----------
export const reopenIssue = (issueId, reason) =>
  request(`/issues/${issueId}/reopen`, { method: 'POST', body: { reason } });

export const escalateIssue = (issueId, reason) =>
  request(`/issues/${issueId}/escalate`, { method: 'POST', body: { reason } });

export const respondToEscalation = (issueId, action, notes) =>
  request(`/issues/${issueId}/escalation`, { method: 'PATCH', body: { action, notes } });

// ---------- PDF / CSV DOWNLOADS (Feature 5) ----------
export const downloadWageSlip = (paymentId) =>
  fetchBlob(`/worker-payments/${paymentId}/slip.pdf`);

export const downloadFinanceExport = (format, params = {}) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value),
  ).toString();
  return fetchBlob(`/finance/export.${format}${query ? `?${query}` : ''}`);
};

// ---------- ATTENDANCE LOCATION (Feature 6) ----------
export const getFarmLocation = () => request('/attendance/farm-location');

export const saveFarmLocation = (payload) =>
  request('/attendance/farm-location', { method: 'PATCH', body: payload });

// ---------- PAYMENT PROOFS (Feature 8) ----------
export const uploadPaymentProof = (paymentId, file, transactionRef) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('transactionRef', transactionRef);
  return apiUpload(`/payments/${paymentId}/proof`, formData);
};

export const fetchPaymentProofBlob = (paymentId) =>
  fetchBlob(`/payments/${paymentId}/proof`);

export const fetchPaymentProofInbox = () => request('/payments/proof/inbox');

export const reviewPaymentProof = (paymentId, action, notes) =>
  request(`/payments/${paymentId}/proof/review`, {
    method: 'PATCH',
    body: { action, notes },
  });

// ---------- ACCOUNT DELETION (Feature 9) ----------
export const deleteAccount = (password, confirm) =>
  request('/users/me', { method: 'DELETE', body: { password, confirm } });
