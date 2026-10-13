import { io } from 'socket.io-client';

const WS_URL = window.BYTEFLOW_WS_URL || window.location.origin;

class SocketService {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
    this.connected = false;
    this.messageQueue = [];
    this.role = null;
    this.userId = null;
  }

  getSocket() {
    if (!this.socket) {
      this.role = localStorage.getItem('userRole') || 'Farmer';
      this.userId = localStorage.getItem('userId');
      
      this.socket = io(WS_URL, {
        query: { 
          role: this.role, 
          userId: this.userId ? parseInt(this.userId) : undefined 
        },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      });

      this.socket.on('connect', () => {
        this.connected = true;
        console.log('Socket.io connected:', this.socket.id);
        this.flushMessageQueue();
      });

      this.socket.on('disconnect', () => {
        console.log('Socket.io disconnected');
        this.connected = false;
      });

      this.socket.on('connect_error', (error) => {
        console.log('Socket.io connection error:', error.message);
      });

      this.socket.onAny((eventName, data) => {
        try {
          const listeners = this.listeners.get(eventName);
          if (listeners) {
            listeners.forEach(callback => callback(data));
          }
        } catch (e) {
          console.error('Socket event handler error:', e);
        }
      });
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
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    this.getSocket();
  }

  off(event, callback) {
    if (callback) {
      this.listeners.get(event)?.delete(callback);
    } else {
      this.listeners.delete(event);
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
    this.role = role;
    this.userId = userId;
    const registrationData = { role, userId: userId ? parseInt(userId) : undefined };
    if (this.socket && this.connected) {
      this.socket.emit('register', registrationData);
    } else {
      this.messageQueue.push({ event: 'register', data: registrationData });
      this.getSocket();
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
      this.listeners.clear();
      this.messageQueue = [];
    }
  }

  isConnected() {
    return this.connected;
  }
}

export const socketService = new SocketService();
export default socketService;