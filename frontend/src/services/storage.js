const KEYS = {
  token: 'accessToken',
  userId: 'userId',
  role: 'userRole',
  email: 'userEmail',
  name: 'userName',
  status: 'userStatus',
  farmerProfileCompleted: 'farmerProfileCompleted',
};

export const LANDING_URL = '/login';

/*
 * These roles have no localStorage: their session lives in the Redux store (see
 * app/store.js). A copy is kept in sessionStorage so a page refresh can restore
 * the store instead of signing the user out. The other roles are not converted yet.
 */
const MEMORY_ONLY_ROLES = ['Farmer', 'Worker', 'Supervisor', 'SupervisorVerificationAdmin', 'TechnicalAdmin', 'OperationsAdmin', 'Superuser'];
const MEMORY_SESSION_KEY = 'memorySession';
let memory = null;

export const isMemoryOnlyRole = (role) => MEMORY_ONLY_ROLES.includes(role);

function isTokenUsable(token) {
  const parts = (token || '').split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !payload.exp || payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

function readPersistedSession() {
  try {
    const raw = sessionStorage.getItem(MEMORY_SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session?.accessToken || !session?.user || !isTokenUsable(session.accessToken)) {
      sessionStorage.removeItem(MEMORY_SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    sessionStorage.removeItem(MEMORY_SESSION_KEY);
    return null;
  }
}

function writePersistedSession(session) {
  try {
    sessionStorage.setItem(MEMORY_SESSION_KEY, JSON.stringify(session));
  } catch {
    /* storage unavailable: the session still lives in memory */
  }
}

function removePersistedSession() {
  try {
    sessionStorage.removeItem(MEMORY_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function connectMemorySession(connection) {
  memory = connection;
  // Remove what older builds saved.
  ['registrationUser', 'testDate'].forEach((key) => sessionStorage.removeItem(key));
  if (isMemoryOnlyRole(localStorage.getItem(KEYS.role))) clearStoredSession();

  // Restore the session before the first render so the route guards see it.
  const restored = readPersistedSession();
  if (restored) connection.start(restored);

  // Mirror every later session change (login, register, profile update, logout)
  // into sessionStorage so a page refresh can restore it again.
  if (typeof connection.subscribe === 'function') {
    let lastAccount = connection.read();
    connection.subscribe(() => {
      const account = connection.read();
      if (account === lastAccount) return;
      lastAccount = account;
      if (account?.token && account?.user && isMemoryOnlyRole(account.user.role)) {
        writePersistedSession({ accessToken: account.token, user: account.user });
      } else {
        removePersistedSession();
      }
    });
  }
}

function clearStoredSession() {
  Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
}

function memorySession() {
  const session = memory?.read();
  return session?.token ? session : null;
}

export function getSession() {
  const inMemory = memorySession();
  if (inMemory) {
    const { id, role, email, name, status } = inMemory.user;
    const { farmerProfileCompleted } = inMemory.user;
    return { token: inMemory.token, userId: id, role, email, name, status, farmerProfileCompleted };
  }
  return {
    token: localStorage.getItem(KEYS.token),
    userId: Number(localStorage.getItem(KEYS.userId)) || null,
    role: localStorage.getItem(KEYS.role),
    email: localStorage.getItem(KEYS.email),
    name: localStorage.getItem(KEYS.name),
    status: localStorage.getItem(KEYS.status),
    farmerProfileCompleted: localStorage.getItem(KEYS.farmerProfileCompleted) !== 'false',
  };
}

export function saveSession({ accessToken, user }) {
  if (isMemoryOnlyRole(user.role) && memory) {
    clearStoredSession();
    memory.start({ accessToken, user });
    return;
  }
  if (memorySession()) memory.end();
  localStorage.setItem(KEYS.token, accessToken || '');
  localStorage.setItem(KEYS.userId, String(user.id));
  localStorage.setItem(KEYS.role, user.role || '');
  localStorage.setItem(KEYS.email, user.email || '');
  localStorage.setItem(KEYS.name, user.name || '');
  localStorage.setItem(KEYS.status, user.status || '');
  localStorage.setItem(KEYS.farmerProfileCompleted, String(Boolean(user.farmerProfileCompleted)));
}

export function clearSession() {
  if (memorySession()) memory.end();
  clearStoredSession();
}

/**
 * Dev/test-only simulated work date. It lives in the Redux store, is never used
 * for authorization, and is ignored by the backend unless ALLOW_TEST_DATE=true.
 */
export function getTestDate() {
  return memory?.testDate() || null;
}

/** Change some fields of the signed-in user (name, email, status...). */
export function patchSessionUser(changes) {
  const { userId, token, ...current } = getSession();
  if (userId) setSessionUser({ ...current, id: userId, ...changes });
}

export function setSessionUser(user, extra = {}) {
  if (!user || user.id === undefined || user.id === null) return;
  const inMemory = memorySession();
  if (inMemory) {
    // Never write these roles to localStorage, and ignore a late answer for a previous user.
    if (Number(inMemory.user.id) === Number(user.id)) memory.update(user);
    return;
  }
  if (isMemoryOnlyRole(user.role)) return;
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
  const { token } = getSession();
  return isTokenUsable(token);
}

export function isAuthenticated() {
  const { userId, role } = getSession();
  return Boolean(hasValidToken() && userId && role);
}
