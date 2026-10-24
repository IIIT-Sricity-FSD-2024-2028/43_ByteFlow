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

/**
 * Dev/test-only simulated work date. It lives in sessionStorage (per tab), is
 * never used for authorization, and is ignored by the backend unless
 * ALLOW_TEST_DATE=true.
 */
export function getTestDate() {
  return sessionStorage.getItem('testDate');
}

export function setTestDate(date) {
  if (date) sessionStorage.setItem('testDate', date);
  else sessionStorage.removeItem('testDate');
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

// True only for a signed JWT that hasn't expired. Old offline "demo-token-…"
// sessions and expired tokens are rejected by the API, so treat them as
// logged out instead of letting pages load and fail with 401s.
export function hasValidToken() {
  const token = localStorage.getItem(KEYS.token);
  const parts = (token || '').split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !payload.exp || payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export function isAuthenticated() {
  const { userId, role } = getSession();
  return Boolean(hasValidToken() && userId && role);
}
