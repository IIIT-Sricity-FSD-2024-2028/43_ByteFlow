// Backend calls for smart crop planning. Only thunks call these.
import { request } from '../../services/apiClient';

const base = '/crop-planning';
const post = (path, body) => request(`${base}${path}`, { method: 'POST', body, retries: 0 });

export const cropPlanningApi = {
  // reference data
  referenceMeta: () => request(`${base}/reference/meta`),
  refCrops: () => request(`${base}/reference/crops`),

  // plots and soil tests
  land: ({ planId, cropId, unit } = {}) => {
    const query = new URLSearchParams(
      Object.entries({ planId, cropId, unit }).filter(([, v]) => v !== undefined && v !== null && v !== ''),
    ).toString();
    return request(`${base}/land${query ? `?${query}` : ''}`);
  },
  plots: () => request(`${base}/plots`),
  createPlot: (body) => post('/plots', body),
  updatePlot: ({ id, ...body }) => request(`${base}/plots/${id}`, { method: 'PUT', body, retries: 0 }),
  deletePlot: (id) => request(`${base}/plots/${id}`, { method: 'DELETE', retries: 0 }),
  soilTests: (plotId) => request(`${base}/soil-tests${plotId ? `?plotId=${encodeURIComponent(plotId)}` : ''}`),
  createSoilTest: ({ plotId, ...body }) => post(`/plots/${plotId}/soil-tests`, body),
  updateSoilTest: ({ id, ...body }) => request(`${base}/soil-tests/${id}`, { method: 'PUT', body, retries: 0 }),
  deleteSoilTest: (id) => request(`${base}/soil-tests/${id}`, { method: 'DELETE', retries: 0 }),

  // checks
  assess: (body) => post('/assess', body),
  recommend: (body) => post('/recommendations', body),
  preview: (body) => post('/timeline-preview', body),

  // plans
  plans: (filters = {}) => {
    const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== undefined && v !== '')).toString();
    return request(`${base}/plans${query ? `?${query}` : ''}`);
  },
  plan: (id) => request(`${base}/plans/${id}`),
  createPlan: (body) => post('/plans', body),
  updatePlan: ({ id, ...body }) => request(`${base}/plans/${id}`, { method: 'PUT', body, retries: 0 }),
  deletePlan: (id) => request(`${base}/plans/${id}`, { method: 'DELETE', retries: 0 }),
  planAction: ({ id, action, body }) => post(`/plans/${id}/${action}`, body || {}),
  progress: ({ id, activityId, ...body }) =>
    request(`${base}/plans/${id}/progress/${encodeURIComponent(activityId)}`, { method: 'PATCH', body, retries: 0 }),

  // history and reports
  history: (filters = {}) => {
    const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== undefined && v !== '')).toString();
    return request(`${base}/history${query ? `?${query}` : ''}`);
  },
  supervisedFarmers: (supervisorId) => request(`/users/supervisor/${supervisorId}/farmers`),
  farmerReport: (farmerId) => request(`${base}/reports/farmers/${farmerId}`),
};
