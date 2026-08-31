import { UserRole } from "../common/enums/role.enum";

export interface AdminAccount {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  status: "active" | "disabled" | "pending";
  createdAt: Date;
  updatedAt: Date;
  createdBy?: number;
  lastLoginAt?: Date;
}

export interface AuditLogEntry {
  id: string;
  actorId?: number;
  actorRole: string;
  actorEmail?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  timestamp: string;
  result: "SUCCESS" | "FAILURE" | "DENIED";
  metadata?: Record<string, any>;
  ipAddress?: string;
}
