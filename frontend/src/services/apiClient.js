/**
 * ByteFlow API client — offline build.
 *
 * The network layer is disabled by design: this frontend ships standalone with no
 * backend dependency. `request` resolves against the in-memory `mockData` store
 * (see services/mockData.js), keeping every page renderable with seed data.
 *
 * The public API (request, get/post/put/patch/del, requestRaw, cache helpers,
 * session-expiry handling) is unchanged so every existing call site keeps working.
 */
import { requestMock } from './mockData';
import { LANDING_URL } from './storage';

export const API_BASE_URL = ''; // offline — no backend host
export const WS_URL = ''; // no WebSocket server

const GET_CACHE_TTL_MS = 50; // tiny TTL so local mutations are visible within the demo

export class SessionExpiredError extends Error {
  constructor(serverMessage) {
    super(serverMessage || 'Your session has expired. Please log in again.');
    this.name = 'SessionExpiredError';
    this.serverMessage = serverMessage || '';
  }
}

const _getCache = new Map();

export function getRole() {
  return localStorage.getItem('userRole') || 'Worker';
}

export function getUserId() {
  return localStorage.getItem('userId') || '';
}

export function invalidateCacheFor(endpoint) {
  const prefix = endpoint.split('?')[0];
  for (const key of _getCache.keys()) {
    if (key.endsWith(prefix) || key.includes(prefix)) {
      _getCache.delete(key);
    }
  }
}

export function clearCache() {
  _getCache.clear();
}

export function handleSessionExpired() {
  console.warn('Session expired - redirecting to landing');
  localStorage.removeItem('userId');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userName');
  localStorage.removeItem('userEmail');
  localStorage.removeItem('accessToken');
  window.location.href = LANDING_URL;
}

export async function request(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const cacheKey = `${method} ${endpoint}`;

  if (method === 'GET') {
    const cached = _getCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < GET_CACHE_TTL_MS) {
      return cached.data;
    }
  }

  // Writes invalidate the GET cache so subsequent reads see the mutation.
  if (method !== 'GET') clearCache();

  const data = await requestMock(endpoint, options);

  if (method === 'GET') {
    _getCache.set(cacheKey, { ts: Date.now(), data });
  }

  return data;
}

/** Raw-ish helper (no real network). Resolves with { status, ok, data }. */
export async function requestRaw(endpoint, options = {}) {
  const data = await request(endpoint, options);
  return { status: 200, ok: true, data };
}

export const get = (endpoint, options = {}) => request(endpoint, { ...options, method: 'GET' });
export const post = (endpoint, body, options = {}) =>
  request(endpoint, { ...options, method: 'POST', body: JSON.stringify(body) });
export const put = (endpoint, body, options = {}) =>
  request(endpoint, { ...options, method: 'PUT', body: JSON.stringify(body) });
export const patch = (endpoint, body, options = {}) =>
  request(endpoint, { ...options, method: 'PATCH', body: body === undefined ? undefined : JSON.stringify(body) });
export const del = (endpoint, options = {}) => request(endpoint, { ...options, method: 'DELETE' });

export default { request, get, post, put, patch, del, requestRaw, invalidateCacheFor, clearCache, getRole, getUserId, handleSessionExpired, SessionExpiredError };
