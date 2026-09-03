export type AlertSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type AlertStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";

export type AlertSource = "SYSTEM_ERROR" | "REPEATED_FAILURE" | "CRITICAL_ERROR";

export interface OperationalAlert {
  id: number;
  alertId: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  status: AlertStatus;
  source: AlertSource;
  module: string;
  signature: string;
  occurrenceCount: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
  linkedIncidentId?: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
