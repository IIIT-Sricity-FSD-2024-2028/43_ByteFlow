const KEYS = {
  token: 'accessToken',
  userId: 'userId',
  role: 'userRole',
  email: 'userEmail',
  name: 'userName',
  status: 'userStatus',
  farmerProfileCompleted: 'farmerProfileCompleted',
};

export const LANDING_URL = '/select-role';

export function getSession() {
  return {
    token: localStorage.getItem(KEYS.token),
    userId: Number(localStorage.getItem(KEYS.userId)) || null,
    role: localStorage.getItem(KEYS.role),
    email: localStorage.getItem(KEYS.email),
    name: localStorage.getItem(KEYS.name),
    status: localStorage.getItem(KEYS.status),
  };
}

export function saveSession({ accessToken, user }) {
  localStorage.setItem(KEYS.token, accessToken || '');
  localStorage.setItem(KEYS.userId, String(user.id));
  localStorage.setItem(KEYS.role, user.role || '');
  localStorage.setItem(KEYS.email, user.email || '');
  localStorage.setItem(KEYS.name, user.name || '');
  localStorage.setItem(KEYS.status, user.status || '');
  localStorage.setItem(KEYS.farmerProfileCompleted, String(Boolean(user.farmerProfileCompleted)));
}

export function clearSession() {
  Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
}

export function setSessionUser(user, extra = {}) {
  if (!user || user.id === undefined || user.id === null) return;
  localStorage.setItem(KEYS.userId, String(user.id));
  localStorage.setItem(KEYS.role, user.role || '');
  localStorage.setItem(KEYS.name, user.name || '');
  localStorage.setItem(KEYS.email, user.email || '');
  localStorage.setItem(KEYS.status, user.status || '');
  localStorage.setItem(KEYS.farmerProfileCompleted, String(Boolean(user.farmerProfileCompleted)));
  Object.entries(extra).forEach(([key, value]) => localStorage.setItem(key, String(value)));
}

export function isAuthenticated() {
  const { token, userId, role } = getSession();
  return Boolean(token && userId && role);
}
