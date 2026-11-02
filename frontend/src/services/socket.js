import { io } from 'socket.io-client';
import { getSession, setSessionUser as persistSessionUser } from './storage';

let socket = null;

export function connectSocket() {
  if (socket) return socket;
  const { role, userId, token } = getSession();
  socket = io(import.meta.env.VITE_WS_URL || window.location.origin, {
    // The server derives identity from this signed token; role/userId are sent
    // only for presence display and are ignored for room membership.
    auth: { token: token || undefined },
    query: { role, userId, token: token || undefined },
    transports: ['websocket', 'polling'],
  });
  socket.on('connect', () => socket.emit('register', { role, userId }));
  return socket;
}

export function onSocket(event, handler) {
  const active = connectSocket();
  active.on(event, handler);
  return () => active.off(event, handler);
}

export function emitSocket(event, payload) {
  connectSocket().emit(event, payload);
}

export function offSocket(event, handler) {
  if (socket) socket.off(event, handler);
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

/* ---------------------------------------------------------------------------
   Parity helpers for pages written against the in-process event bus version of
   this module. Listeners are registered on the socket *and* kept locally, so a
   page that emits an update after a mutation still refreshes its own listeners.
--------------------------------------------------------------------------- */

const localListeners = new Map();

export function getRole() {
  return getSession().role || '';
}

export function getUserId() {
  return getSession().userId || '';
}

export function ensureSocketConnected() {
  connectSocket();
  return Promise.resolve(true);
}

export function ensureIoLoaded() {
  return Promise.resolve(true);
}

export function registerSocket(role, userId) {
  emitSocket('register', { role, userId });
  return true;
}

export function setSessionUser(user, extra = {}) {
  persistSessionUser(user, extra);
  if (user) emitSocket('register', { role: user.role, userId: user.id });
}

export async function ensureFarmerUser() {
  return null;
}

export function on(event, handler) {
  if (!localListeners.has(event)) localListeners.set(event, new Set());
  localListeners.get(event).add(handler);
  const unsubscribe = onSocket(event, handler);
  return () => {
    off(event, handler);
    return unsubscribe();
  };
}

export function off(event, handler) {
  if (handler) {
    localListeners.get(event)?.delete(handler);
  } else {
    localListeners.delete(event);
  }
  offSocket(event, handler);
}

export function emit(event, data) {
  emitSocket(event, data);
  localListeners.get(event)?.forEach((handler) => {
    try {
      handler(data);
    } catch (error) {
      console.error('socket handler error:', error);
    }
  });
}

export function enableAutoRefresh(callbacks = {}) {
  Object.entries(callbacks).forEach(([key, handler]) => {
    if (handler) on(`${key}:change`, handler);
  });
}

export function disableAutoRefresh() {
  localListeners.clear();
}

export function flushMessageQueue() {
  return true;
}
