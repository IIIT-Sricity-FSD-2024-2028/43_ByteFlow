/**
 * ByteFlow session storage — single source of truth for localStorage keys.
 * Same keys as frontend_V0/api-client.js.
 */

const KEYS = {
  userId: 'userId',
  userRole: 'userRole',
  userName: 'userName',
  userEmail: 'userEmail',
  accessToken: 'accessToken',
  userStatus: 'userStatus',
  farmerProfileCompleted: 'farmerProfileCompleted',
  assignedFarmerId: 'assignedFarmerId',
  chatWithUserId: 'chatWithUserId',
  chatWithUserName: 'chatWithUserName',
  chatWithPlanTitle: 'chatWithPlanTitle',
  farmerAutoCredentials: 'farmerAutoCredentials',
};

export function get(key) {
  return localStorage.getItem(key);
}

export function set(key, value) {
  if (value === undefined || value === null) {
    localStorage.removeItem(key);
    return;
  }
  localStorage.setItem(key, String(value));
}

export function remove(key) {
  localStorage.removeItem(key);
}

/** Persist a logged-in user session (mirrors ApiClient.setSessionUser storage writes). */
export function setSessionUser(user, extra = {}) {
  if (!user || !user.id) return;
  set(KEYS.userId, user.id);
  set(KEYS.userRole, user.role || 'Farmer');
  set(KEYS.userName, user.name || '');
  set(KEYS.userEmail, user.email || extra.email || '');
  set(KEYS.userStatus, user.status || 'active');
  if (extra.password) {
    localStorage.setItem(
      KEYS.farmerAutoCredentials,
      JSON.stringify({ email: user.email || extra.email || '', password: extra.password }),
    );
  }
}

export function clearAll() {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
}

export function isLoggedIn() {
  return Boolean(localStorage.getItem(KEYS.userId) && localStorage.getItem(KEYS.userRole));
}

/** URL that boots the app straight into the Getting Started landing page. */
export const LANDING_URL = '/?page=getting-started';

export const storageKeys = KEYS;
export default { get, set, remove, setSessionUser, clearAll, isLoggedIn, keys: KEYS };
