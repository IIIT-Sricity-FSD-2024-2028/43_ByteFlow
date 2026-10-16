import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  Request,
  ParseIntPipe,
} from "@nestjs/common";
import { IsString, IsIn, IsOptional, IsEnum } from "class-validator";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiProperty,
  ApiPropertyOptional,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { OperationsService } from "./operations.service";
import { SystemErrorsRepository } from "./system-errors.repository";
import { IncidentsRepository } from "./incidents.repository";
import { AlertsRepository } from "./alerts.repository";
import { OpsHealthService } from "./ops-health.service";
import { TaskStatus } from "../tasks/entities/task.entity";
import { IssueStatus, IssueCategory } from "../issues/entities/issue.entity";
import { InspectionStatus } from "../inspections/entities/inspection.entity";
import {
  SystemErrorSeverity,
  SystemErrorStatus,
} from "./entities/system-error.entity";
import { UpdateSystemErrorStatusDto } from "./dto/update-system-error-status.dto";
import {
  AssignSystemErrorDto,
  ResolveSystemErrorDto,
  AddSystemErrorNoteDto,
} from "./dto/system-error-action.dto";
import {
  CreateOperationalIncidentDto,
  UpdateIncidentStatusDto,
  AssignIncidentDto,
  ResolveIncidentDto,
  AddIncidentNoteDto,
  UpdateAlertStatusDto,
} from "./dto/operational.dto";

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
@Roles(UserRole.OPERATIONS_ADMIN, UserRole.SUPERUSER)
@Controller("operations")
export class OperationsController {
  constructor(
    private readonly operationsService: OperationsService,
    private readonly systemErrorsRepository: SystemErrorsRepository,
    private readonly incidentsRepository: IncidentsRepository,
    private readonly alertsRepository: AlertsRepository,
    private readonly opsHealthService: OpsHealthService,
  ) {}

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
    return this.operationsService.updateTaskStatus(id, dto.status, req.user.id);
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

  @Get("system-errors")
  @ApiOperation({ summary: "Get all system errors with optional filters" })
  @ApiResponse({ status: 200, description: "List of system errors" })
  async getSystemErrors(
    @Query("severity") severity?: SystemErrorSeverity,
    @Query("status") status?: SystemErrorStatus,
    @Query("module") module?: string,
    @Query("search") search?: string,
  ) {
    return this.systemErrorsRepository.findAll({
      severity,
      status,
      module,
      search,
    });
  }

  @Get("system-errors/stats")
  @ApiOperation({ summary: "Get system error dashboard statistics" })
  @ApiResponse({ status: 200, description: "System error statistics" })
  async getSystemErrorStats() {
    return this.systemErrorsRepository.getStats();
  }

  @Get("system-errors/:id")
  @ApiOperation({ summary: "Get a single system error by ID" })
  @ApiResponse({ status: 200, description: "System error details" })
  @ApiResponse({ status: 404, description: "System error not found" })
  async getSystemErrorById(@Param("id", ParseIntPipe) id: number) {
    const error = await this.systemErrorsRepository.findById(id);
    if (!error) {
      return { success: false, message: `System error #${id} not found` };
    }
    return error;
  }

  @Patch("system-errors/:id/status")
  @ApiOperation({ summary: "Update system error status" })
  @ApiResponse({ status: 200, description: "System error status updated" })
  async updateSystemErrorStatus(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateSystemErrorStatusDto,
    @Request() req: any,
  ) {
    const userName = req.user?.name || `Admin #${req.user?.id}`;
    const result = await this.systemErrorsRepository.updateStatus(
      id,
      dto.status,
      userName,
      dto.note,
    );
    if (!result) {
      return { success: false, message: `System error #${id} not found` };
    }
    return result;
  }

  @Patch("system-errors/:id/assign")
  @ApiOperation({ summary: "Assign a system error to an admin" })
  @ApiResponse({ status: 200, description: "System error assigned" })
  async assignSystemError(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: AssignSystemErrorDto,
    @Request() req: any,
  ) {
    const userName = req.user?.name || `Admin #${req.user?.id}`;
    const result = await this.systemErrorsRepository.assign(
      id,
      dto.assignedTo,
      userName,
    );
    if (!result) {
      return { success: false, message: `System error #${id} not found` };
    }
    return result;
  }

  @Patch("system-errors/:id/resolve")
  @ApiOperation({ summary: "Resolve a system error with resolution notes" })
  @ApiResponse({ status: 200, description: "System error resolved" })
  async resolveSystemError(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ResolveSystemErrorDto,
    @Request() req: any,
  ) {
    const userName = req.user?.name || `Admin #${req.user?.id}`;
    const result = await this.systemErrorsRepository.resolve(
      id,
      dto.resolutionNotes,
      userName,
    );
    if (!result) {
      return { success: false, message: `System error #${id} not found` };
    }
    return result;
  }

  @Post("system-errors/:id/notes")
  @ApiOperation({ summary: "Add a note to a system error" })
  @ApiResponse({ status: 200, description: "Note added" })
  async addSystemErrorNote(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: AddSystemErrorNoteDto,
    @Request() req: any,
  ) {
    const userName = req.user?.name || `Admin #${req.user?.id}`;
    const result = await this.systemErrorsRepository.addNote(
      id,
      dto.note,
      userName,
    );
    if (!result) {
      return { success: false, message: `System error #${id} not found` };
    }
    return result;
  }

