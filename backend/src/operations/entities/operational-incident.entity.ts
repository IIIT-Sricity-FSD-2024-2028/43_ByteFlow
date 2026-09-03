export type IncidentSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export const IncidentSeverityValues: IncidentSeverity[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

export type IncidentStatus = "OPEN" | "INVESTIGATING" | "RESOLVED" | "IGNORED";
export const IncidentStatusValues: IncidentStatus[] = [
  "OPEN",
  "INVESTIGATING",
  "RESOLVED",
  "IGNORED",
];

export type IncidentCategory =
  | "API"
  | "DATABASE"
  | "AUTHENTICATION"
  | "AUTHORIZATION"
  | "NETWORK"
  | "SERVICE"
  | "THIRD_PARTY"
  | "UNKNOWN";
export const IncidentCategoryValues: IncidentCategory[] = [
  "API",
  "DATABASE",
  "AUTHENTICATION",
  "AUTHORIZATION",
  "NETWORK",
  "SERVICE",
  "THIRD_PARTY",
  "UNKNOWN",
];

export interface IncidentTimelineEntry {
  from?: string;
  to: string;
  changedBy: string;
  changedAt: Date;
  note?: string;
}

export interface IncidentNote {
  id: string;
  author: string;
  text: string;
  createdAt: Date;
}

export interface OperationalIncident {
  id: number;
  incidentId: string;
  title: string;
  description: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  module: string;
  status: IncidentStatus;
  owner?: string;
  investigationNotes?: string;
  resolutionNotes?: string;
  resolvedAt?: Date;
  linkedErrorId?: string;
  notes: IncidentNote[];
  timeline: IncidentTimelineEntry[];
  createdAt: Date;
  updatedAt: Date;
}
