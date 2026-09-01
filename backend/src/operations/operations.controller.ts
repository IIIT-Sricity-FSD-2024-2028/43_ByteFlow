import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
  Request,
  ParseIntPipe,
} from "@nestjs/common";
import { IsString, IsIn, IsOptional, IsEnum } from "class-validator";
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { OperationsService } from "./operations.service";
import { TaskStatus } from "../tasks/entities/task.entity";
import { IssueStatus, IssueCategory } from "../issues/entities/issue.entity";
import { InspectionStatus } from "../inspections/entities/inspection.entity";

class UpdateTaskStatusDto {
  @ApiProperty({ enum: TaskStatus })
  @IsEnum(TaskStatus)
  status: TaskStatus;
}

class UpdateIssueStatusDto {
  @ApiProperty({ enum: IssueStatus })
  @IsEnum(IssueStatus)
  status: IssueStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

class RespondRequestDto {
  @ApiProperty({ enum: ["inspection", "supervision", "worker_farmer"] })
  @IsIn(["inspection", "supervision", "worker_farmer"])
  type: "inspection" | "supervision" | "worker_farmer";

  @ApiProperty()
  @IsString()
  status: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  responseNotes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}

@ApiTags("Operations Admin")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OPERATIONS_ADMIN)
@Controller("operations")
export class OperationsController {
  constructor(private readonly operationsService: OperationsService) {}

  @Get("stats")
  @ApiOperation({ summary: "Get operational statistics" })
  @ApiResponse({ status: 200, description: "Operational statistics" })
  async getStats() {
    return this.operationsService.getStats();
  }

  @Get("farms")
  @ApiOperation({ summary: "Get all farms with details" })
  @ApiResponse({ status: 200, description: "List of farms" })
  async getFarms() {
    return this.operationsService.getFarms();
  }

  @Get("tasks")
  @ApiOperation({ summary: "Get tasks with filters" })
  @ApiResponse({ status: 200, description: "List of tasks" })
  async getTasks(
    @Query("status") status?: TaskStatus,
    @Query("priority") priority?: string,
    @Query("assignedWorker") assignedWorker?: string,
    @Query("createdBy") createdBy?: string,
  ) {
    return this.operationsService.getTasks({
      status,
      priority: priority as any,
      assignedWorker: assignedWorker ? parseInt(assignedWorker, 10) : undefined,
      createdBy: createdBy ? parseInt(createdBy, 10) : undefined,
    });
  }

  @Patch("tasks/:id/status")
  @ApiOperation({ summary: "Update task status" })
  @ApiResponse({ status: 200, description: "Task updated" })
  async updateTaskStatus(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateTaskStatusDto,
    @Request() req: any,
  ) {
    return this.operationsService.updateTaskStatus(
      id,
      dto.status,
      req.user.id,
    );
  }

  @Get("requests")
  @ApiOperation({ summary: "Get all requests" })
  @ApiResponse({ status: 200, description: "List of all requests" })
  async getRequests() {
    return this.operationsService.getRequests();
  }

  @Patch("requests/:id/respond")
  @ApiOperation({ summary: "Respond to a request" })
  @ApiResponse({ status: 200, description: "Request responded" })
  async respondToRequest(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: RespondRequestDto,
    @Request() req: any,
  ) {
    return this.operationsService.respondToRequest(id, dto, req.user.id);
  }

  @Get("inspections")
  @ApiOperation({ summary: "Get inspections with filters" })
  @ApiResponse({ status: 200, description: "List of inspections" })
  async getInspections(
    @Query("status") status?: InspectionStatus,
    @Query("farmId") farmId?: string,
    @Query("inspectorId") inspectorId?: string,
  ) {
    return this.operationsService.getInspections({
      status,
      farmId,
      inspectorId: inspectorId ? parseInt(inspectorId, 10) : undefined,
    });
  }

  @Get("issues")
  @ApiOperation({ summary: "Get issues with filters" })
  @ApiResponse({ status: 200, description: "List of issues" })
  async getIssues(
    @Query("status") status?: IssueStatus,
    @Query("priority") priority?: string,
    @Query("category") category?: IssueCategory,
  ) {
    return this.operationsService.getIssues({
      status,
      priority,
      category,
    });
  }

  @Patch("issues/:id/status")
  @ApiOperation({ summary: "Update issue status" })
  @ApiResponse({ status: 200, description: "Issue updated" })
  async updateIssueStatus(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateIssueStatusDto,
    @Request() req: any,
  ) {
    const userName = req.user.name || `Admin #${req.user.id}`;
    return this.operationsService.updateIssueStatus(
      id,
      dto.status,
      userName,
      dto.notes,
    );
  }

  @Get("reports/operations")
  @ApiOperation({ summary: "Get operational report data" })
  @ApiResponse({ status: 200, description: "Operational report" })
  async getOperationsReport() {
    return this.operationsService.getOperationsReport();
  }
}
