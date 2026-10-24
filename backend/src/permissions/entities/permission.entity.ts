import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { UserRole } from "../../common/enums/role.enum";

export enum PermissionModule {
  USER_MANAGEMENT = "user_management",
  TASK_MANAGEMENT = "task_management",
  REPORTS_ANALYTICS = "reports_analytics",
  SYSTEM_SETTINGS = "system_settings",
  AUDIT_LOGS = "audit_logs",
  CROP_MANAGEMENT = "crop_management",
  RESOURCE_MANAGEMENT = "resource_management",
  FINANCE_MANAGEMENT = "finance_management",
  ATTENDANCE_MANAGEMENT = "attendance_management",
  LEAVE_MANAGEMENT = "leave_management",
  WAGE_MANAGEMENT = "wage_management",
  ISSUE_MANAGEMENT = "issue_management",
  INSPECTION_MANAGEMENT = "inspection_management",
  SUPERVISION_MANAGEMENT = "supervision_management",
  MESSAGE_MANAGEMENT = "message_management",
  PAYMENT_MANAGEMENT = "payment_management",
  AGRIBAZAAR = "agribazaar",
  ONBOARDING = "onboarding",
  VERIFICATION = "verification",
  PLANS = "plans",
  PRESENCE = "presence",
  SUGGESTIONS = "suggestions",
}

export enum PermissionAction {
  VIEW = "view",
  EDIT = "edit",
  CREATE = "create",
  DELETE = "delete",
  EXPORT = "export",
  CONFIGURE = "configure",
  RESET = "reset",
  FILTER = "filter",
  APPROVE = "approve",
  REJECT = "reject",
  ASSIGN = "assign",
  MANAGE = "manage",
}

export { UserRole } from "../../common/enums/role.enum";

@Entity("role_permissions")
@Index(["role", "module", "action"], { unique: true })
export class RolePermission {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "varchar", length: 40 })
  role: UserRole;

  @Column({ type: "varchar", length: 60 })
  module: PermissionModule;

  @Column({ type: "varchar", length: 20 })
  action: PermissionAction;

  @Column({ default: false })
  enabled: boolean;

  @Column({ type: "text", nullable: true })
  description?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

@Entity("user_permissions")
@Index(["userId", "module", "action"], { unique: true })
export class UserPermission {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({ type: "varchar", length: 60 })
  module: PermissionModule;

  @Column({ type: "varchar", length: 20 })
  action: PermissionAction;

  @Column({ default: false })
  enabled: boolean;

  @Column({ name: "granted_by", type: "int", nullable: true })
  grantedBy?: number;

  @Column({ name: "expires_at", type: "timestamptz", nullable: true })
  expiresAt?: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
