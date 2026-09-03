export type SystemErrorType =
  | "Frontend Error"
  | "Backend Error"
  | "API Error"
  | "Database Error"
  | "Authentication Error"
  | "Authorization Error"
  | "Network Error"
  | "Resource/Task Management Error"
  | "Weather Service Error"
  | "Unknown/System Error";

export type SystemErrorSeverity = "Low" | "Medium" | "High" | "Critical";

export type SystemErrorStatus =
  | "Open"
  | "Investigating"
  | "In Progress"
  | "Resolved"
  | "Closed";

export interface SystemErrorStatusHistory {
  from: string;
  to: string;
  changedBy: string;
  changedAt: Date;
  note?: string;
}

export interface SystemErrorNote {
  id: string;
  author: string;
  text: string;
  createdAt: Date;
}

export interface SystemError {
  id: number;
  errorId: string;
  title: string;
  message: string;
  type: SystemErrorType;
  module: string;
  severity: SystemErrorSeverity;
  status: SystemErrorStatus;
  affectedUser?: string;
  affectedUserRole?: string;
  endpoint?: string;
  method?: string;
  statusCode?: number;
  stack?: string;
  assignedTo?: string;
  resolutionNotes?: string;
  notes: SystemErrorNote[];
  statusHistory: SystemErrorStatusHistory[];
  createdAt: Date;
  updatedAt: Date;
}
