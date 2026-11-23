// The only place Super Admin talks to the backend. Groups follow the repositories.
import { request } from '../../services/apiClient';

const listOf = (data, ...keys) => {
  if (Array.isArray(data)) return data;
  for (const key of keys) if (Array.isArray(data?.[key])) return data[key];
  return [];
};
const send = (method) => (path, body) => request(path, { method, body });
const [post, put, patch, del] = ['POST', 'PUT', 'PATCH', 'DELETE'].map(send);

// Repository: User. AdminController (/admin/accounts, /admin/users/search) and UsersController (/users).
export const userApi = {
  all: async () => listOf(await request('/users'), 'users'),
  search: async () => listOf(await request('/admin/users/search?limit=1000'), 'users'),
  createUser: (user) => post('/users', user),
  updateUser: ({ id, ...changes }) => put(`/users/${id}`, changes),
  deleteUser: (id) => del(`/users/${id}`),

  admins: async () => listOf(await request('/admin/accounts'), 'admins', 'accounts', 'users'),
  createAdmin: (admin) => post('/admin/accounts', admin),
  updateAdmin: ({ id, ...changes }) => put(`/admin/accounts/${id}`, changes),
  setAdminStatus: ({ id, status }) => patch(`/admin/accounts/${id}/status`, { status }),
  deleteAdmin: (id) => del(`/admin/accounts/${id}`),
};

// Repository: AdminAuditLog (AdminController)
export const auditApi = {
  page: async (offset, limit) => {
    const data = await request(`/admin/audit-logs?limit=${limit}&offset=${offset}`);
    return { logs: data?.logs || [], total: data?.total || 0 };
  },
};

// Repository: Escalation (AdminController)
export const escalationApi = {
  list: async () => listOf(await request('/admin/escalations'), 'escalations'),
  resolve: ({ id, resolution }) => patch(`/admin/escalations/${id}/resolve`, { resolution }),
};

// Repository: Permission (PermissionsController)
export const permissionApi = {
  matrix: () => request('/permissions/matrix'),
  saveRole: ({ role, permissions }) => post('/permissions/role/bulk', { role, permissions }),
};

// Repository: Payment (PaymentsController, with AdminController as a fallback)
export const transactionApi = {
  async list() {
    try {
      return listOf(await request('/payments/transactions'), 'transactions', 'payments', 'result');
    } catch {
      return listOf(await request('/admin/transactions'), 'transactions', 'payments', 'result');
    }
  },
  async get(id) {
    try {
      const one = await request(`/payments/transactions/${encodeURIComponent(id)}`);
      if (one && typeof one === 'object' && !Array.isArray(one) && (one.id || one.txnId)) return one;
    } catch {
      // look it up in the full list below
    }
    const all = await transactionApi.list();
    const found = all.find((t) => String(t.id) === String(id) || String(t.txnId).toLowerCase() === String(id).toLowerCase());
    if (!found) throw new Error(`No payment record matching "${id}" was found in the system.`);
    return found;
  },
};

// Calculated by the server, not a table
export const overviewApi = {
  get: () => request('/admin/overview'),
};
