// The only place Technical Admin talks to the backend. One group per controller.
import { request } from '../../services/apiClient';

// TechnicalErrorsController (repository: TechnicalError)
export const errorApi = {
  list: () => request('/technical-errors'),
  get: (id) => request(`/technical-errors/${id}`),
  setStatus: ({ id, status }) => request(`/technical-errors/${id}/status`, { method: 'PATCH', body: { status } }),
  addNote: ({ id, note, addedBy }) => request(`/technical-errors/${id}/notes`, { method: 'POST', body: { note, addedBy } }),
};

// SecurityEventsController (repository: SecurityEvent)
export const securityApi = {
  list: () => request('/security-events'),
};

// TechnicalAdminController: computed by the server, not stored in a table
export const monitorApi = {
  health: () => request('/technical-admin/health'),
  apiMetrics: () => request('/technical-admin/api-metrics'),
  configuration: () => request('/technical-admin/configuration'),
};
