/**
 * Post-login landing resolution.
 *
 * The sign-in pages must not assume that a successful login means the account
 * is ready for its dashboard. This module maps the backend-persisted account
 * state to the correct next step:
 *
 *   Farmer
 *     profile_incomplete -> complete the farmer profile
 *     no_supervisor      -> choose a supervisor + plan
 *     request_pending    -> wait for the supervisor's decision
 *     payment_pending    -> pay for the accepted plan
 *     unlocked           -> the farmer dashboard
 *
 *   Supervisor
 *     approved (VERIFIED) -> the supervisor dashboard
 *     anything else       -> the verification / registration flow
 */
import { request } from '../../services/apiClient';

export const FARMER_DASHBOARD = '/farmer/dashboard';
export const SUPERVISOR_DASHBOARD = '/supervisor/dashboard';
export const SUPERVISOR_VERIFICATION = '/supervisor/verification';

const FARMER_STATE_PATHS = {
  profile_incomplete: '/farmer/settings',
  no_supervisor: '/farmer/supervisors',
  request_pending: '/farmer/my-plans',
  payment_pending: '/farmer/payment',
  unlocked: FARMER_DASHBOARD,
};

/** Resolve a farmer's landing route from the persisted onboarding status. */
export async function farmerLandingPath() {
  try {
    const status = await request('/onboarding/status');
    return FARMER_STATE_PATHS[status?.state] || FARMER_DASHBOARD;
  } catch {
    // Never block a signed-in farmer behind a status hiccup — the dashboard
    // still surfaces the lock notice and the backend enforces the gate.
    return FARMER_DASHBOARD;
  }
}

const APPROVED_SUPERVISOR_STATUSES = new Set(['VERIFIED', 'active', 'ACTIVE']);
const UNAVAILABLE_SUPERVISOR_STATUSES = new Set([
  'REJECTED',
  'PENDING_VERIFICATION',
  'blocked',
  'inactive',
  'suspended',
  'disabled',
  'deleted',
]);

/** True only when the account may use the supervisor dashboard. */
export function isSupervisorApproved(user) {
  if (!user) return false;
  const status = String(user.status || '');
  if (UNAVAILABLE_SUPERVISOR_STATUSES.has(status)) return false;
  return APPROVED_SUPERVISOR_STATUSES.has(status);
}

/** Resolve a supervisor's landing route from their persisted account status. */
export function supervisorLandingPath(user) {
  return isSupervisorApproved(user) ? SUPERVISOR_DASHBOARD : SUPERVISOR_VERIFICATION;
}

/* -------------------------------------------------------------------------
   Live supervisor approval cache
   Shared by the supervisor route guard and the verification page so the whole
   area agrees on one server-derived approval state for a short window.
------------------------------------------------------------------------- */

let approvalCache = { userId: null, approved: null, at: 0 };
const APPROVAL_CACHE_TTL_MS = 30000;

/** Drop the cached approval state (e.g. right after an approval decision). */
export function invalidateSupervisorStatusCache() {
  approvalCache = { userId: null, approved: null, at: 0 };
}

/** True when the cached approval state is still fresh for this supervisor. */
export function hasFreshSupervisorApproval(userId) {
  return (
    approvalCache.userId === userId &&
    approvalCache.approved !== null &&
    Date.now() - approvalCache.at < APPROVAL_CACHE_TTL_MS
  );
}

/**
 * Read the supervisor's LIVE approval state from the backend, caching the
 * result briefly. Unapproved/pending/rejected supervisors resolve to false.
 */
export async function fetchSupervisorApproval(userId) {
  if (hasFreshSupervisorApproval(userId)) return approvalCache.approved;

  const record = await request('/verifications/my-status').catch(() => null);
  const approved = record?.status === 'VERIFIED';
  approvalCache = { userId, approved, at: Date.now() };
  return approved;
}
