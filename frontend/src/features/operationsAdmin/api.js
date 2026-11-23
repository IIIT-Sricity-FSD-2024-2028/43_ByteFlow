// The only place Operations Admin talks to the backend: OperationsController,
// roles OperationsAdmin and Superuser.
import { request } from '../../services/apiClient';

// The controller answers "not found" with HTTP 200 and { success: false }; treat that as an error.
async function call(path, options) {
  const data = await request(`/operations${path}`, options);
  if (data && typeof data === 'object' && data.success === false) {
    throw new Error(data.message || 'The server could not do that.');
  }
  return data;
}

const query = (params) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') q.set(key, String(value));
  });
  const text = q.toString();
  return text ? `?${text}` : '';
};
const patch = (path, body) => call(path, { method: 'PATCH', body });
const post = (path, body) => call(path, { method: 'POST', body });

// Repository: SystemError
export const errorApi = {
  list: (filters = {}) => call(`/system-errors${query(filters)}`),
  get: (id) => call(`/system-errors/${id}`),
  setStatus: ({ id, status }) => patch(`/system-errors/${id}/status`, { status }),
  assign: ({ id, assignedTo, note }) => patch(`/system-errors/${id}/assign`, { assignedTo, note: note || undefined }),
  resolve: ({ id, resolutionNotes }) => patch(`/system-errors/${id}/resolve`, { resolutionNotes }),
  addNote: ({ id, note }) => post(`/system-errors/${id}/notes`, { note }),
};

// Repository: OperationalIncident
export const incidentApi = {
  list: (filters = {}) => call(`/incidents${query({ limit: 10, ...filters })}`),
  get: (id) => call(`/incidents/${id}`),
  create: (incident) => post('/incidents', incident),
  setStatus: ({ id, status, note }) => patch(`/incidents/${id}/status`, { status, note: note || undefined }),
  // The server expects `owner`; the old page sent `assignTo`, so every assign failed.
  assign: ({ id, owner, note }) => patch(`/incidents/${id}/assign`, { owner, note: note || undefined }),
  resolve: ({ id, resolutionNotes }) => patch(`/incidents/${id}/resolve`, { resolutionNotes }),
  addNote: ({ id, note }) => post(`/incidents/${id}/notes`, { note }),
};

// Repository: OperationalAlert
export const alertApi = {
  list: (filters = {}) => call(`/alerts${query({ limit: 100, ...filters })}`),
  get: (id) => call(`/alerts/${id}`),
  setStatus: ({ id, status, note }) => patch(`/alerts/${id}/status`, { status, note: note || undefined }),
};

// Computed by the server, not stored in a table
export const monitorApi = {
  overview: () => call('/dashboard'),
  health: () => call('/system-health'),
};