  // ------------------------------------------------------------------
  // Operational Admin: Incidents
  // ------------------------------------------------------------------

  @Get("dashboard")
  @ApiOperation({ summary: "Operational dashboard metrics" })
  async getOperationalDashboard() {
    const [incidents, alerts] = await Promise.all([
      this.incidentsRepository.getStats(),
      this.alertsRepository.getStats(),
    ]);
    const errors = await this.systemErrorsRepository.getStats();
    const health = await this.opsHealthService.getHealth();
    return { incidents, alerts, errors, health };
  }

  @Get("incidents")
  @ApiOperation({ summary: "List operational incidents" })
  async listIncidents(
    @Query("severity") severity?: string,
    @Query("status") status?: string,
    @Query("category") category?: string,
    @Query("module") module?: string,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    const result = await this.incidentsRepository.findAll({
      severity: severity as any,
      status: status as any,
      category: category as any,
      module,
      search,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
    return result;
  }

  @Get("incidents/:id")
  @ApiOperation({ summary: "Get incident by id" })
  async getIncident(@Param("id", ParseIntPipe) id: number) {
    const result = await this.incidentsRepository.findById(id);
    if (!result) return { success: false, message: `Incident #${id} not found` };
    return result;
  }

  @Post("incidents")
  @ApiOperation({ summary: "Create an operational incident" })
  async createIncident(
    @Body() dto: CreateOperationalIncidentDto,
    @Request() req: any,
  ) {
    const userName = req.user?.name || `Admin #${req.user?.id}`;
    return this.incidentsRepository.create({
      title: dto.title,
      description: dto.description,
      category: dto.category,
      severity: dto.severity,
      module: dto.module,
      createdBy: userName,
      linkedErrorId: dto.linkedErrorId,
    });
  }

  @Patch("incidents/:id/status")
  @ApiOperation({ summary: "Update incident status" })
  async updateIncidentStatus(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateIncidentStatusDto,
    @Request() req: any,
  ) {
    const userName = req.user?.name || `Admin #${req.user?.id}`;
    const result = await this.incidentsRepository.updateStatus(
      id,
      dto.status,
      userName,
      dto.note,
    );
    if (!result) return { success: false, message: `Incident #${id} not found` };
    return result;
  }

  @Patch("incidents/:id/assign")
  @ApiOperation({ summary: "Assign incident owner" })
  async assignIncident(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: AssignIncidentDto,
    @Request() req: any,
  ) {
    const userName = req.user?.name || `Admin #${req.user?.id}`;
    const result = await this.incidentsRepository.assign(
      id,
      dto.owner,
      userName,
      dto.note,
    );
    if (!result) return { success: false, message: `Incident #${id} not found` };
    return result;
  }

  @Patch("incidents/:id/resolve")
  @ApiOperation({ summary: "Resolve an incident" })
  async resolveIncident(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ResolveIncidentDto,
    @Request() req: any,
  ) {
    const userName = req.user?.name || `Admin #${req.user?.id}`;
    const result = await this.incidentsRepository.resolve(
      id,
      dto.resolutionNotes,
      userName,
      dto.note,
    );
    if (!result) return { success: false, message: `Incident #${id} not found` };
    return result;
  }

  @Post("incidents/:id/notes")
  @ApiOperation({ summary: "Add note to incident" })
  async addIncidentNote(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: AddIncidentNoteDto,
    @Request() req: any,
  ) {
    const userName = req.user?.name || `Admin #${req.user?.id}`;
    const result = await this.incidentsRepository.addNote(
      id,
      dto.note,
      userName,
    );
    if (!result) return { success: false, message: `Incident #${id} not found` };
    return result;
  }

  // ------------------------------------------------------------------
  // Operational Admin: Alerts
  // ------------------------------------------------------------------

  @Get("alerts")
  @ApiOperation({ summary: "List operational alerts" })
  async listAlerts(
    @Query("severity") severity?: string,
    @Query("status") status?: string,
    @Query("source") source?: string,
    @Query("module") module?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    const result = await this.alertsRepository.findAll({
      severity: severity as any,
      status: status as any,
      source: source as any,
      module,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
    return result;
  }

  @Get("alerts/:id")
  @ApiOperation({ summary: "Get alert by id" })
  async getAlert(@Param("id", ParseIntPipe) id: number) {
    const result = await this.alertsRepository.findById(id);
    if (!result) return { success: false, message: `Alert #${id} not found` };
    return result;
  }

  @Patch("alerts/:id/status")
  @ApiOperation({ summary: "Update alert status" })
  async updateAlertStatus(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateAlertStatusDto,
  ) {
    const result = await this.alertsRepository.updateStatus(
      id,
      dto.status as any,
      dto.note,
    );
    if (!result) return { success: false, message: `Alert #${id} not found` };
    return result;
  }

  // ------------------------------------------------------------------
  // Operational Admin: System Health (ops overview)
  // ------------------------------------------------------------------

  @Get("system-health")
  @ApiOperation({ summary: "Operational system health overview" })
  async getOpsHealth() {
    return this.opsHealthService.getHealth();
  }
}
