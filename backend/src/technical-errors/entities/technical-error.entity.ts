export type ErrorSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ErrorStatus = "OPEN" | "RESOLVED";

export interface AdminNote {
  id: number;
  note: string;
  addedBy: string;
  addedAt: Date;
}

export interface TechnicalError {
  id: number;
  timestamp: Date;
  statusCode: number;
  endpoint: string;
  method: string;
  errorMessage: string;
  errorName: string;
  severity: ErrorSeverity;
  status: ErrorStatus;
  stack?: string;
  adminNotes: AdminNote[];
  createdAt: Date;
  updatedAt: Date;
}
