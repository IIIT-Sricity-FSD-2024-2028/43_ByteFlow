import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Headers,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { IssueStatus, IssueCategory } from "../common/enums/issue-status.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { IssuesService } from "./issues.service";
import { CreateIssueDto } from "./dto/create-issue.dto";
import { UpdateIssueDto } from "./dto/update-issue.dto";

@ApiTags("Issues")
@Controller("issues")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Superuser, Supervisor, Farmer, or Worker",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID of the requester",
  required: false,
})
export class IssuesController {
  constructor(private readonly service: IssuesService) {}

  @Get()
  @ApiOperation({ summary: "Get all issues (filtered by role)" })
  @ApiResponse({ status: 200, description: "Returns list of issues" })
  findAll(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getAll(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("stats/overview")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Get aggregated complaint and issue statistics" })
  @ApiResponse({
    status: 200,
    description: "Returns complaint metrics and breakdown",
  })
  getStats(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getAdminStats(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get(":id")
  @ApiOperation({ summary: "Get issue by ID" })
  @ApiResponse({ status: 200, description: "Returns issue details" })
  @ApiResponse({ status: 404, description: "Issue not found" })
  findOne(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Param("id") id: string,
  ) {
    return this.service.getById(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("status/:status")
  @ApiOperation({ summary: "Get issues by status" })
  @ApiResponse({ status: 200, description: "Returns filtered list of issues" })
  findByStatus(
    @Param("status") status: IssueStatus,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getByStatus(
      status,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("category/:category")
  @ApiOperation({ summary: "Get issues by category" })
  @ApiResponse({ status: 200, description: "Returns filtered list of issues" })
  findByCategory(
    @Param("category") category: IssueCategory,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getByCategory(
      category,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Post()
  @Roles(
    UserRole.SUPERUSER,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
    UserRole.WORKER,
  )
  @ApiOperation({ summary: "Report a new issue" })
  @ApiResponse({ status: 201, description: "Issue reported successfully" })
  create(@Body() dto: CreateIssueDto, @Headers("x-user-id") userId: string) {
    const reporterId = userId ? parseInt(userId, 10) : null;
    return this.service.create(dto, reporterId);
  }

  @Put(":id")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Update issue details" })
  @ApiResponse({ status: 200, description: "Issue updated successfully" })
  update(
    @Param("id") id: string,
    @Body() dto: UpdateIssueDto,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.update(
      +id,
      dto,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Patch(":id/status")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Update issue status" })
  @ApiResponse({ status: 200, description: "Issue status updated" })
  updateStatus(
    @Param("id") id: string,
    @Body()
    body: { status: IssueStatus; resolutionNotes?: string; adminName?: string },
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    const status = body.status || (body as any);
    return this.service.updateStatus(
      +id,
      status,
      body.adminName || "Admin",
      body.resolutionNotes,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Patch(":id/assign")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Assign issue / complaint to staff" })
  @ApiResponse({ status: 200, description: "Issue assigned successfully" })
  assign(
    @Param("id") id: string,
    @Body() body: { assigneeId: number; adminName?: string },
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.assign(
      +id,
      body.assigneeId,
      body.adminName || "Admin",
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Delete(":id")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Delete an issue" })
  @ApiResponse({ status: 200, description: "Issue deleted" })
  remove(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.delete(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }
}
