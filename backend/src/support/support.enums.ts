/**
 * Customer Care & Support — shared string enums (frozen contract §3).
 *
 * The values are stored as-is in PostgreSQL (`varchar` columns), so the string
 * literals here are part of the wire + database contract. Do not renumber.
 */

export enum SupportStatus {
  OPEN = "OPEN",
  IN_PROGRESS = "IN_PROGRESS",
  WAITING_FOR_CUSTOMER = "WAITING_FOR_CUSTOMER",
  RESOLVED = "RESOLVED",
  CLOSED = "CLOSED",
}

/** Statuses in which a ticket still needs work (used by the SLA sweeper). */
export const SUPPORT_OPEN_STATUSES: SupportStatus[] = [
  SupportStatus.OPEN,
  SupportStatus.IN_PROGRESS,
  SupportStatus.WAITING_FOR_CUSTOMER,
];

/** Every legal status value, in lifecycle order. */
export const SUPPORT_STATUSES: string[] = Object.values(SupportStatus);

/** Terminal statuses — the SLA sweeper ignores them. */
export const SUPPORT_TERMINAL_STATUSES: SupportStatus[] = [
  SupportStatus.RESOLVED,
  SupportStatus.CLOSED,
];

export enum SupportPriority {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  URGENT = "URGENT",
}

export const SUPPORT_PRIORITIES: SupportPriority[] = [
  SupportPriority.LOW,
  SupportPriority.MEDIUM,
  SupportPriority.HIGH,
  SupportPriority.URGENT,
];

export enum SupportVisibility {
  CUSTOMER = "CUSTOMER",
  INTERNAL = "INTERNAL",
}

export enum SupportHistoryEvent {
  CREATED = "CREATED",
  STATUS_CHANGED = "STATUS_CHANGED",
  PRIORITY_CHANGED = "PRIORITY_CHANGED",
  ASSIGNED = "ASSIGNED",
  TRANSFERRED = "TRANSFERRED",
  MESSAGE_ADDED = "MESSAGE_ADDED",
  NOTE_ADDED = "NOTE_ADDED",
  ATTACHMENT_ADDED = "ATTACHMENT_ADDED",
  RESOLVED = "RESOLVED",
  REOPENED = "REOPENED",
  CLOSED = "CLOSED",
  FEEDBACK_SUBMITTED = "FEEDBACK_SUBMITTED",
  SLA_BREACHED = "SLA_BREACHED",
  SLA_WARNING = "SLA_WARNING",
  ESCALATED = "ESCALATED",
}

/**
 * History events a customer may see. Internal notes, SLA internals and
 * escalations are NOT in this list: the filter is applied in SQL.
 */
export const CUSTOMER_VISIBLE_HISTORY_EVENTS: SupportHistoryEvent[] = [
  SupportHistoryEvent.CREATED,
  SupportHistoryEvent.STATUS_CHANGED,
  SupportHistoryEvent.PRIORITY_CHANGED,
  SupportHistoryEvent.ASSIGNED,
  SupportHistoryEvent.MESSAGE_ADDED,
  SupportHistoryEvent.ATTACHMENT_ADDED,
  SupportHistoryEvent.RESOLVED,
  SupportHistoryEvent.REOPENED,
  SupportHistoryEvent.CLOSED,
  SupportHistoryEvent.FEEDBACK_SUBMITTED,
];

export const SupportNotificationType = {
  TICKET_CREATED: "support.ticket.created",
  TICKET_ASSIGNED: "support.ticket.assigned",
  AGENT_REPLIED: "support.ticket.reply",
  INFO_REQUESTED: "support.info.requested",
  CUSTOMER_REPLIED: "support.customer.reply",
  TICKET_RESOLVED: "support.ticket.resolved",
  TICKET_REOPENED: "support.ticket.reopened",
  TICKET_CLOSED: "support.ticket.closed",
  SLA_WARNING: "support.sla.warning",
  SLA_BREACHED: "support.sla.breached",
  URGENT_UNASSIGNED: "support.ticket.urgent.unassigned",
} as const;

export type SupportNotificationTypeValue =
  (typeof SupportNotificationType)[keyof typeof SupportNotificationType];

/** Roles that open tickets (each sees only their own tickets). */
export const SUPPORT_CUSTOMER_ROLES = ["Farmer", "Worker", "Supervisor"];

/** Roles allowed on the support admin surface (contract §1). */
export const SUPPORT_ADMIN_ROLES = [
  "Superuser",
  "Admin",
  "Admin1",
  "Admin2",
  "Admin3",
  "TechnicalAdmin",
  "OperationsAdmin",
  "MasterAdmin",
  "SupervisorVerificationAdmin",
];

/** Roles allowed to use the agent workspace. */
export const SUPPORT_AGENT_ROLES = ["CustomerCareAgent", ...SUPPORT_ADMIN_ROLES];

export const SUPPORT_ATTACHMENT_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
];

export const SUPPORT_ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
