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
};

const HOME_BY_ROLE = {
  [ROLES.WORKER]: '/worker/dashboard',
  [ROLES.FARMER]: '/farmer/dashboard',
  [ROLES.SUPERVISOR]: '/supervisor/dashboard',
  [ROLES.OPERATIONS_ADMIN]: '/ops/dashboard',
  [ROLES.TECHNICAL_ADMIN]: '/tech/dashboard',
  [ROLES.VERIFICATION_ADMIN]: '/verification/dashboard',
  [ROLES.SUPERUSER]: '/admin/dashboard',
  [ROLES.ADMIN]: '/admin/dashboard',
  [ROLES.ADMIN_1]: '/admin/dashboard',
  [ROLES.ADMIN_2]: '/admin/dashboard',
  [ROLES.ADMIN_3]: '/admin/dashboard',
};

export function roleHome(role) {
  if (role === ROLES.FARMER) {
    const isCompleted = localStorage.getItem('farmerProfileCompleted');
    if (isCompleted === 'false') {
      return '/farmer/complete-profile';
    }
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
