import { applyDecorators, SetMetadata } from "@nestjs/common";
import { UserRole } from "../enums/role.enum";

export const ROLES_KEY = "roles";

/**
 * Roles that satisfy a `@Roles(...)` requirement.
 *
 * By default `@Roles(ADMIN)` (and any list containing ADMIN or SUPERUSER) is
 * satisfied by every admin variant, which is what most dashboards want.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const STRICT_ROLES_KEY = "strictRoles";

/**
 * Exact-match role requirement: no admin equivalence.
 *
 * Use this for anything that exposes identity documents or review decisions.
 * `@Roles(SUPERVISOR_VERIFICATION_ADMIN, SUPERUSER)` alone would still admit
 * TechnicalAdmin / OperationsAdmin through the equivalence rule, so the
 * verification endpoints mark themselves strict.
 *
 * Both metadata keys must be applied. Returning only the last SetMetadata
 * would leave ROLES_KEY unset, which makes the guard treat the route as
 * unprotected, so the two decorators are composed with applyDecorators.
 */
export const StrictRoles = (...roles: UserRole[]) =>
  applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    SetMetadata(STRICT_ROLES_KEY, true),
  );
