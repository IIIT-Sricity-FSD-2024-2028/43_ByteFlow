export type PlanStatus =
  | "draft" | "pending_supervisor" | "changes_requested" | "pending_farmer" | "revision_requested"
  | "cancellation_requested" | "active" | "completed" | "cancelled";

export type PlanAction =
  | "submit"
  | "withdraw"
  | "request_changes"
  | "approve"
  | "accept"
  | "request_revision"
  | "decline_modification"
  | "request_cancellation"
  | "approve_cancellation"
  | "decline_cancellation"
  | "complete"
  | "cancel"
  | "propose"
  | "reject_proposal";

export type PlanActor = "farmer" | "supervisor";

interface Rule {
  from: PlanStatus[];
  to: PlanStatus;
  by: PlanActor[];
}

/** Every allowed status change. Anything not listed is refused by the backend. */
export const TRANSITIONS: Record<PlanAction, Rule> = {
  submit: { from: ["draft", "changes_requested"], to: "pending_supervisor", by: ["farmer"] },
  withdraw: { from: ["pending_supervisor"], to: "draft", by: ["farmer"] },
  request_changes: { from: ["pending_supervisor", "revision_requested"], to: "changes_requested", by: ["supervisor"] },
  approve: { from: ["pending_supervisor", "revision_requested"], to: "pending_farmer", by: ["supervisor"] },
  accept: { from: ["pending_farmer"], to: "active", by: ["farmer"] },
  request_revision: { from: ["pending_farmer", "active"], to: "revision_requested", by: ["farmer"] },
  decline_modification: { from: ["revision_requested"], to: "active", by: ["supervisor"] },
  request_cancellation: { from: ["active"], to: "cancellation_requested", by: ["farmer"] },
  approve_cancellation: { from: ["cancellation_requested"], to: "cancelled", by: ["supervisor"] },
  decline_cancellation: { from: ["cancellation_requested"], to: "active", by: ["supervisor"] },
  // A supervisor revises an accepted timeline (for weather or field reasons). The accepted one stays in force.
  propose: { from: ["active"], to: "pending_farmer", by: ["supervisor"] },
  reject_proposal: { from: ["pending_farmer"], to: "active", by: ["farmer"] },
  complete: { from: ["active"], to: "completed", by: ["farmer"] },
  cancel: {
    from: ["draft", "changes_requested", "pending_farmer", "revision_requested"],
    to: "cancelled",
    by: ["farmer", "supervisor"],
  },
};

export const STATUS_LABEL: Record<PlanStatus, string> = {
  draft: "Draft",
  pending_supervisor: "Pending Supervisor Approval",
  changes_requested: "Changes Requested from Farmer",
  pending_farmer: "Pending Farmer Acceptance",
  revision_requested: "Revision Requested",
  cancellation_requested: "Cancellation Requested",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** The next status, or an error message. */
export function nextStatus(action: PlanAction, from: PlanStatus, actor: PlanActor): { to: PlanStatus } | { error: string } {
  const rule = TRANSITIONS[action];
  if (!rule) return { error: "Unknown action." };
  if (!rule.by.includes(actor)) return { error: `Only the ${rule.by.join(" or ")} can do this.` };
  if (!rule.from.includes(from)) return { error: `This cannot be done while the plan is "${STATUS_LABEL[from]}".` };
  return { to: rule.to };
}

/** Farmer may edit the plan's inputs only before the supervisor has it, or when sent back. */
export const FARMER_EDITABLE: PlanStatus[] = ["draft", "changes_requested"];
