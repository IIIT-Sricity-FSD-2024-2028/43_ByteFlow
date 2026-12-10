import { Body, Controller, Delete, Get, Ip, NotFoundException, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service';
import { CurrentUser, RequirePermission, RequireRoles } from '../rbac/decorators';
import { RbacService } from '../rbac/rbac.service';
import { Permission, Role } from '../rbac/roles';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { AccountRoleDto, AccountStatusDto, AuditQuery, CreateStaffDto, ListQuery, RolePermissionsDto, UserPermissionDto, UserQuery } from './admin.dto';
import { AdminService } from './admin.service';

@ApiTags('Administration')
@ApiCookieAuth()
@Controller('admin')
export class AdminController {
  constructor(
    private readonly users: UsersService,
    private readonly rbac: RbacService,
    private readonly audit: AuditService,
    private readonly admin: AdminService,
  ) {}

  @RequirePermission(Permission.UsersView)
  @Get('overview')
  overview(@CurrentUser() actor: User) {
    return this.admin.overview(actor);
  }

  @RequirePermission(Permission.UsersView)
  @Get('users')
  list(@Query() query: UserQuery, @CurrentUser() actor: User) {
    return this.admin.users(actor, query);
  }

  @RequirePermission(Permission.UsersView)
  @Get('users/:id')
  detail(@Param('id', ParseIntPipe) id: number, @CurrentUser() actor: User, @Ip() ip: string) {
    return this.admin.user(actor, id, ip);
  }

  @RequireRoles(Role.SuperAdmin) @RequirePermission(Permission.UsersManage)
  @Put('users/:id/status')
  setStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: AccountStatusDto, @CurrentUser() actor: User, @Ip() ip: string) {
    return this.admin.setStatus(actor, id, dto.status, dto.reason, ip);
  }

  @RequireRoles(Role.SuperAdmin) @RequirePermission(Permission.UsersManage)
  @Put('users/:id/role')
  changeRole(@Param('id', ParseIntPipe) id: number, @Body() dto: AccountRoleDto, @CurrentUser() actor: User, @Ip() ip: string) {
    return this.admin.setRole(actor, id, dto.role, ip);
  }

  @RequirePermission(Permission.AuditView)
  @Get('audit')
  auditLog(@Query() query: AuditQuery) {
    return this.admin.auditLog(query);
  }

  @RequirePermission(Permission.SubscriptionsView)
  @Get('agreements')
  agreements(@Query() query: ListQuery) {
    return this.admin.agreements(query);
  }

  @RequirePermission(Permission.TransactionsView)
  @Get('transactions')
  transactions(@Query() query: ListQuery) {
    return this.admin.transactions(query);
  }

  @RequirePermission(Permission.OperationsView)
  @Get('operations')
  operations() {
    return this.admin.operations();
  }

  @RequirePermission(Permission.SystemView)
  @Get('system')
  system() {
    return this.admin.system();
  }

  @RequireRoles(Role.SuperAdmin) @RequirePermission(Permission.StaffCreate)
  @Post('staff')
  @ApiOperation({ summary: 'Provision a staff account (Super Admin)' })
  async createStaff(@Body() dto: CreateStaffDto, @CurrentUser() actor: User, @Ip() ip: string) {
    const { id, name, email, role } = await this.users.create({ ...dto, createdBy: actor.id }, (user, manager) =>
      this.audit.record({ action: 'staff.created', actor, target: { type: 'user', id: user.id }, details: { role: user.role }, ip }, manager),
    );
    return { id, name, email, role };
  }

  @RequirePermission(Permission.PermissionsView)
  @Get('roles')
  @ApiOperation({ summary: 'Roles, permissions and current grants' })
  roles() {
    return this.rbac.matrix();
  }

  @RequireRoles(Role.SuperAdmin) @RequirePermission(Permission.PermissionsManage)
  @Put('roles/:role/permissions')
  async setRole(@Param('role') role: string, @Body() dto: RolePermissionsDto, @CurrentUser() actor: User, @Ip() ip: string) {
    await this.rbac.setRolePermissions(actor, role, dto.permissions, ip);
    return this.rbac.matrix();
  }

  @RequireRoles(Role.SuperAdmin) @RequirePermission(Permission.PermissionsManage)
  @Put('users/:id/permissions')
  async setUser(@Param('id', ParseIntPipe) id: number, @Body() dto: UserPermissionDto, @CurrentUser() actor: User, @Ip() ip: string) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    await this.rbac.setUserPermission(actor, user, dto.permission, dto.granted, expiresAt, ip);
    return { permissions: await this.rbac.permissionsFor(user) };
  }

  @RequireRoles(Role.SuperAdmin) @RequirePermission(Permission.PermissionsManage)
  @Delete('users/:id/permissions/:permission')
  async clearUser(@Param('id', ParseIntPipe) id: number, @Param('permission') permission: string, @CurrentUser() actor: User, @Ip() ip: string) {
    await this.rbac.clearUserPermission(actor, id, permission, ip);
    return { cleared: true };
  }
}
