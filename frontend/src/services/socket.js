/**
 * ByteFlow socket service — offline build.
 *
 * No `io` SDK is loaded and no WebSocket connection is opened: this frontend is
 * self-contained. Instead this acts as an in-process event bus so pages that
 * subscribe to `*.change` events and emit updates keep working deterministically.
 * `ensureSocketConnected` / `ensureIoLoaded` resolve immediately.
 */
import { setSessionUser as persistSessionUser } from './storage';

let _role = localStorage.getItem('userRole') || 'Worker';
let _userId = localStorage.getItem('userId') || '';

const listeners = new Map();

function all(cb) {
  const set = listeners.get('__any__');
  if (set) {
    for (const fn of set) {
      try {
        fn(cb);
      } catch (e) {
        console.error('socket handler error:', e);
      }
    }
  }
}

export function getRole() {
  return _role;
}

export function getUserId() {
  return _userId;
}

export function setSessionUser(user, extra = {}) {
  persistSessionUser(user, extra);
  if (user) {
    if (user.role) _role = user.role;
    if (user.id != null) _userId = String(user.id);
  }
}

/**
 * No-op in offline mode — there is no backend farmer user to auto-create.
 * Kept for API parity with frontend_V0 ApiClient.ensureFarmerUser.
 */
export async function ensureFarmerUser() {
  return null;
}

export function ensureIoLoaded() {
  return Promise.resolve(true);
}

export function ensureSocketConnected() {
  return Promise.resolve(true);
}

export function registerSocket(role, userId) {
  if (role) _role = role;
  if (userId != null && userId !== '') _userId = String(userId);
  return true;
}

export function on(event, callback) {
  if (!listeners.has(event)) {
    listeners.set(event, new Set());
  }
  listeners.get(event).add(callback);
  return () => off(event, callback);
}

export function off(event, callback) {
  if (!listeners.has(event)) return;
  if (callback) {
    listeners.get(event).delete(callback);
  } else {
    listeners.delete(event);
  }
}

export function emit(event, data) {
  const set = listeners.get(event);
  if (set) {
    for (const fn of set) {
      try {
        fn(data);
      } catch (e) {
        console.error('socket handler error:', e);
      }
    }
  }
  all({ event, data });
}

export function flushMessageQueue() {
  return true;
}

export function enableAutoRefresh(callbacks = {}) {
  if (callbacks.users) on('users:change', callbacks.users);
  if (callbacks.tasks) on('tasks:change', callbacks.tasks);
  if (callbacks.crops) on('crops:change', callbacks.crops);
  if (callbacks.resources) on('resources:change', callbacks.resources);
  if (callbacks.issues) on('issues:change', callbacks.issues);
}

export function disableAutoRefresh() {
  listeners.clear();
}

export function disconnectSocket() {
  listeners.clear();
}

export default {
  on,
  off,
  emit,
  registerSocket,
  ensureSocketConnected,
  enableAutoRefresh,
  disableAutoRefresh,
  flushMessageQueue,
  getRole,
  getUserId,
  setSessionUser,
  ensureFarmerUser,
  ensureIoLoaded,
  disconnectSocket,
};
