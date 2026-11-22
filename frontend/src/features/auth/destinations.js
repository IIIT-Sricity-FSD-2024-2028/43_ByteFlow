// Where the one login form sends each role. The role comes from the backend.
import { ROLES, roleHome } from '../../routes/roles';

// Customer Care agents have no other login page, so they use this form as well.
const SHARED_LOGIN_ROLES = [ROLES.FARMER, ROLES.WORKER, ROLES.SUPERVISOR, ROLES.CUSTOMER_CARE_AGENT];
const AREA = { [ROLES.FARMER]: '/farmer/', [ROLES.WORKER]: '/worker/', [ROLES.SUPERVISOR]: '/supervisor/' };

export const canUseSharedLogin = (role) => SHARED_LOGIN_ROLES.includes(role);

/** `from` is the page that sent the user to login, used only inside that role's own area. */
export function destinationFor(user, from) {
  if (user.role === ROLES.SUPERVISOR && user.status !== 'VERIFIED' && user.status !== 'active') {
    return '/supervisor/verification';
  }
  const home = roleHome(user.role, user);
  if (home === '/farmer/complete-profile') return home;
  return typeof from === 'string' && AREA[user.role] && from.startsWith(AREA[user.role]) ? from : home;
}
