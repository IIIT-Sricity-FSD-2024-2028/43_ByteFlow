import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";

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

@Entity("incidents")
@Index(["status"])
export class OperationalIncident {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "incident_id", type: "varchar", length: 40, unique: true })
  incidentId: string;

  @Column({ type: "text" })
  title: string;

  @Column({ type: "text" })
  description: string;

  @Column({ type: "varchar", length: 30 })
  category: IncidentCategory;

  @Column({ type: "varchar", length: 20 })
  severity: IncidentSeverity;

  @Column({ type: "varchar", length: 60 })
  module: string;

  @Column({ type: "varchar", length: 20, default: "OPEN" })
  status: IncidentStatus;

  @Column({ type: "text", nullable: true })
  owner?: string;

  @Column({ name: "investigation_notes", type: "text", nullable: true })
  investigationNotes?: string;

  @Column({ name: "resolution_notes", type: "text", nullable: true })
  resolutionNotes?: string;

  @Column({ name: "resolved_at", type: "timestamptz", nullable: true })
  resolvedAt?: Date;

  @Column({ name: "linked_error_id", type: "text", nullable: true })
  linkedErrorId?: string;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  notes: IncidentNote[];

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  timeline: IncidentTimelineEntry[];

  @Column({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @Column({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
