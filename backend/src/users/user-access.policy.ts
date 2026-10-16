import { ForbiddenException } from "@nestjs/common";
import { UserRole } from "../common/enums/role.enum";

/**
 * Who may create, edit or delete which accounts through the /users API.
 *
 * Only the HTTP controller applies these rules; internal flows (registration,
 * verification, onboarding) call UsersService directly and are unaffected.
 * Admin accounts are managed through /admin/accounts, which has its own checks.
 */

export interface Requester {
  id?: number;
  role?: string;
}

const MANAGERS = [UserRole.SUPERUSER, UserRole.ADMIN] as string[];

const ADMIN_FAMILY = [
  UserRole.SUPERUSER,
  UserRole.TECHNICAL_ADMIN,
  UserRole.SUPERVISOR_VERIFICATION_ADMIN,
  UserRole.OPERATIONS_ADMIN,
  UserRole.ADMIN,
  UserRole.ADMIN1,
  UserRole.ADMIN2,
  UserRole.ADMIN3,
] as string[];

// Fields that change what an account is allowed to do.
const PRIVILEGED_FIELDS = ["role", "status"];

// Supervisors record inspection visits on their farmers (InspectSupervisor page).
const SUPERVISOR_FARMER_FIELDS = ["lastInspection"];

const isSelf = (requester: Requester, target: { id: number }) =>
  requester.id !== undefined && Number(requester.id) === Number(target.id);

export function assertCanCreateUser(requester: Requester, role?: string): void {
  if (role === UserRole.SUPERUSER) {
    throw new ForbiddenException("Superuser accounts cannot be created.");
  }
  if (requester.role === UserRole.SUPERUSER) return;
  if (requester.role === UserRole.ADMIN) {
    if (role && ADMIN_FAMILY.includes(role)) {
      throw new ForbiddenException(
        "Admin accounts are created by the Super Admin from Admin Accounts.",
      );
    }
    return;
  }
  // Farmers and supervisors can only add workers.
  if (role !== UserRole.WORKER) {
    throw new ForbiddenException("You can only create worker accounts.");
  }
}

export function assertCanUpdateUser(
  requester: Requester,
  target: { id: number; role: string; status?: string; createdBy?: number },
  changes: Record<string, any>,
): void {
  // Forms resend every field, so only count values that actually change.
  const fields = Object.keys(changes).filter(
    (k) => changes[k] !== undefined && changes[k] !== (target as any)[k],
  );
  const touchesPrivileged = fields.some((f) => PRIVILEGED_FIELDS.includes(f));

  if (changes.role === UserRole.SUPERUSER && target.role !== UserRole.SUPERUSER) {
    throw new ForbiddenException("No account can be promoted to Superuser.");
  }

  if (target.role === UserRole.SUPERUSER) {
    if (!isSelf(requester, target)) {
      throw new ForbiddenException("Only the Super Admin can edit their own account.");
    }
    if (touchesPrivileged) {
      throw new ForbiddenException("The Super Admin's role and status cannot be changed.");
    }
    return;
  }

  if (MANAGERS.includes(requester.role || "")) {
    if (isSelf(requester, target) && touchesPrivileged) {
      throw new ForbiddenException("You cannot change your own role or status.");
    }
    if (
      requester.role === UserRole.ADMIN &&
      ADMIN_FAMILY.includes(target.role) &&
      !isSelf(requester, target)
    ) {
      throw new ForbiddenException("Admin accounts are managed by the Super Admin.");
    }
    if (
      requester.role === UserRole.ADMIN &&
      changes.role &&
      ADMIN_FAMILY.includes(changes.role)
    ) {
      throw new ForbiddenException("Only the Super Admin can grant admin roles.");
    }
    return;
  }

  if (touchesPrivileged) {
    throw new ForbiddenException("You cannot change account roles or status.");
  }
  if (isSelf(requester, target)) return;
  if (
    target.role === UserRole.WORKER &&
    target.createdBy !== undefined &&
    Number(target.createdBy) === Number(requester.id)
  ) {
    return;
  }
  if (
    requester.role === UserRole.SUPERVISOR &&
    target.role === UserRole.FARMER &&
    fields.every((f) => SUPERVISOR_FARMER_FIELDS.includes(f))
  ) {
    return;
  }
  throw new ForbiddenException("You can only edit your own account or workers you created.");
}

export function assertCanDeleteUser(
  requester: Requester,
  target: { id: number; role: string; createdBy?: number },
): void {
  if (target.role === UserRole.SUPERUSER) {
    throw new ForbiddenException("The Super Admin account cannot be deleted.");
  }
  if (isSelf(requester, target)) {
    throw new ForbiddenException("You cannot delete your own account.");
  }
  if (requester.role === UserRole.SUPERUSER) return;
  if (requester.role === UserRole.ADMIN) {
    if (ADMIN_FAMILY.includes(target.role)) {
      throw new ForbiddenException("Admin accounts are managed by the Super Admin.");
    }
    return;
  }
  // Previously a farmer could delete any account that had no createdBy
  // (including the seeded admins); require explicit ownership instead.
  if (
    target.createdBy === undefined ||
    Number(target.createdBy) !== Number(requester.id)
  ) {
    throw new ForbiddenException("You can only delete workers you created.");
  }
}
