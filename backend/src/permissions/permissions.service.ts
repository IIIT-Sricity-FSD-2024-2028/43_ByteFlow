import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import {
  RolePermission,
  UserPermission,
  UserRole,
  PermissionModule,
  PermissionAction,
} from "./entities/permission.entity";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { UsersService } from "../users/users.service";

@Injectable()
export class PermissionsService {
  constructor(
    @Inject(forwardRef(() => UsersService))
    private readonly usersService: UsersService,
  ) {
    this.initializeDefaultPermissions();
  }

  private initializeDefaultPermissions() {
    if (!inMemoryStore.rolePermissions) {
      inMemoryStore.rolePermissions = [];
    }
    if (!inMemoryStore.userPermissions) {
      inMemoryStore.userPermissions = [];
    }

    const defaultPermissions = this.getDefaultPermissions();
    defaultPermissions.forEach((perm) => {
      const exists = inMemoryStore.rolePermissions!.find(
        (p) =>
          p.role === perm.role &&
          p.module === perm.module &&
          p.action === perm.action,
      );
      if (!exists) {
        inMemoryStore.rolePermissions!.push({
          ...perm,
          id: getNextId("rolePermissions"),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    });
    saveStore();
  }

  private getDefaultPermissions(): Partial<RolePermission>[] {
    const permissions: Partial<RolePermission>[] = [];
    const modules = Object.values(PermissionModule);
    const actions = Object.values(PermissionAction);

    const rolePermissions: Record<
      UserRole,
      Partial<Record<PermissionModule, PermissionAction[]>>
    > = {
      [UserRole.SUPERUSER]: {
        [PermissionModule.USER_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.TASK_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
          PermissionAction.ASSIGN,
        ],
        [PermissionModule.REPORTS_ANALYTICS]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.SYSTEM_SETTINGS]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CONFIGURE,
          PermissionAction.RESET,
        ],
        [PermissionModule.AUDIT_LOGS]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
          PermissionAction.FILTER,
          PermissionAction.DELETE,
        ],
        [PermissionModule.CROP_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.RESOURCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.FINANCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.ATTENDANCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.LEAVE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.WAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.ISSUE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.ASSIGN,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.INSPECTION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.SUPERVISION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.MESSAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
        ],
        [PermissionModule.PAYMENT_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
        ],
        [PermissionModule.AGRIBAZAAR]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
        ],
        [PermissionModule.ONBOARDING]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.VERIFICATION]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.PLANS]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
        ],
        [PermissionModule.PRESENCE]: [PermissionAction.VIEW],
        [PermissionModule.SUGGESTIONS]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
        ],
      },
      [UserRole.ADMIN1]: {
        [PermissionModule.USER_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.TASK_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
          PermissionAction.ASSIGN,
        ],
        [PermissionModule.REPORTS_ANALYTICS]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.SYSTEM_SETTINGS]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.AUDIT_LOGS]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
          PermissionAction.FILTER,
        ],
        [PermissionModule.CROP_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
        ],
        [PermissionModule.RESOURCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
        ],
        [PermissionModule.FINANCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.ATTENDANCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.LEAVE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.WAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.ISSUE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.ASSIGN,
        ],
        [PermissionModule.INSPECTION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.SUPERVISION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.MESSAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.PAYMENT_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.AGRIBAZAAR]: [PermissionAction.VIEW],
        [PermissionModule.ONBOARDING]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.VERIFICATION]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.PLANS]: [PermissionAction.VIEW],
        [PermissionModule.PRESENCE]: [PermissionAction.VIEW],
        [PermissionModule.SUGGESTIONS]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
      },
      [UserRole.ADMIN2]: {
        [PermissionModule.USER_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.TASK_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.ASSIGN,
        ],
        [PermissionModule.REPORTS_ANALYTICS]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.SYSTEM_SETTINGS]: [PermissionAction.VIEW],
        [PermissionModule.AUDIT_LOGS]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.CROP_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
        ],
        [PermissionModule.RESOURCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
        ],
        [PermissionModule.FINANCE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ATTENDANCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.LEAVE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.WAGE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ISSUE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.ASSIGN,
        ],
        [PermissionModule.INSPECTION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.SUPERVISION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.MESSAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.PAYMENT_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.AGRIBAZAAR]: [PermissionAction.VIEW],
        [PermissionModule.ONBOARDING]: [PermissionAction.VIEW],
        [PermissionModule.VERIFICATION]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.PLANS]: [PermissionAction.VIEW],
        [PermissionModule.PRESENCE]: [PermissionAction.VIEW],
        [PermissionModule.SUGGESTIONS]: [PermissionAction.VIEW],
      },
      [UserRole.ADMIN3]: {
        [PermissionModule.USER_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
          PermissionAction.MANAGE,
        ],
        [PermissionModule.TASK_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.ASSIGN,
        ],
        [PermissionModule.REPORTS_ANALYTICS]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.SYSTEM_SETTINGS]: [
          PermissionAction.VIEW,
          PermissionAction.CONFIGURE,
        ],
        [PermissionModule.AUDIT_LOGS]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.CROP_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.RESOURCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.FINANCE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ATTENDANCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.LEAVE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.WAGE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ISSUE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.ASSIGN,
        ],
        [PermissionModule.INSPECTION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.SUPERVISION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.MESSAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.PAYMENT_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.AGRIBAZAAR]: [PermissionAction.VIEW],
        [PermissionModule.ONBOARDING]: [PermissionAction.VIEW],
        [PermissionModule.VERIFICATION]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.PLANS]: [PermissionAction.VIEW],
        [PermissionModule.PRESENCE]: [PermissionAction.VIEW],
        [PermissionModule.SUGGESTIONS]: [PermissionAction.VIEW],
      },
      [UserRole.MASTER]: {
        [PermissionModule.USER_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.DELETE,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.TASK_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
        ],
        [PermissionModule.REPORTS_ANALYTICS]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.SYSTEM_SETTINGS]: [PermissionAction.VIEW],
        [PermissionModule.AUDIT_LOGS]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.CROP_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.RESOURCE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.FINANCE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ATTENDANCE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.LEAVE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.WAGE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ISSUE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.INSPECTION_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.SUPERVISION_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.MESSAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.PAYMENT_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.AGRIBAZAAR]: [PermissionAction.VIEW],
        [PermissionModule.ONBOARDING]: [PermissionAction.VIEW],
        [PermissionModule.VERIFICATION]: [PermissionAction.VIEW],
        [PermissionModule.PLANS]: [PermissionAction.VIEW],
        [PermissionModule.PRESENCE]: [PermissionAction.VIEW],
        [PermissionModule.SUGGESTIONS]: [PermissionAction.VIEW],
      },
      [UserRole.SUPERVISOR]: {
        [PermissionModule.USER_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.TASK_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
          PermissionAction.ASSIGN,
        ],
        [PermissionModule.REPORTS_ANALYTICS]: [PermissionAction.VIEW],
        [PermissionModule.CROP_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.RESOURCE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.FINANCE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ATTENDANCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.LEAVE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.WAGE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ISSUE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
          PermissionAction.ASSIGN,
        ],
        [PermissionModule.INSPECTION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
          PermissionAction.APPROVE,
        ],
        [PermissionModule.SUPERVISION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.MESSAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.PAYMENT_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.AGRIBAZAAR]: [PermissionAction.VIEW],
        [PermissionModule.ONBOARDING]: [PermissionAction.VIEW],
        [PermissionModule.VERIFICATION]: [PermissionAction.VIEW],
        [PermissionModule.PLANS]: [PermissionAction.VIEW],
        [PermissionModule.PRESENCE]: [PermissionAction.VIEW],
        [PermissionModule.SUGGESTIONS]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
      },
      [UserRole.FARMER]: {
        [PermissionModule.USER_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.TASK_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.CROP_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
        ],
        [PermissionModule.RESOURCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.FINANCE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ATTENDANCE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.LEAVE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.WAGE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ISSUE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.INSPECTION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.SUPERVISION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.MESSAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.PAYMENT_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.AGRIBAZAAR]: [PermissionAction.VIEW],
        [PermissionModule.ONBOARDING]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.VERIFICATION]: [PermissionAction.VIEW],
        [PermissionModule.PLANS]: [PermissionAction.VIEW],
        [PermissionModule.PRESENCE]: [PermissionAction.VIEW],
        [PermissionModule.SUGGESTIONS]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
      },
      [UserRole.WORKER]: {
        [PermissionModule.TASK_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ATTENDANCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.LEAVE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.WAGE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ISSUE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.MESSAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.PRESENCE]: [PermissionAction.VIEW],
        [PermissionModule.SUGGESTIONS]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
      },
      [UserRole.TECHNICAL_ADMIN]: {
        [PermissionModule.SYSTEM_SETTINGS]: [
          PermissionAction.VIEW,
          PermissionAction.CONFIGURE,
        ],
        [PermissionModule.AUDIT_LOGS]: [PermissionAction.VIEW],
        [PermissionModule.ISSUE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
      },
      [UserRole.SUPERVISOR_VERIFICATION_ADMIN]: {
        [PermissionModule.VERIFICATION]: [
          PermissionAction.VIEW,
          PermissionAction.APPROVE,
          PermissionAction.REJECT,
        ],
        [PermissionModule.USER_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.ISSUE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.REPORTS_ANALYTICS]: [PermissionAction.VIEW],
      },
      [UserRole.OPERATIONS_ADMIN]: {
        [PermissionModule.USER_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.TASK_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
          PermissionAction.CREATE,
        ],
        [PermissionModule.CROP_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.ATTENDANCE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.LEAVE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.ISSUE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.INSPECTION_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.EDIT,
        ],
        [PermissionModule.SUPERVISION_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.FINANCE_MANAGEMENT]: [PermissionAction.VIEW],
        [PermissionModule.REPORTS_ANALYTICS]: [
          PermissionAction.VIEW,
          PermissionAction.EXPORT,
        ],
        [PermissionModule.RESOURCE_MANAGEMENT]: [PermissionAction.VIEW],
      },
      [UserRole.ADMIN]: {},
    };

    Object.entries(rolePermissions).forEach(([role, modules]) => {
      Object.entries(modules).forEach(([module, actions]) => {
        actions.forEach((action) => {
          permissions.push({
            role: role as UserRole,
            module: module as PermissionModule,
            action: action as PermissionAction,
            enabled: true,
            description: `${action} access for ${module} for ${role}`,
          });
        });
      });
    });

    return permissions;
  }

  async getRolePermissions(role: UserRole): Promise<RolePermission[]> {
    return inMemoryStore.rolePermissions!.filter((p) => p.role === role);
  }

  async getAllRolePermissions(): Promise<RolePermission[]> {
    return [...inMemoryStore.rolePermissions!];
  }

  async getPermission(
    role: UserRole,
    module: PermissionModule,
    action: PermissionAction,
  ): Promise<RolePermission | null> {
    return (
      inMemoryStore.rolePermissions!.find(
        (p) => p.role === role && p.module === module && p.action === action,
      ) || null
    );
  }

  async updateRolePermission(
    role: UserRole,
    module: PermissionModule,
    action: PermissionAction,
    enabled: boolean,
    description?: string,
    updatedBy?: number,
  ): Promise<RolePermission> {
    const user = updatedBy
      ? await this.usersService.getUserById(updatedBy)
      : null;
    if (
      user &&
      user.role !== UserRole.SUPERUSER &&
      user.role !== UserRole.ADMIN1 &&
      user.role !== UserRole.ADMIN2 &&
      user.role !== UserRole.ADMIN3
    ) {
      throw new ForbiddenException("Only admins can update role permissions");
    }

    let permission = await this.getPermission(role, module, action);
    if (!permission) {
      permission = {
        id: getNextId("rolePermissions"),
        role,
        module,
        action,
        enabled,
        description,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as RolePermission;
      inMemoryStore.rolePermissions!.push(permission);
    } else {
      permission.enabled = enabled;
      permission.description = description || permission.description;
      permission.updatedAt = new Date();
    }
    await saveStore();
    return permission;
  }

  async bulkUpdateRolePermissions(
    role: UserRole,
    permissions: Array<{
      module: PermissionModule;
      action: PermissionAction;
      enabled: boolean;
      description?: string;
    }>,
    updatedBy?: number,
  ): Promise<RolePermission[]> {
    const results: RolePermission[] = [];
    for (const perm of permissions) {
      const result = await this.updateRolePermission(
        role,
        perm.module,
        perm.action,
        perm.enabled,
        perm.description,
        updatedBy,
      );
      results.push(result);
    }
    return results;
  }

  async getUserPermissions(userId: number): Promise<UserPermission[]> {
    return inMemoryStore.userPermissions!.filter((p) => p.userId === userId);
  }

  async getUserPermission(
    userId: number,
    module: PermissionModule,
    action: PermissionAction,
  ): Promise<UserPermission | null> {
    return (
      inMemoryStore.userPermissions!.find(
        (p) =>
          p.userId === userId && p.module === module && p.action === action,
      ) || null
    );
  }

  async setUserPermission(
    userId: number,
    module: PermissionModule,
    action: PermissionAction,
    enabled: boolean,
    grantedBy?: number,
    expiresAt?: string,
  ): Promise<UserPermission> {
    const user = await this.usersService.getUserById(userId);
    if (!user) throw new NotFoundException(`User #${userId} not found`);

    const granter = grantedBy
      ? await this.usersService.getUserById(grantedBy)
      : null;
    if (
      granter &&
      granter.role !== UserRole.SUPERUSER &&
      granter.role !== UserRole.ADMIN1 &&
      granter.role !== UserRole.ADMIN2 &&
      granter.role !== UserRole.ADMIN3
    ) {
      throw new ForbiddenException("Only admins can grant user permissions");
    }

    let permission = await this.getUserPermission(userId, module, action);
    if (!permission) {
      permission = {
        id: getNextId("userPermissions"),
        userId,
        module,
        action,
        enabled,
        grantedBy,
        expiresAt: expiresAt ? new Date(expiresAt) : undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as UserPermission;
      inMemoryStore.userPermissions!.push(permission);
    } else {
      permission.enabled = enabled;
      permission.grantedBy = grantedBy;
      permission.expiresAt = expiresAt ? new Date(expiresAt) : undefined;
      permission.updatedAt = new Date();
    }
    await saveStore();
    return permission;
  }

  async removeUserPermission(
    userId: number,
    module: PermissionModule,
    action: PermissionAction,
  ): Promise<boolean> {
    const index = inMemoryStore.userPermissions!.findIndex(
      (p) => p.userId === userId && p.module === module && p.action === action,
    );
    if (index === -1) return false;
    inMemoryStore.userPermissions!.splice(index, 1);
    await saveStore();
    return true;
  }

  async checkPermission(
    userId: number,
    module: PermissionModule,
    action: PermissionAction,
  ): Promise<boolean> {
    const user = await this.usersService.getUserById(userId);
    if (!user) return false;

    if (
      user.status === "blocked" ||
      user.status === "pending" ||
      user.status === "PENDING_VERIFICATION"
    ) {
      return false;
    }

    const userPerm = await this.getUserPermission(userId, module, action);
    if (userPerm) {
      if (userPerm.expiresAt && new Date(userPerm.expiresAt) < new Date()) {
        return false;
      }
      return userPerm.enabled;
    }

    const rolePerm = await this.getPermission(user.role, module, action);
    return rolePerm?.enabled ?? false;
  }

  async getPermissionMatrix(): Promise<any> {
    const roles = Object.values(UserRole);
    const modules = Object.values(PermissionModule);
    const actions = Object.values(PermissionAction);

    const matrix: any = {};
    for (const role of roles) {
      matrix[role] = {};
      for (const module of modules) {
        matrix[role][module] = {};
        for (const action of actions) {
          const perm = await this.getPermission(role, module, action);
          matrix[role][module][action] = perm?.enabled ?? false;
        }
      }
    }
    return matrix;
  }

  async getModulesWithActions(): Promise<
    Array<{ module: PermissionModule; actions: PermissionAction[] }>
  > {
    const modules = Object.values(PermissionModule);
    const allActions = Object.values(PermissionAction);

    return modules.map((module) => {
      const usedActions = new Set<PermissionAction>();
      inMemoryStore.rolePermissions!.forEach((p) => {
        if (p.module === module && p.enabled) {
          usedActions.add(p.action);
        }
      });
      return {
        module,
        actions:
          Array.from(usedActions).length > 0
            ? Array.from(usedActions)
            : allActions,
      };
    });
  }
}
