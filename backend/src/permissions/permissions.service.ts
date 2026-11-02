import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
  OnModuleInit,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import {
  RolePermission,
  UserPermission,
  UserRole,
  PermissionModule,
  PermissionAction,
} from "./entities/permission.entity";
import { UsersService } from "../users/users.service";
import { ModuleRef } from "@nestjs/core";
import { AdminService } from "../admin/admin.service";

@Injectable()
export class PermissionsService implements OnModuleInit {
  constructor(
    @Inject(forwardRef(() => UsersService))
    private readonly usersService: UsersService,
    private readonly moduleRef: ModuleRef,
    @InjectRepository(RolePermission)
    private readonly rolePermissions: Repository<RolePermission>,
    @InjectRepository(UserPermission)
    private readonly userPermissions: Repository<UserPermission>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.initializeDefaultPermissions();
  }

  private async initializeDefaultPermissions(): Promise<void> {
    const defaultPermissions = this.getDefaultPermissions();
    const existing = await this.rolePermissions.find();
    const keys = new Set(
      existing.map((p) => `${p.role}|${p.module}|${p.action}`),
    );
    const missing = defaultPermissions
      .filter(
        (perm) => !keys.has(`${perm.role}|${perm.module}|${perm.action}`),
      )
      .map((perm) => this.rolePermissions.create(perm as any) as unknown as RolePermission);
    if (missing.length) await this.rolePermissions.save(missing);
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
      // Customer care agents answer support tickets; they get read access to
      // messages/analytics only (see docs/SUPPORT_CARE_CONTRACT.md §1).
      [UserRole.CUSTOMER_CARE_AGENT]: {
        [PermissionModule.MESSAGE_MANAGEMENT]: [
          PermissionAction.VIEW,
          PermissionAction.CREATE,
        ],
        [PermissionModule.REPORTS_ANALYTICS]: [PermissionAction.VIEW],
        [PermissionModule.USER_MANAGEMENT]: [PermissionAction.VIEW],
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
    return this.rolePermissions.find({ where: { role } });
  }

  async getAllRolePermissions(): Promise<RolePermission[]> {
    return this.rolePermissions.find();
  }

  async getPermission(
    role: UserRole,
    module: PermissionModule,
    action: PermissionAction,
  ): Promise<RolePermission | null> {
    return this.rolePermissions.findOne({
      where: { role, module, action },
    });
  }

  // Only the Super Admin manages permissions, and the Super Admin's own row is
  // fixed: letting it be edited would allow locking every admin out for good.
  private async assertCanManagePermissions(actorId?: number): Promise<any> {
    const actor = actorId
      ? await this.usersService.getUserById(actorId).catch(() => null)
      : null;
    if (!actor || actor.role !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only the Super Admin can change permissions");
    }
    return actor;
  }

  private assertRoleEditable(role: UserRole) {
    if (role === UserRole.SUPERUSER) {
      throw new ForbiddenException(
        "Super Admin permissions are fixed and cannot be changed",
      );
    }
  }

  // AdminModule depends on UsersModule, so resolve AdminService lazily.
  private audit(actor: any, action: string, targetId: string, metadata: any) {
    try {
      const admin = this.moduleRef.get(AdminService, { strict: false });
      void admin.logAudit({
        actorId: actor?.id,
        actorRole: actor?.role || "unknown",
        actorEmail: actor?.email,
        action,
        targetType: "Permission",
        targetId,
        result: "SUCCESS",
        metadata,
      });
    } catch {
      // Auditing must never block the change itself.
    }
  }

  async updateRolePermission(
    role: UserRole,
    module: PermissionModule,
    action: PermissionAction,
    enabled: boolean,
    description?: string,
    updatedBy?: number,
  ): Promise<RolePermission> {
    const actor = await this.assertCanManagePermissions(updatedBy);
    this.assertRoleEditable(role);
    return this.writeRolePermission(actor, role, module, action, enabled, description);
  }

  private async writeRolePermission(
    actor: any,
    role: UserRole,
    module: PermissionModule,
    action: PermissionAction,
    enabled: boolean,
    description?: string,
  ): Promise<RolePermission> {
    let permission = await this.getPermission(role, module, action);
    if (!permission) {
      permission = this.rolePermissions.create({
        role,
        module,
        action,
        enabled,
        description,
      } as any) as unknown as RolePermission;
    } else {
      if (permission.enabled !== enabled) {
        this.audit(actor, "ROLE_PERMISSION_CHANGED", `${role}:${module}:${action}`, {
          role,
          module,
          permissionAction: action,
          from: permission.enabled,
          to: enabled,
        });
      }
      permission.enabled = enabled;
      permission.description = description || permission.description;
    }
    return this.rolePermissions.save(permission);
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
    // Validate once up front so a rejected request changes nothing.
    const actor = await this.assertCanManagePermissions(updatedBy);
    this.assertRoleEditable(role);
    const results: RolePermission[] = [];
    for (const perm of permissions) {
      results.push(
        await this.writeRolePermission(
          actor,
          role,
          perm.module,
          perm.action,
          perm.enabled,
          perm.description,
        ),
      );
    }
    return results;
  }

  async getUserPermissions(userId: number): Promise<UserPermission[]> {
    return this.userPermissions.find({ where: { userId } });
  }

  async getUserPermission(
    userId: number,
    module: PermissionModule,
    action: PermissionAction,
  ): Promise<UserPermission | null> {
    return this.userPermissions.findOne({
      where: { userId, module, action },
    });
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

    const granter = await this.assertCanManagePermissions(grantedBy);
    if (user.role === UserRole.SUPERUSER) {
      throw new ForbiddenException(
        "Super Admin permissions are fixed and cannot be changed",
      );
    }
    this.audit(granter, "USER_PERMISSION_SET", `${userId}:${module}:${action}`, {
      userId,
      module,
      permissionAction: action,
      enabled,
      expiresAt,
    });

    let permission = await this.getUserPermission(userId, module, action);
    if (!permission) {
      permission = this.userPermissions.create({
        userId,
        module,
        action,
        enabled,
        grantedBy,
        expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      } as any) as unknown as UserPermission;
    } else {
      permission.enabled = enabled;
      permission.grantedBy = grantedBy;
      permission.expiresAt = expiresAt ? new Date(expiresAt) : undefined;
    }
    return this.userPermissions.save(permission);
  }

  async removeUserPermission(
    userId: number,
    module: PermissionModule,
    action: PermissionAction,
    removedBy?: number,
  ): Promise<boolean> {
    const actor = await this.assertCanManagePermissions(removedBy);
    this.audit(actor, "USER_PERMISSION_REMOVED", `${userId}:${module}:${action}`, {
      userId,
      module,
      permissionAction: action,
    });
    const result = await this.userPermissions.delete({
      userId,
      module,
      action,
    });
    return (result.affected || 0) > 0;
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

    const allPermissions = await this.rolePermissions.find();
    return modules.map((module) => {
      const usedActions = new Set<PermissionAction>();
      allPermissions.forEach((p) => {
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
