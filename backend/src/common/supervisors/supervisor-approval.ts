/**
 * Supervisor lifecycle used by the FarmOps approval workflow:
 *
 *   register -> PENDING_VERIFICATION -> (admin) -> VERIFIED | REJECTED
 *
 * A supervisor is only ever exposed to farmers once an admin has approved
 * them AND the account is still active/available. These helpers are pure:
 * callers load the user + verification record from the database.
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

/** True when an admin has explicitly approved this supervisor. */
export function isSupervisorApproved(user: any, record?: any): boolean {
  if (!user) return false;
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

/** The single gate that decides whether a supervisor may be shown to farmers. */
export function isSupervisorVisibleToFarmers(user: any, record?: any): boolean {
  if (!user || user.role !== "Supervisor") return false;
  return isSupervisorApproved(user, record) && isSupervisorAvailable(user);
}

/** Normalised approval state for admin screens. */
export function getSupervisorApprovalState(
  user: any,
  record?: any,
): "approved" | "rejected" | "pending" {
  if (isSupervisorApproved(user, record)) return "approved";
  if (
    record?.status === SUPERVISOR_STATUS.REJECTED ||
    user?.status === SUPERVISOR_STATUS.REJECTED
  ) {
    return "rejected";
  }
  return "pending";
}

/** Every supervisor currently visible to farmers, given loaded rows. */
export function filterVisibleSupervisors(
  users: any[],
  records: any[],
): any[] {
  const byUser = new Map(
    records.map((r) => [Number(r.userId), r]),
  );
  return users.filter((u) =>
    isSupervisorVisibleToFarmers(u, byUser.get(Number(u.id))),
  );
}

/** Every supervisor awaiting an admin decision, given loaded rows. */
export function filterPendingSupervisors(
  users: any[],
  records: any[],
): any[] {
  const byUser = new Map(
    records.map((r) => [Number(r.userId), r]),
  );
  return users.filter(
    (u) =>
      u.role === "Supervisor" &&
      getSupervisorApprovalState(u, byUser.get(Number(u.id))) === "pending",
  );
}
