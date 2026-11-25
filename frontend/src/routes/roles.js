import { getSession } from '../services/storage';

export const ROLES = {
  WORKER: 'Worker',
  FARMER: 'Farmer',
  SUPERVISOR: 'Supervisor',
  SUPERUSER: 'Superuser',
  ADMIN: 'Admin',
  ADMIN_1: 'Admin1',
  ADMIN_2: 'Admin2',
  ADMIN_3: 'Admin3',
  OPERATIONS_ADMIN: 'OperationsAdmin',
  TECHNICAL_ADMIN: 'TechnicalAdmin',
  VERIFICATION_ADMIN: 'SupervisorVerificationAdmin',
  CUSTOMER_CARE_AGENT: 'CustomerCareAgent',
};

const HOME_BY_ROLE = {
  [ROLES.WORKER]: '/worker/dashboard',
  [ROLES.FARMER]: '/farmer/dashboard',
  [ROLES.SUPERVISOR]: '/supervisor/dashboard',
  [ROLES.OPERATIONS_ADMIN]: '/ops/dashboard',
  [ROLES.TECHNICAL_ADMIN]: '/tech/dashboard',
  [ROLES.VERIFICATION_ADMIN]: '/verification/dashboard',
  [ROLES.CUSTOMER_CARE_AGENT]: '/care/dashboard',
  [ROLES.SUPERUSER]: '/admin/dashboard',
  [ROLES.ADMIN]: '/admin/dashboard',
  [ROLES.ADMIN_1]: '/admin/dashboard',
  [ROLES.ADMIN_2]: '/admin/dashboard',
  [ROLES.ADMIN_3]: '/admin/dashboard',
};

export function roleHome(role, user) {
  if (role === ROLES.FARMER) {
    // Prefer the server-hydrated profile; the cached flag is only a fallback
    // for the first render before /auth/me responds.
    const completed =
      user && user.farmerProfileCompleted !== undefined
        ? Boolean(user.farmerProfileCompleted)
        : getSession().farmerProfileCompleted !== false;
    // Onboarding starts with the farm position: the 15 km supervisor search is
    // measured from it, so a farmer without one is sent there first.
    if (!completed) return '/farmer/complete-profile';
  }
  return HOME_BY_ROLE[role] || '/login';
}

export const ADMIN_ROLES = [
  ROLES.SUPERUSER,
  ROLES.ADMIN,
  ROLES.ADMIN_1,
  ROLES.ADMIN_2,
  ROLES.ADMIN_3,
];
