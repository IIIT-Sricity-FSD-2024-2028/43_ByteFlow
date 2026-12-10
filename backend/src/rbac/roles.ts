// Stored identifiers match the original FarmOps role values.
export enum Role {
  Farmer = 'Farmer',
  Worker = 'Worker',
  Supervisor = 'Supervisor',
  VerificationAdmin = 'SupervisorVerificationAdmin',
  OperationsAdmin = 'OperationsAdmin',
  TechnicalAdmin = 'TechnicalAdmin',
  SupportAgent = 'CustomerCareAgent',
  SuperAdmin = 'Superuser',
}
export const PUBLIC_ROLES = [Role.Farmer, Role.Worker, Role.Supervisor];
export const STAFF_ROLES = Object.values(Role).filter((role) => !PUBLIC_ROLES.includes(role));

// Only permissions for features that exist. Modules add their own through migrations.
export const Permission = {
  StaffCreate: 'staff:create',
  PermissionsView: 'permissions:view',
  PermissionsManage: 'permissions:manage',
  VerificationView: 'verification:view',
  VerificationReview: 'verification:review',
  UsersView: 'users:view',
  UsersContact: 'users:contact',
  UsersManage: 'users:manage',
  AuditView: 'audit:view',
  SubscriptionsView: 'subscriptions:view',
  TransactionsView: 'transactions:view',
  OperationsView: 'operations:view',
  SystemView: 'system:view',
  SupportView: 'support:view',
} as const;

// Control over accounts and permissions stays with the Super Admin and cannot be handed out.
export const GOVERNANCE_PERMISSIONS: string[] = [Permission.StaffCreate, Permission.PermissionsManage, Permission.UsersManage];
