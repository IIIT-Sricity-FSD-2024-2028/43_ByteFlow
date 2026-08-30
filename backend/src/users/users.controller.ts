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

@ApiTags("Users")
@Controller("users")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Superuser, Supervisor, Farmer, or Worker",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID making the request",
  required: false,
})
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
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

  @Get(":id")
  @ApiOperation({ summary: "Get user by ID" })
  @ApiResponse({ status: 200, description: "User found" })
  @ApiResponse({ status: 404, description: "User not found" })
  async findOne(@Param("id") id: string) {
    return this.usersService.getUserById(+id);
  }

  @Get("role/:role")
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
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @UseGuards(FarmerOnboardingGuard)
  @ApiOperation({ summary: "Create new user" })
  @ApiResponse({ status: 201, description: "User created successfully" })
  @ApiResponse({ status: 400, description: "Invalid input data" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async create(
    @Headers("x-user-id") userId: string,
    @Body() createUserDto: CreateUserDto,
  ) {
    return this.usersService.createUser(
      createUserDto,
      userId ? parseInt(userId, 10) : undefined,
    );
  }

  @Put(":id")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @UseGuards(FarmerOnboardingGuard)
  @ApiOperation({ summary: "Update user" })
  @ApiResponse({ status: 200, description: "User updated successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async update(
    @Headers("x-user-id") userId: string,
    @Param("id") id: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.updateUser(
      +id,
      updateUserDto,
      userId ? parseInt(userId, 10) : undefined,
    );
  }

  @Delete(":id")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN3, UserRole.FARMER)
  @UseGuards(FarmerOnboardingGuard)
  @ApiOperation({ summary: "Delete user" })
  @ApiResponse({ status: 200, description: "User deleted successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async remove(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Param("id") id: string,
  ) {
    return this.usersService.deleteUser(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("pending-approvals")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN3)
  @ApiOperation({ summary: "Get all pending approval accounts" })
  @ApiResponse({ status: 200, description: "Pending approvals retrieved" })
  async getPendingApprovals() {
    return this.usersService.getPendingApprovals();
  }

  @Patch(":id/approve")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN3)
  @ApiOperation({ summary: "Approve a pending user account" })
  @ApiResponse({ status: 200, description: "User approved successfully" })
  @ApiResponse({ status: 404, description: "User not found" })
  async approveUser(@Param("id") id: string) {
    return this.usersService.approveUser(+id);
  }

  @Patch(":id/reject")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN3)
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

  @Post("link-worker")
  @Roles(UserRole.FARMER)
  @UseGuards(FarmerOnboardingGuard)
  @ApiOperation({
    summary:
      "Link an independently registered worker to farmer by email or phone",
  })
  @ApiResponse({ status: 200, description: "Worker linked successfully" })
  @ApiResponse({ status: 404, description: "Worker not found" })
  async linkWorker(
    @Headers("x-user-id") userId: string,
    @Body() body: { identifier: string },
  ) {
    return this.usersService.linkWorkerToFarmer(
      parseInt(userId, 10),
      body.identifier,
    );
  }

  @Put(":id/farmer-profile")
  @Roles(UserRole.FARMER, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Update farmer profile onboarding details" })
  @ApiResponse({
    status: 200,
    description: "Farmer profile updated successfully",
  })
  async updateFarmerProfile(@Param("id") id: string, @Body() profileData: any) {
    return this.usersService.updateFarmerProfile(+id, profileData);
  }
}
