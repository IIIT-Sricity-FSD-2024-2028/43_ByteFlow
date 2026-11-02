import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Headers,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiHeader,
  ApiQuery,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsService } from "./permissions.service";
import {
  PermissionModule,
  PermissionAction,
} from "./entities/permission.entity";
import {
  UpdateRolePermissionDto,
  BulkUpdateRolePermissionsDto,
  UserPermissionDto,
} from "./dto/update-role-permission.dto";

@ApiTags("Permissions")
@Controller("permissions")
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description:
    "User role: Superuser, Admin1, Admin2, Admin3, Supervisor, Farmer, Worker",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID making the request",
  required: false,
})
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get("matrix")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN1, UserRole.ADMIN2, UserRole.ADMIN3)
  @ApiOperation({ summary: "Get full permission matrix for all roles" })
  @ApiResponse({ status: 200, description: "Permission matrix retrieved" })
  async getPermissionMatrix() {
    return this.permissionsService.getPermissionMatrix();
  }

  @Get("modules")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN1, UserRole.ADMIN2, UserRole.ADMIN3)
  @ApiOperation({ summary: "Get all modules with their actions" })
  @ApiResponse({ status: 200, description: "Modules with actions retrieved" })
  async getModulesWithActions() {
    return this.permissionsService.getModulesWithActions();
  }

  @Get("role/:role")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN1, UserRole.ADMIN2, UserRole.ADMIN3)
  @ApiOperation({ summary: "Get all permissions for a specific role" })
  @ApiResponse({ status: 200, description: "Role permissions retrieved" })
  async getRolePermissions(@Param("role") role: UserRole) {
    return this.permissionsService.getRolePermissions(role);
  }

  @Get("check")
  @ApiOperation({ summary: "Check if current user has a specific permission" })
  @ApiQuery({ name: "module", enum: PermissionModule, required: true })
  @ApiQuery({ name: "action", enum: PermissionAction, required: true })
  @ApiResponse({ status: 200, description: "Permission check result" })
  async checkPermission(
    @Headers("x-user-id") userId: string,
    @Query("module") module: PermissionModule,
    @Query("action") action: PermissionAction,
  ) {
    if (!userId || !module || !action) {
      throw new BadRequestException(
        "x-user-id, module and action are required",
      );
    }
    const hasPermission = await this.permissionsService.checkPermission(
      parseInt(userId, 10),
      module,
      action,
    );
    return { hasPermission };
  }

  @Patch("role")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Update a single role permission" })
  @ApiResponse({ status: 200, description: "Permission updated" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async updateRolePermission(
    @Headers("x-user-id") userId: string,
    @Body() dto: UpdateRolePermissionDto,
  ) {
    return this.permissionsService.updateRolePermission(
      dto.role,
      dto.module,
      dto.action,
      dto.enabled,
      dto.description,
      userId ? parseInt(userId, 10) : undefined,
    );
  }

  @Post("role/bulk")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Bulk update role permissions" })
  @ApiResponse({ status: 200, description: "Permissions updated" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async bulkUpdateRolePermissions(
    @Headers("x-user-id") userId: string,
    @Body() dto: BulkUpdateRolePermissionsDto,
  ) {
    return this.permissionsService.bulkUpdateRolePermissions(
      dto.role,
      dto.permissions,
      userId ? parseInt(userId, 10) : undefined,
    );
  }

  @Get("user/:userId")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN1, UserRole.ADMIN2, UserRole.ADMIN3)
  @ApiOperation({ summary: "Get all permissions for a specific user" })
  @ApiResponse({ status: 200, description: "User permissions retrieved" })
  async getUserPermissions(@Param("userId") userId: string) {
    return this.permissionsService.getUserPermissions(parseInt(userId, 10));
  }

  @Post("user")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Set a user-specific permission override" })
  @ApiResponse({ status: 200, description: "User permission set" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async setUserPermission(
    @Headers("x-user-id") userId: string,
    @Body() dto: UserPermissionDto,
  ) {
    return this.permissionsService.setUserPermission(
      dto.userId,
      dto.module,
      dto.action,
      dto.enabled,
      userId ? parseInt(userId, 10) : undefined,
      dto.expiresAt,
    );
  }

  @Delete("user/:userId/:module/:action")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Remove a user-specific permission override" })
  @ApiResponse({ status: 200, description: "User permission removed" })
  async removeUserPermission(
    @Headers("x-user-id") actorId: string,
    @Param("userId") userId: string,
    @Param("module") module: PermissionModule,
    @Param("action") action: PermissionAction,
  ) {
    return this.permissionsService.removeUserPermission(
      parseInt(userId, 10),
      module,
      action,
      actorId ? parseInt(actorId, 10) : undefined,
    );
  }

  @Get("roles")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN1, UserRole.ADMIN2, UserRole.ADMIN3)
  @ApiOperation({ summary: "Get all available roles" })
  @ApiResponse({ status: 200, description: "Roles retrieved" })
  async getRoles() {
    return Object.values(UserRole);
  }

  @Get("modules/enum")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN1, UserRole.ADMIN2, UserRole.ADMIN3)
  @ApiOperation({ summary: "Get all available modules" })
  @ApiResponse({ status: 200, description: "Modules retrieved" })
  async getModules() {
    return Object.values(PermissionModule);
  }

  @Get("actions/enum")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN1, UserRole.ADMIN2, UserRole.ADMIN3)
  @ApiOperation({ summary: "Get all available actions" })
  @ApiResponse({ status: 200, description: "Actions retrieved" })
  async getActions() {
    return Object.values(PermissionAction);
  }
}
