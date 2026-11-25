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
  BadRequestException,
  ForbiddenException,
  Request,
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
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import {
  assertCanAccessOwnProfile,
  assertCanUpdateFarmerProfile,
} from "./farmer-profile.utils";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { ModuleRef } from "@nestjs/core";
import { AdminService } from "../admin/admin.service";
import { reverseGeocode } from "../farm-weather/sources/reverse-geocoder";
import {
  Requester,
  assertCanCreateUser,
  assertCanDeleteUser,
  assertCanUpdateUser,
} from "./user-access.policy";

const ALL_ROLES = Object.values(UserRole);

@ApiTags("Users")
@Controller("users")
@UseGuards(JwtAuthGuard, RolesGuard)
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
    @Request() req: any,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    const role = req.user.role as UserRole;
    return this.usersService.getAllUsers(
      userId || undefined,
      role,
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
    @Request() req: any,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("q") q?: string,
    @Query("roleFilter") roleFilter?: string,
    @Query("status") status?: string,
    @Query("excludeAdmin") excludeAdmin?: string,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    const role = req.user.role as UserRole;
    return this.usersService.getUsersPaged(
      userId || undefined,
      role,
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
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Get my profile" })
  async getMyProfile(@Request() req: any) {
    assertCanAccessOwnProfile(req.user);
    const id = Number(req.user.id || req.user.sub);
    if (!id) throw new BadRequestException("User identity is missing.");
    return this.usersService.getUserById(id);
  }

  @Patch("me/profile")
  @Roles(UserRole.FARMER, UserRole.WORKER)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Update my own profile (name and phone only)" })
  async updateMyProfile(
    @Request() req: any,
    @Body() body: { name?: string; phone?: string },
  ) {
    assertCanAccessOwnProfile(req.user);
    const id = Number(req.user.id || req.user.sub);
    if (!id) throw new BadRequestException("User identity is missing.");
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
  async findOne(@Param("id") id: string, @Request() req: any) {
    const target = await this.usersService.getUserById(+id);
    const requesterId = Number(req.user.id || req.user.sub);
    const role = req.user.role as UserRole;
    if (
      role === UserRole.WORKER &&
      Number(target.id) !== requesterId
    ) {
      throw new ForbiddenException("Workers can only view their own profile.");
    }
    if (
      role === UserRole.FARMER &&
      !(
        target.role === UserRole.WORKER &&
        (await this.usersService.isFarmerWorker(requesterId, target.id))
      )
    ) {
      throw new ForbiddenException("You can only view your own workers.");
    }
    return target;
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
    @Request() req: any,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    return this.usersService.getUsersByRole(
      role,
      userId || undefined,
      req.user.role as UserRole,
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
  @ApiOperation({ summary: "Get farmers overview for the signed-in supervisor" })
  @ApiResponse({ status: 200, description: "Farmer overview retrieved" })
  async getFarmersOverview(
    @Request() req: any,
    @Query("supervisorId") supervisorId: string,
  ) {
    // A supervisor may only read their own farmer overview. Without this, the
    // omitted-id branch fell through to "every farmer in the system", and an
    // explicit id let any supervisor read another supervisor's farmers.
    const callerId = Number(req.user.id || req.user.sub);
    const requested = supervisorId ? Number(supervisorId) : callerId;
    if (!Number.isInteger(requested) || requested <= 0) {
      throw new BadRequestException("A valid supervisor ID is required.");
    }
    if (requested !== callerId) {
      throw new ForbiddenException(
        "You can only view your own assigned farmers.",
      );
    }
    return this.usersService.getFarmersOverviewForSupervisor(callerId);
  }

  @Get("supervisor/:supervisorId/farmers")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Get farmers actively assigned to me" })
  @ApiResponse({ status: 200, description: "Farmers list retrieved" })
  async getFarmersBySupervisor(
    @Request() req: any,
    @Param("supervisorId") supervisorId: string,
  ) {
    const callerId = Number(req.user.id || req.user.sub);
    const requested = Number(supervisorId);
    if (!Number.isInteger(requested) || requested <= 0) {
      throw new BadRequestException("A valid supervisor ID is required.");
    }
    if (requested !== callerId) {
      throw new ForbiddenException(
        "You can only view your own assigned farmers.",
      );
    }
    return this.usersService.getFarmersBySupervisor(callerId);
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
    @Request() req: any,
    @Body() createUserDto: CreateUserDto,
  ) {
    const requester = this.requester(
      String(req.user.id || req.user.sub),
      req.user.role,
    );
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
    @Request() req: any,
    @Param("id") id: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    const requester = this.requester(
      String(req.user.id || req.user.sub),
      req.user.role,
    );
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
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Delete my account and anonymise my data (Feature 9)" })
  async deleteMe(
    @Request() req: any,
    @Body() body: { password?: string; confirm?: string },
  ) {
    assertCanAccessOwnProfile(req.user);
    const id = Number(req.user.id || req.user.sub);
    if (!id) {
      throw new BadRequestException("Authenticated user identity is missing.");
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
    @Request() req: any,
    @Param("id") id: string,
  ) {
    const requester = this.requester(
      String(req.user.id || req.user.sub),
      req.user.role,
    );
    const target = await this.usersService.getUserById(+id);
    assertCanDeleteUser(requester, target as any);
    const result = await this.usersService.deleteUser(
      +id,
      requester.id,
      requester.role as any,
    );
    this.audit(requester, "USER_DELETED", +id, { email: target.email, role: target.role });
    return result;
  }

  @Patch(":id/unassign-worker")
  @Roles(UserRole.FARMER, UserRole.ADMIN)
  @ApiOperation({ summary: "Unassign a worker from the farmer (history is preserved)" })
  async unassignWorker(
    @Request() req: any,
    @Param("id") id: string,
  ) {
    const farmerId = Number(req.user.id || req.user.sub);
    if (!farmerId) throw new BadRequestException("Authenticated user identity is missing.");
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
  @UseGuards(JwtAuthGuard)
  async updateFarmerProfile(
    @Param("id") id: string,
    @Request() req: any,
    @Body() profileData: any,
  ) {
    const targetId = Number(id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      throw new BadRequestException("A valid farmer ID is required.");
    }
    assertCanUpdateFarmerProfile(
      { id: Number(req.user.id || req.user.sub), role: req.user.role },
      targetId,
    );
    return this.usersService.updateFarmerProfile(targetId, profileData);
  }

  @Get("me/workplace")
  @Roles(UserRole.SUPERVISOR)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: "Read my saved workplace/service location (identity from the session)",
  })
  async getWorkplace(@Request() req: any) {
    const supervisorId = Number(req.user.id || req.user.sub);
    if (!Number.isInteger(supervisorId) || supervisorId <= 0) {
      throw new BadRequestException("Authenticated supervisor identity is missing.");
    }
    return this.usersService.getSupervisorWorkplace(supervisorId);
  }

  @Get("me/workplace/reverse-geocode")
  @Roles(UserRole.SUPERVISOR)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary:
      "Suggest an address for a captured point (optional; manual address always works)",
  })
  async reverseGeocodeWorkplace(
    @Query("latitude") latitudeStr?: string,
    @Query("longitude") longitudeStr?: string,
  ) {
    const latitude = Number(latitudeStr);
    const longitude = Number(longitudeStr);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new BadRequestException(
        "Provide a valid latitude (-90..90) and longitude (-180..180).",
      );
    }
    return reverseGeocode(latitude, longitude);
  }

  @Put("me/workplace")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({
    summary:
      "Set my verified workplace/service location — the point farmer discovery measures from",
  })
  @UseGuards(JwtAuthGuard)
  async updateWorkplace(
    @Request() req: any,
    @Body()
    body: {
      latitude: number;
      longitude: number;
      accuracyM?: number;
      address?: string;
      locality?: string;
      city?: string;
      district?: string;
      state?: string;
      pinCode?: string;
      source?: string;
      serviceRadiusKm?: number;
    },
  ) {
    const supervisorId = Number(req.user.id || req.user.sub);
    if (!Number.isInteger(supervisorId) || supervisorId <= 0) {
      throw new BadRequestException("Authenticated supervisor identity is missing.");
    }
    return this.usersService.updateSupervisorWorkplace(supervisorId, body);
  }

  /**
   * Authorised administrator backfill for an existing supervisor who has no
   * coordinates (for example a supervisor verified before the location
   * requirement existed). The supervisor's verification status is not changed.
   */
  @Put(":id/workplace")
  @Roles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: "Set a supervisor's workplace/service location (verification admin backfill)",
  })
  async updateWorkplaceForSupervisor(
    @Request() req: any,
    @Param("id") id: string,
    @Body()
    body: {
      latitude: number;
      longitude: number;
      accuracyM?: number;
      address?: string;
      locality?: string;
      city?: string;
      district?: string;
      state?: string;
      pinCode?: string;
      source?: string;
    },
  ) {
    const targetId = Number(id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      throw new BadRequestException("A valid supervisor ID is required.");
    }
    const target = await this.usersService.getUserById(targetId);
    if (target.role !== UserRole.SUPERVISOR) {
      throw new BadRequestException("Only a supervisor has a workplace location.");
    }
    const updated = await this.usersService.updateSupervisorWorkplace(
      targetId,
      body,
    );
    const requester = this.requester(
      String(req.user.id || req.user.sub),
      req.user.role,
    );
    this.audit(requester, "SUPERVISOR_WORKPLACE_UPDATED", targetId, {
      source: updated.source,
      locationComplete: updated.locationComplete,
    });
    return updated;
  }
}
