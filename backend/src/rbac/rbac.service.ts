import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { User } from '../users/user.entity';
import { PermissionRecord, RolePermission, RoleRecord, UserPermission } from './rbac.entity';
import { GOVERNANCE_PERMISSIONS, Role, STAFF_ROLES } from './roles';

@Injectable()
export class RbacService {
  constructor(
    @InjectRepository(RoleRecord) private readonly roles: Repository<RoleRecord>,
    @InjectRepository(PermissionRecord) private readonly permissions: Repository<PermissionRecord>,
    @InjectRepository(RolePermission) private readonly rolePermissions: Repository<RolePermission>,
    @InjectRepository(UserPermission) private readonly userPermissions: Repository<UserPermission>,
    private readonly audit: AuditService,
  ) {}

  // An account override wins (an expired one denies), otherwise the role grant decides.
  async permissionsFor(user: User): Promise<string[]> {
    const [fromRole, overrides] = await Promise.all([
      this.rolePermissions.findBy({ role: user.role }),
      this.userPermissions.findBy({ userId: user.id }),
    ]);
    const granted = new Set(fromRole.map((row) => row.permission));
    for (const override of overrides) {
      const live = !override.expiresAt || override.expiresAt > new Date();
      if (override.granted && live) granted.add(override.permission);
      else granted.delete(override.permission);
    }
    return [...granted].sort();
  }

  async matrix() {
    const [roles, permissions, grants] = await Promise.all([this.roles.find(), this.permissions.find(), this.rolePermissions.find()]);
    return {
      permissions: permissions.map((p) => p.code).sort(),
      governance: GOVERNANCE_PERMISSIONS,
      roles: roles.map((r) => ({ ...r, permissions: grants.filter((g) => g.role === r.name).map((g) => g.permission) })),
    };
  }

  async setRolePermissions(actor: User, role: string, codes: string[], ip?: string) {
    if (role === Role.SuperAdmin) throw new ForbiddenException('Super Admin permissions are fixed');
    if (!(await this.roles.existsBy({ name: role }))) throw new NotFoundException('Role not found');
    await this.assertKnown(codes);
    this.assertGrantable(role, codes);
    const after = [...new Set(codes)].sort();
    await this.rolePermissions.manager.transaction(async (manager) => {
      const before = (await manager.findBy(RolePermission, { role })).map((row) => row.permission).sort();
      await manager.delete(RolePermission, { role });
      await manager.insert(RolePermission, after.map((permission) => ({ role, permission })));
      await this.audit.record(
        { action: 'role_permissions.changed', actor, target: { type: 'role', id: role }, details: { before, after }, ip },
        manager,
      );
    });
  }

  async setUserPermission(actor: User, user: User, permission: string, granted: boolean, expiresAt: Date | null, ip?: string) {
    if (user.role === Role.SuperAdmin) throw new ForbiddenException('Super Admin permissions are fixed');
    await this.assertKnown([permission]);
    if (granted) this.assertGrantable(user.role, [permission]);
    await this.userPermissions.manager.transaction(async (manager) => {
      await manager.save(UserPermission, { userId: user.id, permission, granted, expiresAt });
      await this.audit.record(
        { action: 'user_permission.set', actor, target: { type: 'user', id: user.id }, details: { permission, granted, expiresAt }, ip },
        manager,
      );
    });
  }

  async clearUserPermission(actor: User, userId: number, permission: string, ip?: string) {
    await this.userPermissions.manager.transaction(async (manager) => {
      const result = await manager.delete(UserPermission, { userId, permission });
      if (!result.affected) return;
      await this.audit.record(
        { action: 'user_permission.cleared', actor, target: { type: 'user', id: userId }, details: { permission }, ip },
        manager,
      );
    });
  }

  // Staff permissions never reach public accounts, and governance never leaves the Super Admin.
  private assertGrantable(role: string, codes: string[]) {
    if (codes.length && !STAFF_ROLES.includes(role as Role)) throw new ForbiddenException('Staff permissions can only be given to staff accounts');
    const held = codes.filter((code) => GOVERNANCE_PERMISSIONS.includes(code));
    if (held.length) throw new ForbiddenException(`Only the Super Admin may hold ${held.join(', ')}`);
  }

  private async assertKnown(codes: string[]) {
    const known = new Set((await this.permissions.find()).map((p) => p.code));
    const unknown = codes.filter((code) => !known.has(code));
    if (unknown.length) throw new BadRequestException(`Unknown permission: ${unknown.join(', ')}`);
  }
}
