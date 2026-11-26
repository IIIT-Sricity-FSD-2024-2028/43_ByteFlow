// Selectors for state.auth. Prefer these over reading the slice inline so the
// shape can change in one place.
//
// Note on the signed-in user: it is hydrated into state.currentUser.user from
// GET /auth/me, with state.auth.account.user mirroring it for the session.
// `selectUser` resolves that in one place so a page never has to know which of
// the two it wants.
import { createSelector } from '@reduxjs/toolkit';

export const selectAccount = (state) => state.auth.account;
/** The session copy of the user (written on login and by the hydration thunk). */
export const selectSessionUser = (state) => state.auth.account.user;
export const selectLogin = (state) => state.auth.login;
export const selectPasswordReset = (state) => state.auth.passwordReset;
export const selectAdminLogin = (state) => state.auth.adminLogin;
export const selectTestDate = (state) => state.auth.clock.testDate;

/**
 * The signed-in user. state.currentUser holds the richer hydrated profile;
 * the account copy covers the first paint after login and the roles whose
 * session is not hydrated.
 */
export const selectUser = (state) => state.currentUser?.user || state.auth.account.user || null;

export const selectUserId = (state) => selectUser(state)?.id ?? null;
export const selectRole = (state) => selectUser(state)?.role ?? null;

// The token is NOT in the store: storage.js holds it (memoryToken) so a secret
// never lands in Redux state or DevTools. Auth-ness is therefore user presence;
// token validity is hasValidToken() in services/storage.js.
export const selectIsAuthenticated = (state) => Boolean(selectUser(state));
export const selectIsProfileLoading = (state) => state.currentUser?.status === 'loading';

/** Role-derived flags, computed once per role value rather than per render. */
export const selectRoleFacts = createSelector([selectRole], (role) => ({
  role,
  isFarmer: role === 'Farmer',
  isWorker: role === 'Worker',
  isSupervisor: role === 'Supervisor',
  isAdminArea: ['Superuser', 'Admin', 'Admin1', 'Admin2', 'Admin3'].includes(role),
}));
