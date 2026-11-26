export enum TaskStatus {
  PENDING = "pending",
  IN_PROGRESS = "in-progress",
  // Worker says it's done; the farmer still has to approve it.
  PENDING_REVIEW = "pending-review",
  COMPLETED = "completed",
  CANCELLED = "cancelled",
  UNFINISHED = "unfinished",
}

export enum TaskPriority {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
}
