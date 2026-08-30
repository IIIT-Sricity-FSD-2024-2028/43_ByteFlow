import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
} from "typeorm";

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

export enum UserRole {
  SUPERUSER = "Superuser",
  ADMIN1 = "Admin1",
  ADMIN2 = "Admin2",
  ADMIN3 = "Admin3",
  MASTER = "MasterAdmin",
  SUPERVISOR = "Supervisor",
  FARMER = "Farmer",
  WORKER = "Worker",
  TECHNICAL_ADMIN = "TechnicalAdmin",
  ADMIN = "Admin",
}

@Entity("role_permissions")
@Unique(["role", "module", "action"])
export class RolePermission {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "enum", enum: UserRole })
  role: UserRole;

  @Column({ type: "enum", enum: PermissionModule })
  module: PermissionModule;

  @Column({ type: "enum", enum: PermissionAction })
  action: PermissionAction;

  @Column({ default: false })
  enabled: boolean;

  @Column({ nullable: true })
  description?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

@Entity("user_permissions")
@Unique(["userId", "module", "action"])
export class UserPermission {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ type: "enum", enum: PermissionModule })
  module: PermissionModule;

  @Column({ type: "enum", enum: PermissionAction })
  action: PermissionAction;

  @Column({ default: false })
  enabled: boolean;

  @Column({ nullable: true })
  grantedBy?: number;

  @Column({ nullable: true })
  expiresAt?: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}