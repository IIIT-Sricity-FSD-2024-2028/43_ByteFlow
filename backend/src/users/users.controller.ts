import {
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
  BadRequestException,
  ForbiddenException,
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
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { UsersService } from "./users.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { ModuleRef } from "@nestjs/core";
import { AdminService } from "../admin/admin.service";
import {
  Requester,
  assertCanCreateUser,
  assertCanDeleteUser,
  assertCanUpdateUser,
} from "./user-access.policy";

const ALL_ROLES = Object.values(UserRole);

@ApiTags("Users")
@Controller("users")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Admin, Supervisor, Farmer, or Worker",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID making the request",
  required: false,
})
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly moduleRef: ModuleRef,
  ) {}

  private requester(userId?: string, role?: string): Requester {
    return { id: userId ? parseInt(userId, 10) : undefined, role };
  }

  // AdminModule imports UsersModule, so resolve AdminService lazily.
  private audit(requester: Requester, action: string, targetId: number, metadata?: any) {
    try {
      const admin = this.moduleRef.get(AdminService, { strict: false });
      void admin.logAudit({
        actorId: requester.id,
        actorRole: requester.role || "unknown",
        action,
        targetType: "User",
        targetId: String(targetId),
        result: "SUCCESS",
        metadata,
      });
    } catch {
      // Auditing must never block the user action itself.
    }
  }

  @Get()
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.FARMER,
  )
  @ApiOperation({ summary: "Get all users" })
  @ApiResponse({ status: 200, description: "Users retrieved successfully" })
  async findAll(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.usersService.getAllUsers(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("paged")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
  )
  @ApiOperation({ summary: "Paginated user list with server-side search" })
  async findPaged(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("q") q?: string,
    @Query("roleFilter") roleFilter?: string,
    @Query("status") status?: string,
    @Query("excludeAdmin") excludeAdmin?: string,
  ) {
    return this.usersService.getUsersPaged(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
      {
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 20,
        q,
        role: roleFilter,
        status,
        excludeAdmin: excludeAdmin === "true",
      },
    );
  }

  @Get("me/profile")
  @Roles(UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get my profile" })
  async getMyProfile(@Headers("x-user-id") userId: string) {
    const id = parseInt(userId, 10);
    if (!id) throw new BadRequestException("User ID is required in header x-user-id");
    return this.usersService.getUserById(id);
  }

  @Patch("me/profile")
  @Roles(UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Update my own profile (name and phone only)" })
  async updateMyProfile(
    @Headers("x-user-id") userId: string,
    @Body() body: { name?: string; phone?: string },
  ) {
    const id = parseInt(userId, 10);
    if (!id) throw new BadRequestException("User ID is required in header x-user-id");
    const allowed = new Set(["name", "phone"]);
    const unexpected = Object.keys(body || {}).filter((k) => !allowed.has(k));
    if (unexpected.length) {
      throw new BadRequestException(
        `These fields cannot be edited here: ${unexpected.join(", ")}`,
      );
    }
    const patch: { name?: string; phone?: string } = {};
    if (body?.name !== undefined) {
      const name = String(body.name).trim().replace(/\s+/g, " ");
      if (name.length < 2 || name.length > 80) {
        throw new BadRequestException("Name must be between 2 and 80 characters.");
      }
      patch.name = name;
    }
    if (body?.phone !== undefined) {
      const phone = String(body.phone).trim();
      if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
        throw new BadRequestException("Enter a valid phone number.");
      }
      patch.phone = phone;
    }
    if (!Object.keys(patch).length) {
      throw new BadRequestException("Nothing to update.");
    }
    return this.usersService.updateUser(id, patch as any, id);
  }

  @Get(":id([0-9]+)")
  @Roles(...ALL_ROLES)
  @ApiOperation({ summary: "Get user by ID" })
  @ApiResponse({ status: 200, description: "User found" })
  @ApiResponse({ status: 404, description: "User not found" })
  async findOne(@Param("id") id: string) {
    return this.usersService.getUserById(+id);
  }

  @Get("role/:role")
  @Roles(
    UserRole.ADMIN,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
    UserRole.WORKER,
  )
  @ApiOperation({ summary: "Get users by role" })
  @ApiResponse({ status: 200, description: "Users retrieved by role" })
  async findByRole(
    @Param("role") role: UserRole,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") roleHeader: string,
  ) {
    return this.usersService.getUsersByRole(
      role,
      userId ? parseInt(userId, 10) : undefined,
      roleHeader as any,
    );
  }

  @Get("search/query")
  @Roles(...ALL_ROLES)
  @ApiOperation({ summary: "Search users by name, email, or phone" })
  @ApiQuery({ name: "q", description: "Search query" })
  @ApiResponse({ status: 200, description: "Search results" })
  async search(@Query("q") query: string) {
    return this.usersService.searchUsers(query);
  }

  @Get("farmers/overview")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Get farmers overview for supervisor" })
  @ApiResponse({ status: 200, description: "Farmer overview retrieved" })
  async getFarmersOverview(@Query("supervisorId") supervisorId: string) {
    return this.usersService.getFarmersOverviewForSupervisor(
      supervisorId ? +supervisorId : undefined,
    );
  }

  @Get("supervisor/:supervisorId/farmers")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Get farmers assigned to supervisor" })
  @ApiResponse({ status: 200, description: "Farmers list retrieved" })
  async getFarmersBySupervisor(@Param("supervisorId") supervisorId: string) {
    return this.usersService.getFarmersBySupervisor(+supervisorId);
  }

  @Post()
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
  )
  @UseGuards(FarmerOnboardingGuard)
  @ApiOperation({ summary: "Create new user" })
  @ApiResponse({ status: 201, description: "User created successfully" })
  @ApiResponse({ status: 400, description: "Invalid input data" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async create(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Body() createUserDto: CreateUserDto,
  ) {
    const requester = this.requester(userId, role);
    assertCanCreateUser(requester, createUserDto.role);
    const user = await this.usersService.createUser(createUserDto, requester.id);
    this.audit(requester, "USER_CREATED", user.id, { role: user.role });
    return user;
  }

  @Put(":id")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
  )
  @UseGuards(FarmerOnboardingGuard)
  @ApiOperation({ summary: "Update user" })
  @ApiResponse({ status: 200, description: "User updated successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async update(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Param("id") id: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    const requester = this.requester(userId, role);
    const target = await this.usersService.getUserById(+id);
    assertCanUpdateUser(requester, target as any, updateUserDto as any);
    const updated = await this.usersService.updateUser(+id, updateUserDto, requester.id);
    const changed = Object.keys(updateUserDto).filter((k) => k !== "password");
    const roleChange =
      updateUserDto.role && updateUserDto.role !== target.role
        ? { from: target.role, to: updateUserDto.role }
        : undefined;
    this.audit(requester, roleChange ? "USER_ROLE_CHANGED" : "USER_UPDATED", +id, {
      fields: changed,
      ...(roleChange ? { role: roleChange } : {}),
    });
    return updated;
  }

  @Delete("me")
  @Roles(UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Delete my account and anonymise my data (Feature 9)" })
  async deleteMe(
    @Headers("x-user-id") userId: string,
    @Body() body: { password?: string; confirm?: string },
  ) {
    const id = parseInt(userId, 10);
    if (!id) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.usersService.deleteOwnAccount(id, body || {});
  }

  @Delete(":id")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN, UserRole.FARMER)
  @UseGuards(FarmerOnboardingGuard)
  @ApiOperation({ summary: "Delete user" })
  @ApiResponse({ status: 200, description: "User deleted successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async remove(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Param("id") id: string,
  ) {
    const requester = this.requester(userId, role);
    const target = await this.usersService.getUserById(+id);
    assertCanDeleteUser(requester, target as any);
    const result = await this.usersService.deleteUser(+id, requester.id, role as any);
    this.audit(requester, "USER_DELETED", +id, { email: target.email, role: target.role });
    return result;
  }

  @Patch(":id/unassign-worker")
  @Roles(UserRole.FARMER, UserRole.ADMIN)
  @ApiOperation({ summary: "Unassign a worker from the farmer (history is preserved)" })
  async unassignWorker(
    @Headers("x-user-id") userId: string,
    @Param("id") id: string,
  ) {
    const farmerId = parseInt(userId, 10);
    if (!farmerId) throw new BadRequestException("User ID is required in header x-user-id");
    return this.usersService.unassignWorker(parseInt(id, 10), farmerId);
  }

  @Get("pending-approvals")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Get all pending approval accounts" })
  @ApiResponse({ status: 200, description: "Pending approvals retrieved" })
  async getPendingApprovals() {
    return this.usersService.getPendingApprovals();
  }

  @Patch(":id/approve")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Approve a pending user account" })
  @ApiResponse({ status: 200, description: "User approved successfully" })
  @ApiResponse({ status: 404, description: "User not found" })
  async approveUser(@Param("id") id: string) {
    return this.usersService.approveUser(+id);
  }

  @Patch(":id/reject")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Reject a pending user account" })
  @ApiResponse({ status: 200, description: "User rejected successfully" })
  @ApiResponse({ status: 404, description: "User not found" })
  async rejectUser(@Param("id") id: string) {
    return this.usersService.rejectUser(+id);
  }

  @Get("stats")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN1, UserRole.ADMIN2, UserRole.ADMIN3)
  @ApiOperation({ summary: "Get user statistics for admin dashboard" })
  @ApiResponse({ status: 200, description: "User stats retrieved" })
  async getUserStats() {
    return this.usersService.getUserStats();
  }

  @Put(":id/farmer-profile")
  @Roles(UserRole.FARMER, UserRole.ADMIN)
  @ApiOperation({ summary: "Update farmer profile onboarding details" })
  @ApiResponse({
    status: 200,
    description: "Farmer profile updated successfully",
  })
  async updateFarmerProfile(
    @Param("id") id: string,
    @Body() profileData: any,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    // RolesGuard lets every admin-family role through as Admin, so name both.
    if (role !== UserRole.ADMIN && role !== UserRole.SUPERUSER && Number(userId) !== +id) {
      throw new ForbiddenException("You can only update your own farmer profile.");
    }
    return this.usersService.updateFarmerProfile(+id, profileData);
  }
}
