/**
 * ByteFlow API Client
 * Use this to replace all localStorage mock data with backend API calls
 */

// Load socket.io-client. Prefer the local copy served by the backend
// (/socket.io/socket.io.js) so page parsing never blocks on an external CDN.
if (typeof io === 'undefined') {
  const script = document.createElement('script');
  script.src = '/socket.io/socket.io.js';
  script.async = true;
  script.onerror = function () {
    const cdn = document.createElement('script');
    cdn.src = 'https://cdn.socket.io/4.7.2/socket.io.min.js';
    cdn.async = true;
    document.head.appendChild(cdn);
  };
  document.head.appendChild(script);
}

function resolveDefaultBase() {
  // The backend serves both the API (/api) and the static frontend from the
  // same origin/port, so always use the page's own origin. This keeps API
  // calls in sync with whatever port the backend is actually running on
  // (8000, 3001, etc.) instead of a hardcoded localhost:3000.
  const origin = window.location.origin;
  if (origin && origin !== 'null' && !origin.startsWith('file:')) {
    return origin;
  }
  return 'http://localhost:3000';
}

const API_BASE_URL = window.BYTEFLOW_API_BASE || resolveDefaultBase() + '/api';
const WS_URL = window.BYTEFLOW_WS_URL || resolveDefaultBase();

const MAX_RETRIES = 2;
const RETRY_DELAYS = [400, 800];
const GET_CACHE_TTL_MS = 8000;

class SessionExpiredError extends Error {
  constructor(serverMessage) {
    super(serverMessage || 'Your session has expired. Please log in again.');
    this.name = 'SessionExpiredError';
    this.serverMessage = serverMessage || '';
  }
}

class ApiClient {
  constructor() {
    this.socket = null;
    this.socketListeners = new Map();
    this.retryCount = 0;
    this.messageQueue = [];
    this.connected = false;
    this._getCache = new Map();
    this._inFlight = new Map();
  }

  getRole() {
    return localStorage.getItem('userRole') || 'Worker';
  }

  getUserId() {
    return localStorage.getItem('userId') || '';
  }

  getSocket() {
    if (!this.socket && typeof io !== 'undefined') {
      try {
        const userId = this.getUserId();
        this.socket = io(WS_URL, {
          query: { role: this.getRole(), userId: userId ? parseInt(userId) : undefined },
          transports: ['websocket', 'polling'],
          reconnection: true,
          reconnectionAttempts: MAX_RETRIES,
          reconnectionDelay: 1000
        });

        this.socket.on('connect', () => {
          this.retryCount = 0;
          this.connected = true;
          console.log('Socket.io connected:', this.socket.id);
          this.flushMessageQueue();
        });

        this.socket.on('disconnect', () => {
          console.log('Socket.io disconnected');
          this.connected = false;
          this.socket = null;
        });

        this.socket.on('connect_error', (error) => {
          console.log('Socket.io connection error:', error.message);
          this.retryCount++;
        });

        this.socket.onAny((eventName, data) => {
          try {
            const listeners = this.socketListeners.get(eventName);
            if (listeners) {
              listeners.forEach(callback => callback(data));
            }
          } catch (e) {
            console.error('Socket event handler error:', e);
          }
        });
      } catch (e) {
        console.error('Socket creation error:', e);
      }
    }
    return this.socket;
  }

  flushMessageQueue() {
    while (this.messageQueue.length > 0) {
      const msg = this.messageQueue.shift();
      if (this.socket && this.connected) {
        this.socket.emit(msg.event, msg.data);
      }
    }
  }

  async ensureSocketConnected() {
    if (this.connected && this.socket) return true;
    
    return new Promise((resolve) => {
      if (!this.socket) {
        this.getSocket();
      }
      
      if (this.connected) {
        resolve(true);
        return;
      }
      
      const timeout = setTimeout(() => {
        resolve(false);
      }, 5000);
      
      if (this.socket) {
        this.socket.on('connect', () => {
          clearTimeout(timeout);
          resolve(true);
        });
      } else {
        setTimeout(() => resolve(false), 1000);
      }
    });
  }

  on(event, callback) {
    if (!this.socketListeners.has(event)) {
      this.socketListeners.set(event, new Set());
    }
    this.socketListeners.get(event).add(callback);
    this.getSocket();
  }

  off(event, callback) {
    if (callback) {
      this.socketListeners.get(event).delete(callback);
    } else {
      this.socketListeners.delete(event);
    }
  }

  emit(event, data) {
    if (this.socket && this.connected) {
      this.socket.emit(event, data);
    } else {
      console.warn('Socket not connected, queueing event:', event);
      this.messageQueue.push({ event, data });
    }
  }

  registerSocket(role, userId) {
    const registrationData = { role, userId: userId ? parseInt(userId) : undefined };
    if (this.socket && this.connected) {
      this.socket.emit('register', registrationData);
    } else {
      this.messageQueue.push({ event: 'register', data: registrationData });
      this.getSocket();
    }
  }

  enableAutoRefresh(callbacks) {
    if (callbacks.users) {
      this.on('users:change', callbacks.users);
    }
    if (callbacks.tasks) {
      this.on('tasks:change', callbacks.tasks);
    }
    if (callbacks.crops) {
      this.on('crops:change', callbacks.crops);
    }
    if (callbacks.resources) {
      this.on('resources:change', callbacks.resources);
    }
    if (callbacks.issues) {
      this.on('issues:change', callbacks.issues);
    }
  }

