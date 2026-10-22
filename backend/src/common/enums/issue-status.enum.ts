export enum IssueStatus {
  OPEN = "open",
  IN_PROGRESS = "in-progress",
  RESOLVED = "resolved",
  CLOSED = "closed",
  ESCALATED = "escalated",
}

export enum IssuePriority {
  LOW = "Low",
  MEDIUM = "Medium",
  HIGH = "High",
}

export enum IssueCategory {
  EQUIPMENT = "equipment",
  INFRASTRUCTURE = "infrastructure",
  WATER = "water",
  RESOURCES = "resources",
  CROP = "crop",
  OTHER = "other",
}

export interface IssueHistory {
  date: string;
  action: string;
  user: string;
}
