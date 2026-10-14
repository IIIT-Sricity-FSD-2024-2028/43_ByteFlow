import { io } from 'socket.io-client';
import { getSession } from './storage';

let socket = null;

export function connectSocket() {
  if (socket) return socket;
  const { role, userId } = getSession();
  socket = io(import.meta.env.VITE_WS_URL || window.location.origin, {
    query: { role, userId },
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