  disableAutoRefresh() {
    this.socketListeners.clear();
  }

  async request(endpoint, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const cacheKey = `${method} ${endpoint}`;

    if (method === 'GET') {
      const cached = this._getCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < GET_CACHE_TTL_MS) {
        return cached.data;
      }
      const inFlight = this._inFlight.get(cacheKey);
      if (inFlight) {
        return inFlight;
      }
      const promise = this._doRequest(endpoint, options).then((data) => {
        this._getCache.set(cacheKey, { ts: Date.now(), data });
        this._inFlight.delete(cacheKey);
        return data;
      }).catch((err) => {
        this._inFlight.delete(cacheKey);
        throw err;
      });
      this._inFlight.set(cacheKey, promise);
      return promise;
    }

    this.invalidateCacheFor(endpoint);
    return this._doRequest(endpoint, options);
  }

  invalidateCacheFor(endpoint) {
    const prefix = endpoint.split('?')[0];
    for (const key of this._getCache.keys()) {
      if (key.endsWith(prefix) || key.includes(prefix)) {
        this._getCache.delete(key);
      }
    }
  }

  async _doRequest(endpoint, options = {}) {
    let lastError = null;
    const token = localStorage.getItem('accessToken');
    const method = (options.method || 'GET').toUpperCase();

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      const controller = new AbortController();
      const timeoutMs = method === 'GET' ? 8000 : 15000;
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
          ...options,
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'x-role': this.getRole(),
            'x-user-id': this.getUserId(),
            ...(token && { 'Authorization': `Bearer ${token}` }),
            ...options.headers,
          },
        });

        clearTimeout(timeoutId);

        const raw = await response.text();
        let data = {};
        if (raw) {
          try {
            data = JSON.parse(raw);
          } catch (e) {
            data = {};
          }
        }

        if (response.status === 401) {
          throw new SessionExpiredError(data.message);
        }

        // Client errors (4xx) should not be retried with exponential backoff.
        if (response.status >= 400 && response.status < 500) {
          const errMsg = data.message || (response.status === 403 ? 'Insufficient permissions' : `API Error (HTTP ${response.status})`);
          const clientErr = new Error(errMsg);
          clientErr.status = response.status;
          clientErr.isClientError = true;
          throw clientErr;
        }

        if (!data.success) {
          throw new Error(data.message || `API Error (HTTP ${response.status})`);
        }

        this.retryCount = 0;
        return data.data;
      } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
          lastError = new Error(`Request to ${endpoint} timed out`);
        } else {
          lastError = error;
        }
        if (error instanceof SessionExpiredError || error.isClientError) {
          lastError = error;
          break; // Stop immediately without waiting for retry delays
        }
        console.error(`API attempt ${attempt + 1} failed:`, error);

        if (attempt < MAX_RETRIES - 1) {
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAYS[attempt]));
        }
      }
    }

    this.retryCount++;
    if (lastError instanceof SessionExpiredError) {
      this.handleSessionExpired();
    }
    throw lastError || new Error('Max retries exceeded');
  }

  handleSessionExpired() {
    const currentPath = window.location.pathname || '';
    const isAuthPage =
      currentPath.includes('global') ||
      currentPath.includes('login') ||
      currentPath.includes('register') ||
      currentPath.includes('getting-started');
    if (isAuthPage) return;

    console.warn('Session expired/invalid - redirecting to login');
    localStorage.removeItem('userId');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('accessToken');

    const pathParts = currentPath.split('/').filter((p) => p && p !== '..');
    const frontendIndex = pathParts.indexOf('frontend_V0');
    const levelsUp =
      frontendIndex !== -1 ? pathParts.length - frontendIndex - 2 : pathParts.length - 1;
    const prefix = levelsUp > 0 ? '../'.repeat(levelsUp) : '';
    window.location.href = prefix + 'global/index.html';
  }

  // AUTH
  async login(identifier, password) {
    const isPhone = /^[0-9]{10,15}$/.test(identifier.replace(/\s/g, ''));
    const body = { password };
    if (isPhone) {
      body.phone = identifier.replace(/\s/g, '');
    } else {
      body.email = identifier;
    }

    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const raw = await response.text();
    let data = {};
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch (e) {
        data = {};
      }
    }
    if (!response.ok) {
      if (data.errors && Array.isArray(data.errors)) {
        const errorMsg = data.errors.map(err => err.message).join(', ');
        throw new Error(errorMsg || data.message || 'Login failed');
      }
      throw new Error(data.message || 'Login failed');
    }
    // Store user session info
    const user = data.data ? data.data.user : data.user;
    const token = data.data ? data.data.accessToken : data.accessToken;
    if (user) {
      localStorage.setItem('userId', user.id);
      localStorage.setItem('userRole', user.role);
      localStorage.setItem('userEmail', user.email);
      localStorage.setItem('userName', user.name);
      if (user.status) {
        localStorage.setItem('userStatus', user.status);
      }
      if (user.farmerProfileCompleted !== undefined) {
        localStorage.setItem('farmerProfileCompleted', user.farmerProfileCompleted ? 'true' : 'false');
      }
    }
    if (token) {
      localStorage.setItem('accessToken', token);
    }
    return data.data || data;
  }

  async register(userData) {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
    const raw = await response.text();
    let data = {};
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch (e) {
        data = {};
      }
    }
    if (!response.ok) {
      throw new Error(data.message || 'Registration failed');
    }
    return data.data || data;
  }

  // FARMERS
  async createFarmer(data) { return this.request('/farmers', { method: 'POST', body: JSON.stringify(data) }); }
  async getFarmer(id) { return this.request(`/farmers/${id}`); }
  async updateFarmer(id, data) { return this.request(`/farmers/${id}`, { method: 'PATCH', body: JSON.stringify(data) }); }

  // USERS
  async getUsers() { return this.request('/users'); }  async getUser(id) { return this.request(`/users/${id}`); }
  async getFarmersOverview(supervisorId) {
    return this.request(`/users/farmers/overview?supervisorId=${supervisorId || ''}`);
  }
  async getFarmersBySupervisor(supervisorId) {
    return this.request(`/users/supervisor/${supervisorId}/farmers`);
  }
  async getUsersByRole(role) {
    return this.request(`/users/role/${role}`);
  }
  async searchUsers(q) {
    return this.request(`/users/search/query?q=${encodeURIComponent(q || '')}`);
  }
  async createUser(data) { return this.request('/users', { method: 'POST', body: JSON.stringify(data) }); }
  async updateUser(id, data) { return this.request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
  async updateFarmerProfile(id, data) { return this.request(`/users/${id}/farmer-profile`, { method: 'PUT', body: JSON.stringify(data) }); }
  async deleteUser(id) { return this.request(`/users/${id}`, { method: 'DELETE' }); }
  async getPendingApprovals() { return this.request('/users/pending-approvals'); }
  async approveUser(id) { return this.request(`/users/${id}/approve`, { method: 'PATCH' }); }
  async rejectUser(id) { return this.request(`/users/${id}/reject`, { method: 'PATCH' }); }
  async getUserStats() { return this.request('/users/stats'); }
  async getAdminAccounts() { return this.request('/admin/accounts'); }
  async createAdminAccount(data) { return this.request('/admin/accounts', { method: 'POST', body: JSON.stringify(data) }); }
  async updateAdminAccount(id, data) { return this.request(`/admin/accounts/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
  async updateAdminStatus(id, status) { return this.request(`/admin/accounts/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); }
  async deleteAdminAccount(id) { return this.request(`/admin/accounts/${id}`, { method: 'DELETE' }); }

  // SUPERVISOR APPROVAL (admin only)
  // Workflow: register -> PENDING_VERIFICATION -> admin approves -> visible to farmers
  async getPendingSupervisors() { return this.request('/verifications/supervisors/pending'); }
  async getAllSupervisorsForAdmin() { return this.request('/verifications/supervisors'); }
  async approveSupervisor(userId) {
    return this.request(`/verifications/supervisors/${userId}/approve`, { method: 'PATCH' });
  }
  async rejectSupervisor(userId, rejectionReason) {
    return this.request(`/verifications/supervisors/${userId}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ rejectionReason }),
    });
  }

  // WORKER-FARMER REQUESTS
  async requestFarmer(farmerId) { return this.request('/worker-farmer-requests/worker/request-farmer', { method: 'POST', body: JSON.stringify({ farmerId }) }); }
  async inviteWorker(workerIdentifier) { return this.request('/worker-farmer-requests/farmer/invite-worker', { method: 'POST', body: JSON.stringify({ workerIdentifier }) }); }
  async getWorkerRequests() { return this.request('/worker-farmer-requests/worker/my-requests?t=' + Date.now()); }
  async getWorkerInvitations() { return this.request('/worker-farmer-requests/worker/my-invitations?t=' + Date.now()); }
  async respondToInvitation(requestId, status, rejectionReason) { return this.request(`/worker-farmer-requests/worker/invitations/${requestId}/respond`, { method: 'PATCH', body: JSON.stringify({ status, rejectionReason }) }); }
  async getFarmerRequests() { return this.request('/worker-farmer-requests/farmer/my-requests?t=' + Date.now()); }
  async getFarmerPendingRequests() { return this.request('/worker-farmer-requests/farmer/pending-requests?t=' + Date.now()); }
  async respondToWorkerRequest(requestId, status, rejectionReason) { return this.request(`/worker-farmer-requests/farmer/requests/${requestId}/respond`, { method: 'PATCH', body: JSON.stringify({ status, rejectionReason }) }); }
  async cancelWorkerFarmerRequest(requestId) { return this.request(`/worker-farmer-requests/${requestId}`, { method: 'DELETE' }); }

  setSessionUser(user, extra = {}) {
    if (!user || !user.id) return;
    localStorage.setItem('userId', user.id.toString());
    localStorage.setItem('userRole', user.role || 'Farmer');
    localStorage.setItem('userName', user.name || '');
    localStorage.setItem('userEmail', user.email || extra.email || '');
    localStorage.setItem('userStatus', user.status || 'active');
    if (extra.password) {
      localStorage.setItem('farmerAutoCredentials', JSON.stringify({
        email: user.email || extra.email || '',
        password: extra.password,
      }));
    }
  }

  // Ensures a valid Farmer user account exists for the current farmer, so the
  // onboarding flow (register -> farm details -> supervision request) can
  // authenticate against the users store. Resolves the account by phone, or
  // auto-creates one as a last resort.
  async ensureFarmerUser() {
    const farmerId = localStorage.getItem('farmerId');
    const storedUserId = localStorage.getItem('userId');

    if (storedUserId) {
      try {
        const user = await this.getUser(storedUserId);
        if (user && user.id && user.role === 'Farmer') {
          return { userId: user.id, user };
        }
      } catch (e) { /* invalid - recover below */ }
    }

    if (!farmerId) return null;

    try {
      const farmer = await this.getFarmer(farmerId);
      if (!farmer) return null;

      const phone = farmer.phone || '';
      if (phone) {
        const matches = await this.searchUsers(phone).catch(() => []);
        const match = (matches || []).find(
          (m) => String(m.phone) === String(phone) && m.role === 'Farmer',
        );
        if (match && match.id) {
          this.setSessionUser(match);
          return { userId: match.id, user: match };
        }
      }

      const name = farmer.name || 'Farmer';
      const nameParts = String(name).trim().split(/\s+/).filter(Boolean);
      const firstName = nameParts[0] || 'Farmer';
      const lastName = nameParts.slice(1).join(' ');
      const email = farmer.email || `farmer${phone || farmer.id}@byteflow.com`;
      const password = `Farmer@${phone || farmer.id}`;

      const regResult = await this.register({
        firstName,
        lastName,
        email,
        phone: phone || undefined,
        password,
        role: 'Farmer',
      });
      const user = regResult && (regResult.user || regResult);
      if (user && user.id) {
        this.setSessionUser(user, { email, password });
        console.warn(`Auto-created farmer login: ${email} / ${password}`);
        return { userId: user.id, user };
      }
    } catch (e) {
      console.error('ensureFarmerUser failed:', e);
    }
    return null;
  }

  // PRESENCE
  async getOnlineUsers() { return this.request('/presence/online'); }

  // TASKS
  async getTasks() { return this.request('/tasks'); }
  async getTask(id) { return this.request(`/tasks/${id}`); }
  async getWorkerTasks(workerId) { return this.request(`/tasks/worker/${workerId}`); }
  async createTask(data) { return this.request('/tasks', { method: 'POST', body: JSON.stringify(data) }); }
  async updateTask(id, data) { return this.request(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
  async updateTaskStatus(id, status) { return this.request(`/tasks/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); }
  async deleteTask(id) { return this.request(`/tasks/${id}`, { method: 'DELETE' }); }

  // CROPS
  async getCrops() { return this.request('/crops'); }
  async getCrop(id) { return this.request(`/crops/${id}`); }
  async getCropsByField(field) { return this.request(`/crops/field/${field}`); }
  async getCropsBySeason(season) { return this.request(`/crops/season/${season}`); }
  async createCrop(data) { return this.request('/crops', { method: 'POST', body: JSON.stringify(data) }); }
  async updateCrop(id, data) { return this.request(`/crops/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
  async deleteCrop(id) { return this.request(`/crops/${id}`, { method: 'DELETE' }); }
  async getCropTimeline(id) { return this.request(`/crops/${id}/timeline`); }
  async saveCropTimeline(id, timeline) { return this.request(`/crops/${id}/timeline`, { method: 'PUT', body: JSON.stringify({ timeline }) }); }
  async confirmCropTimeline(id, timeline) { return this.request(`/crops/${id}/timeline/confirm`, { method: 'POST', body: JSON.stringify({ timeline }) }); }
  async requestCropTimeline(id) { return this.request(`/crops/${id}/timeline/request`, { method: 'POST' }); }

  // RESOURCES
  async getResources() { return this.request('/resources'); }
  async getResource(id) { return this.request(`/resources/${id}`); }
  async getResourcesByType(type) { return this.request(`/resources/type/${type}`); }
  async getPesticides() { return this.request('/resources/pesticides'); }
  async getFertilizers() { return this.request('/resources/fertilizers'); }
  async getLowStockResources() { return this.request('/resources/low-stock/all'); }
  async createResource(data) { return this.request('/resources', { method: 'POST', body: JSON.stringify(data) }); }
  async updateResource(id, data) { return this.request(`/resources/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
  async deleteResource(id) { return this.request(`/resources/${id}`, { method: 'DELETE' }); }

  // AGRIBAZAAR (Agricultural Marketplace)
  async getAgriBazaarConfig() { return this.request('/agribazaar/config'); }
  async getAgriProducts(filters = {}) {
    const params = new URLSearchParams();
    if (filters.q) params.append('q', filters.q);
    if (filters.category && filters.category !== 'all') params.append('category', filters.category);
    if (filters.sort) params.append('sort', filters.sort);
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request(`/agribazaar/products${query}`);
  }
  async searchAgriProducts(query) { return this.request(`/agribazaar/products/search?q=${encodeURIComponent(query || '')}`); }
  async getAgriProductsByCategory(category) { return this.request(`/agribazaar/products/category/${encodeURIComponent(category)}`); }
  async getAgriProduct(id) { return this.request(`/agribazaar/products/${id}`); }

    // ISSUES / COMPLAINTS
    async getIssues() { return this.request('/issues'); }
    async getIssue(id) { return this.request(`/issues/${id}`); }
    async getIssuesByStatus(status) { return this.request(`/issues/status/${status}`); }
    async getIssuesByCategory(category) { return this.request(`/issues/category/${category}`); }
    async getComplaintStats() { return this.request('/issues/stats/overview'); }
    async createIssue(data) { return this.request('/issues', { method: 'POST', body: JSON.stringify(data) }); }
    async updateIssue(id, data) { return this.request(`/issues/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
    async updateIssueStatus(id, status, resolutionNotes, adminName) { 
      return this.request(`/issues/${id}/status`, { 
        method: 'PATCH', 
        body: JSON.stringify({ 
          status, 
          resolutionNotes, 
          adminName: adminName || localStorage.getItem('userName') || 'Admin' 
        }) 
      }); 
    }
    async assignIssue(id, assigneeId, adminName) {
      return this.request(`/issues/${id}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({
          assigneeId,
          adminName: adminName || localStorage.getItem('userName') || 'Admin'
        })
      });
    }
    async deleteIssue(id) { return this.request(`/issues/${id}`, { method: 'DELETE' }); }

    // INSPECTIONS
    async getInspections() { return this.request('/inspections'); }
    async getInspection(id) { return this.request(`/inspections/${id}`); }
    async createInspection(data) { return this.request('/inspections', { method: 'POST', body: JSON.stringify(data) }); }
    async updateInspection(id, data) { return this.request(`/inspections/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
    async deleteInspection(id) { return this.request(`/inspections/${id}`, { method: 'DELETE' }); }

    // INSPECTION REQUESTS (Farmer to Supervisor)
    async getInspectionRequests() { return this.request('/inspections/requests/all'); }
    async createInspectionRequest(data) { 
        const farmerId = localStorage.getItem('userId');
        const farmerName = localStorage.getItem('userName');
        return this.request('/inspections/requests', { 
            method: 'POST', 
            body: JSON.stringify({ 
                ...data, 
                farmerId, 
                farmerName,
                status: 'pending' 
            }) 
        }); 
    }
    async updateInspectionRequestStatus(id, status) { 
        return this.request(`/inspections/requests/${id}/status`, { 
            method: 'PATCH', 
            body: JSON.stringify({ status }) 
        }); 
    }
    async respondToInspectionRequest(id, data) {
        return this.request(`/inspections/requests/${id}/respond`, { 
            method: 'PUT', 
            body: JSON.stringify(data) 
        });
    }

    // ATTENDANCE
    async checkIn(userId) { return this.request('/attendance/check-in', { method: 'POST', body: JSON.stringify({ userId }) }); }
    async checkOut(userId) { 
        if (userId) {
            return this.request('/attendance/check-out', { method: 'PATCH', body: JSON.stringify({ userId }) }); 
        }
        return this.request('/attendance/check-out', { method: 'PATCH' }); 
    }
    async approveAttendance(userId) { return this.request('/attendance/approve', { method: 'PATCH', body: JSON.stringify({ userId }) }); }
    async approveAttendanceById(attendanceId) { return this.request('/attendance/approve', { method: 'PATCH', body: JSON.stringify({ attendanceId }) }); }
    async rejectAttendance(attendanceId) { return this.request('/attendance/reject', { method: 'PATCH', body: JSON.stringify({ attendanceId }) }); }
    async rejectAttendanceByWorkerId(workerId) { return this.request('/attendance/reject', { method: 'PATCH', body: JSON.stringify({ workerId }) }); }
    async getAttendance(userId) { return this.request(`/attendance/user/${userId}`); }
    async getAttendanceByDate(date) { return this.request(`/attendance/by-date/${date}`); }
    async getAttendanceByFarmer(farmerId) { return this.request(`/attendance/farmer/${farmerId}`); }
    async requestCheckIn(workerId) { return this.checkIn(workerId); }
    async requestCheckOut(workerId) { return this.checkOut(workerId); }

  // WAGES
  async getWages(userId) { return this.request(`/wages/${userId}`); }
  async calculateWage(data) { return this.request('/wages/calculate', { method: 'POST', body: JSON.stringify(data) }); }
  async markWagePaid(id) { return this.request(`/wages/${id}/paid`, { method: 'PATCH' }); }

  // LEAVES
  async getLeaves(userId) { return this.request(`/leaves/${userId}`); }
  async getPendingLeaves() { return this.request('/leaves/pending/all'); }
  async applyLeave(data) { return this.request('/leaves', { method: 'POST', body: JSON.stringify(data) }); }
  async approveLeave(id) { return this.request(`/leaves/${id}/approve`, { method: 'PATCH' }); }
  async rejectLeave(id) { return this.request(`/leaves/${id}/reject`, { method: 'PATCH' }); }

  // INSPECTIONS
  async getInspections() { return this.request('/inspections'); }
  async getInspection(id) { return this.request(`/inspections/${id}`); }
  async createInspection(data) { return this.request('/inspections', { method: 'POST', body: JSON.stringify(data) }); }
  async updateInspection(id, data) { return this.request(`/inspections/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
  async deleteInspection(id) { return this.request(`/inspections/${id}`, { method: 'DELETE' }); }

  async createSuggestion(data) { return this.request('/suggestions', { method: 'POST', body: JSON.stringify(data) }); }
  async getSuggestionsByFarmer(farmerId) { return this.request(`/suggestions/farmer/${farmerId}`); }
  async getSuggestionsBySupervisor(supervisorId) { return this.request(`/suggestions/supervisor/${supervisorId}`); }
  async updateSuggestion(id, data) { return this.request(`/suggestions/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
  async deleteSuggestion(id) { return this.request(`/suggestions/${id}`, { method: 'DELETE' }); }

    // FINANCE
    async getFinance() { return this.request('/finance'); }
    async getFinanceSummary() { return this.request('/finance/summary'); }
    async getAnalytics() { return this.request('/analytics/report'); }
    async saveFinance(data) { return this.request('/finance', { method: 'POST', body: JSON.stringify(data) }); }
    async updateFinance(data) { return this.request('/finance', { method: 'PUT', body: JSON.stringify(data) }); }

    // WORKER PAYMENTS
    async getWorkerPayments(filter = {}) {
      const params = new URLSearchParams();
      if (filter.workerId) params.append('workerId', filter.workerId);
      if (filter.status) params.append('status', filter.status);
      if (filter.fromDate) params.append('fromDate', filter.fromDate);
      if (filter.toDate) params.append('toDate', filter.toDate);
      const query = params.toString() ? `?${params.toString()}` : '';
      return this.request(`/worker-payments${query}`);
    }
    async getWorkerPaymentSummary() { return this.request('/worker-payments/summary'); }
    async getWorkerPaymentsPending() { return this.request('/worker-payments/pending'); }
    async getWorkerPayment(id) { return this.request(`/worker-payments/${id}`); }
    async getWorkerPaymentsByWorker(workerId) { return this.request(`/worker-payments/worker/${workerId}`); }
    async getMyWorkerPayments() { return this.request('/worker-payments/my-payments'); }
    async calculateWorkerPayment(data) { return this.request('/worker-payments/calculate', { method: 'POST', body: JSON.stringify(data) }); }
    async createWorkerPayment(data) { return this.request('/worker-payments', { method: 'POST', body: JSON.stringify(data) }); }
    async confirmWorkerPayment(id, data = {}) { return this.request(`/worker-payments/${id}/confirm`, { method: 'POST', body: JSON.stringify(data) }); }
    async cancelWorkerPayment(id) { return this.request(`/worker-payments/${id}`, { method: 'DELETE' }); }

    // FINANCIAL TRANSACTIONS (Combined view of all financial activities)
    async getFinancialTransactions(filter = {}) {
      const params = new URLSearchParams();
      if (filter.type) params.append('type', filter.type);
      if (filter.fromDate) params.append('fromDate', filter.fromDate);
      if (filter.toDate) params.append('toDate', filter.toDate);
      const query = params.toString() ? `?${params.toString()}` : '';
      return this.request(`/finance/transactions${query}`);
    }

    async getMessages() { return this.request('/messages'); }
    async getConversation(user1Id, user2Id) { return this.request(`/messages/conversation?user1Id=${user1Id}&user2Id=${user2Id}`); }
    async getMessagesByUser(userId) { return this.request(`/messages/user/${userId}`); }
    async getMessage(id) { return this.request(`/messages/${id}`); }
    async sendMessage(data) { return this.request('/messages', { method: 'POST', body: JSON.stringify(data) }); }
    async updateMessage(id, data) { return this.request(`/messages/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
    async markMessageAsRead(id) { return this.request(`/messages/${id}/read`, { method: 'PUT' }); }
    async markConversationAsRead(user1Id, user2Id) { return this.request(`/messages/conversation/read?user1Id=${user1Id}&user2Id=${user2Id}`, { method: 'PUT' }); }
    async deleteMessage(id) { return this.request(`/messages/${id}`, { method: 'DELETE' }); }
    async getSupervisorConversations(supervisorId) { return this.request(`/messages/supervisor/${supervisorId}/conversations`); }
    async getFarmerChatInfo(farmerId) { return this.request(`/messages/farmer/${farmerId}/supervisor-chat`); }
    
    // NOTIFICATIONS
    async getNotifications(userId) { return this.request(`/messages/user/${userId}`); }

    // PLANS (read-only)
    // The three FarmOps plans are a fixed system configuration. There are
    // deliberately no create/update/delete/toggle helpers: supervisors
    // cannot manage plans.
    async getSystemPlans() { return this.request('/plans/system'); }
    async getSupervisorPlans(supervisorId) {
      return this.request(`/plans/supervisor/${supervisorId}`);
    }
    async getSupervisorPlanCapacity(supervisorId) {
      return this.request(`/plans/supervisor/${supervisorId}/capacity`);
    }
    async getPlan(id) { return this.request(`/plans/${id}`); }

    // SUPERVISIONS
    async discoverSupervisors(filters = {}, cropArg = '') {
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
      return this.request(`/supervisions/discover${query}`);
    }
    async getSupervisorProfile(supervisorId) { return this.request(`/supervisions/supervisor/${supervisorId}/profile`); }
    async requestSupervision(data) { return this.request('/supervisions/request', { method: 'POST', body: JSON.stringify(data) }); }
    async getMyFarmerSupervisions() { return this.request('/supervisions/my-requests'); }
    async getMySupervisionStatus() { return this.request('/supervisions/my-status'); }
    async getMySupervisorSupervisions() { return this.request('/supervisions/incoming'); }
    async respondSupervisionRequest(id, data) { return this.request(`/supervisions/${id}/respond`, { method: 'PATCH', body: JSON.stringify(data) }); }
    async cancelSupervision(id, reason) { return this.request(`/supervisions/${id}/cancel`, { method: 'PATCH', body: JSON.stringify({ reason }) }); }

    // ONBOARDING STATUS (database-derived farm-access gate)
    async getOnboardingStatus() { return this.request('/onboarding/status'); }

    // DUMMY PAYMENT (demonstration only - no real money / gateway)
    async getPaymentStatus() { return this.request('/payments/status'); }
    async initiatePayment() { return this.request('/payments/initiate', { method: 'POST', body: '{}' }); }
    async confirmPayment(paymentId) {
      return this.request(`/payments/${paymentId}/confirm`, { method: 'POST', body: '{}' });
    }
    async getSupervisorConnectedFarmers() {
      return this.request('/payments/supervisor/farmers');
    }
    async getSupervisorPayments(supervisorId) {
      return supervisorId
        ? this.request(`/payments/supervisor/${supervisorId}`)
        : this.request('/payments/supervisor');
    }
    async getAdminPaymentTransactions() {
      return this.request('/payments/transactions');
    }
    async getAdminPaymentTransaction(id) {
      return this.request(`/payments/transactions/${id}`);
    }

    // PERMISSIONS
    async getPermissionMatrix() { return this.request('/permissions/matrix'); }
    async getModulesWithActions() { return this.request('/permissions/modules'); }
    async getRolePermissions(role) { return this.request(`/permissions/role/${role}`); }
    async checkPermission(module, action) { return this.request(`/permissions/check?module=${module}&action=${action}`); }
    async updateRolePermission(data) { return this.request('/permissions/role', { method: 'PATCH', body: JSON.stringify(data) }); }
    async bulkUpdateRolePermissions(data) { return this.request('/permissions/role/bulk', { method: 'POST', body: JSON.stringify(data) }); }
    async getUserPermissions(userId) { return this.request(`/permissions/user/${userId}`); }
    async setUserPermission(data) { return this.request('/permissions/user', { method: 'POST', body: JSON.stringify(data) }); }
    async removeUserPermission(userId, module, action) { return this.request(`/permissions/user/${userId}/${module}/${action}`, { method: 'DELETE' }); }
    async getRoles() { return this.request('/permissions/roles'); }
    async getModulesEnum() { return this.request('/permissions/modules/enum'); }
    async getActionsEnum() { return this.request('/permissions/actions/enum'); }

    // TECHNICAL ERRORS (for Technical Admin)
    async getTechnicalErrors() { return this.request('/technical-errors'); }
    async getTechnicalErrorStats() { return this.request('/technical-errors/stats'); }
    async getTechnicalError(id) { return this.request(`/technical-errors/${id}`); }
    async updateTechnicalErrorStatus(id, status, resolutionNote) {
      const body = { status };
      if (resolutionNote) body.resolutionNote = resolutionNote;
      return this.request(`/technical-errors/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) });
    }
    async addTechnicalErrorNote(id, note, addedBy) {
      return this.request(`/technical-errors/${id}/notes`, { method: 'POST', body: JSON.stringify({ note, addedBy }) });
    }
  }

  // Create and expose the api instance globally
  const api = new ApiClient();
  window.api = api;

  // Auth and route protection (must run after api is defined)
  (async function() {
    const PUBLIC_ROUTES = ['login', 'register', 'farm-details', 'my-supervision-plans', 'global', 'getting-started', 'complete-farmer-profile'];
    
    const currentPath = window.location.pathname;
    const isRootIndex = currentPath === '/' || currentPath === '/index.html' || currentPath.endsWith('/43_ByteFlow/frontend_V0/') || currentPath.endsWith('/43_ByteFlow/frontend_V0/index.html');
    
    const isPublicPage = PUBLIC_ROUTES.some(keyword => currentPath.includes(keyword)) || isRootIndex;
    
    if (isPublicPage) return;
    
    const userId = localStorage.getItem('userId');
    const userRole = localStorage.getItem('userRole');
    
    if (!userId || !userRole) {
      const pathParts = currentPath.split('/').filter(p => p && p !== '..');
      const frontendIndex = pathParts.indexOf('frontend_V0');
      let levelsUp;
      
      if (frontendIndex !== -1) {
        levelsUp = pathParts.length - frontendIndex - 2;
      } else {
        levelsUp = pathParts.length - 1;
      }
      
      const relativePath = (levelsUp > 0 ? '../'.repeat(levelsUp) : '') + 'global/index.html';
      window.location.href = relativePath;
    } else {
      const userStatus = localStorage.getItem('userStatus');
      const farmerProfileCompleted = localStorage.getItem('farmerProfileCompleted');
      
      // Farmer profile completion enforcement:
      // If a farmer hasn't completed their profile, prevent access to farmer dashboard & inner features
      if (userRole === 'Farmer' && farmerProfileCompleted === 'false') {
        const isCompleteProfilePage = currentPath.includes('complete-farmer-profile');
        if (!isCompleteProfilePage) {
          const pathParts = currentPath.split('/').filter(p => p && p !== '..');
          const frontendIndex = pathParts.indexOf('frontend_V0');
          let levelsUp = (frontendIndex !== -1) ? (pathParts.length - frontendIndex - 2) : (pathParts.length - 1);
          const prefix = (levelsUp > 0) ? '../'.repeat(levelsUp) : '';
          window.location.href = prefix + 'complete-farmer-profile/index.html';
          return;
        }
      }

      // Supervisor verification check
      if (userRole === 'Supervisor' && userStatus !== 'VERIFIED' && userStatus !== 'active') {
        const isVerificationPage = currentPath.includes('supervisor-verification');
        if (!isVerificationPage) {
          const pathParts = currentPath.split('/').filter(p => p && p !== '..');
          const frontendIndex = pathParts.indexOf('frontend_V0');
          let levelsUp = (frontendIndex !== -1) ? (pathParts.length - frontendIndex - 2) : (pathParts.length - 1);
          const prefix = (levelsUp > 0) ? '../'.repeat(levelsUp) : '';
          window.location.href = prefix + 'supervisor-verification/index.html';
          return;
        }
      }

      // Farmer onboarding gate: a farmer whose supervisor allocation is not yet
      // accepted AND paid cannot use farm-management features. This is the
      // frontend counterpart to the backend FarmerOnboardingGuard - it stops
      // direct-URL navigation to locked feature pages.
      if (userRole === 'Farmer') {
        const ONBOARDING_ALLOWED = [
          'farmer-dashboard', 'complete-farmer-profile', 'profile-settings-farmer',
          'find-supervisors', 'select-subscription', 'my-supervision-plans',
          'farmer-payment', 'global', 'login', 'register', 'getting-started',
        ];
        const onAllowedPage = ONBOARDING_ALLOWED.some(keyword => currentPath.includes(keyword));
        if (!onAllowedPage) {
          let locked = false;
          try {
            const status = await api.getOnboardingStatus();
            locked = !!(status && status.locked);
          } catch (e) {
            locked = true; // fail closed: restrict access until verified
          }
          if (locked) {
            const pathParts = currentPath.split('/').filter(p => p && p !== '..');
            const frontendIndex = pathParts.indexOf('frontend_V0');
            const levelsUp = (frontendIndex !== -1)
              ? (pathParts.length - frontendIndex - 2)
              : (pathParts.length - 1);
            const prefix = (levelsUp > 0) ? '../'.repeat(levelsUp) : '';
            window.location.href = prefix + 'farmer-dashboard/index.html?locked=1';
            return;
          }
        }
      }

      const dashboardRoles = {
        'farmer-dashboard': 'Farmer',
        'complete-farmer-profile': 'Farmer',
        'crop-planning': 'Farmer',
        'farmer-issue-dashboard': 'Farmer',
        'farmer-wages-management': 'Farmer',
        'report-new-issue-farmer': 'Farmer',
        'worker-management-farmer': 'Farmer',
        'worker-details-farmer': 'Farmer',
        'profile-settings-farmer': 'Farmer',
        'task-details-farmer': 'Farmer',
        'edit-task-farmer': 'Farmer',
        'attendance-management': 'Farmer',
        'worker-dashboard': 'Worker',
        'worker-attendance': 'Worker',
        'worker-wages': 'Worker',
        'reported-issue-worker': 'Worker',
        'report-new-issue-worker': 'Worker',
        'supervisor-dashboard': 'Supervisor',
        'supervisor-analytics': 'Supervisor',
        'supervisor-crop-timelines': 'Supervisor',
        'settings-supervisor': 'Supervisor',
        'inspect-supervisor': 'Supervisor',
        'super-admin-dashboard': ['Superuser', 'Admin', 'MasterAdmin'],
        'super-admin-accounts': ['Superuser', 'Admin', 'MasterAdmin'],
        'super-admin-users': ['Superuser', 'Admin', 'MasterAdmin'],
        'super-admin-permissions': ['Superuser', 'Admin', 'MasterAdmin'],
        'super-admin-audit': ['Superuser', 'Admin', 'MasterAdmin'],
        'super-admin-escalations': ['Superuser', 'Admin', 'MasterAdmin'],
        'admin-dashboard': 'Admin',
        'admin3-dashboard': 'Admin3',
        'user-management': 'Admin',
        'roles-permissions': 'Admin',
        'technical-admin-dashboard': 'TechnicalAdmin',
        'verification-admin-dashboard': 'SupervisorVerificationAdmin',
        'operations-admin-dashboard': 'OperationsAdmin',
      };
      
      const rolePaths = {
        'Farmer': 'farmer-dashboard',
        'Worker': 'worker-dashboard',
        'Supervisor': 'supervisor-dashboard',
        'Superuser': 'super-admin-dashboard',
        'Admin3': 'admin3-dashboard',
        'Admin': 'admin-dashboard',
        'TechnicalAdmin': 'technical-admin-dashboard',
        'SupervisorVerificationAdmin': 'verification-admin-dashboard',
        'OperationsAdmin': 'operations-admin-dashboard',
      };
      
      const currentSegments = currentPath.split('/').filter(Boolean);
      for (const [route, allowedRole] of Object.entries(dashboardRoles)) {
        const allowedRoles = Array.isArray(allowedRole) ? allowedRole : [allowedRole];
        const isOnRoute = currentSegments.some(seg => seg === route || seg.startsWith(route + '-'));
        if (isOnRoute && !allowedRoles.includes(userRole)) {
          console.warn(`Access denied: ${userRole} attempting to access ${allowedRoles.join('/')} dashboard`);
          
          const pathParts = currentPath.split('/').filter(p => p && p !== '..');
          const frontendIndex = pathParts.indexOf('frontend_V0');
          let levelsUp = (frontendIndex !== -1) ? (pathParts.length - frontendIndex - 2) : (pathParts.length - 1);
          const prefix = (levelsUp > 0) ? '../'.repeat(levelsUp) : '';
          
          const correctRoute = rolePaths[userRole];
          window.location.href = prefix + (correctRoute ? `${correctRoute}/index.html` : 'global/index.html');
          break;
        }
      }
    }
  })();