import { inMemoryStore } from "../data-store";

/**
 * Supervisor lifecycle used by the FarmOps approval workflow:
 *
 *   register -> PENDING_VERIFICATION -> (admin) -> VERIFIED | REJECTED
 *
 * A supervisor is only ever exposed to farmers once an admin has approved
 * them AND the account is still active/available.
 */
export const SUPERVISOR_STATUS = {
  PENDING: "PENDING_VERIFICATION",
  APPROVED: "VERIFIED",
  REJECTED: "REJECTED",
} as const;

const UNAVAILABLE_STATUSES = new Set([
  "blocked",
  "inactive",
  "suspended",
  "disabled",
  "deleted",
]);

export function getVerificationRecordForUser(userId: number): any | undefined {
  return (inMemoryStore.supervisorVerifications || []).find(
    (v: any) => Number(v.userId) === Number(userId),
  );
}

/** True when an admin has explicitly approved this supervisor. */
export function isSupervisorApproved(user: any): boolean {
  if (!user) return false;

  const record = getVerificationRecordForUser(user.id);
  if (record?.status === SUPERVISOR_STATUS.APPROVED) return true;

  return (
    user.status === SUPERVISOR_STATUS.APPROVED ||
    user.isVerified === true ||
    user.approvedByAdmin === true
  );
}

/** True when the account itself is usable (not blocked/deactivated). */
export function isSupervisorAvailable(user: any): boolean {
  if (!user) return false;
  if (user.isActive === false) return false;
  if (user.isAvailable === false) return false;

  const status = String(user.status || "").toLowerCase();
  if (UNAVAILABLE_STATUSES.has(status)) return false;
  if (user.status === SUPERVISOR_STATUS.REJECTED) return false;
  if (user.status === SUPERVISOR_STATUS.PENDING) return false;

  return true;
}

/**
 * The single gate that decides whether a supervisor may be shown to farmers.
 * Requires: exists in DB + is a Supervisor + admin-approved + active.
 */
export function isSupervisorVisibleToFarmers(user: any): boolean {
  if (!user || user.role !== "Supervisor") return false;
  return isSupervisorApproved(user) && isSupervisorAvailable(user);
}

/** Normalised approval state for admin screens. */
export function getSupervisorApprovalState(
  user: any,
): "approved" | "rejected" | "pending" {
  const record = getVerificationRecordForUser(user?.id);

  if (isSupervisorApproved(user)) return "approved";
  if (
    record?.status === SUPERVISOR_STATUS.REJECTED ||
    user?.status === SUPERVISOR_STATUS.REJECTED
  ) {
    return "rejected";
  }
  return "pending";
}

/** Every supervisor awaiting an admin decision, including those who never submitted documents. */
export function getPendingSupervisors(): any[] {
  return (inMemoryStore.users || []).filter(
    (u: any) =>
      u.role === "Supervisor" && getSupervisorApprovalState(u) === "pending",
  );
}

/** Every supervisor currently visible to farmers. */
export function getApprovedSupervisors(): any[] {
  return (inMemoryStore.users || []).filter((u: any) =>
    isSupervisorVisibleToFarmers(u),
  );
}
