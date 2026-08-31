export type SecurityEventType =
  | "FAILED_LOGIN"
  | "AUTH_FAILURE"
  | "UNAUTHORIZED_ACCESS"
  | "FORBIDDEN_ACCESS";

export interface SecurityEvent {
  id: number;
  timestamp: Date;
  eventType: SecurityEventType;
  endpoint: string;
  method: string;
  statusCode: number;
  description: string;
  userId?: string;
  ipAddress?: string;
}
