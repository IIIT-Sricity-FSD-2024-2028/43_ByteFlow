import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  UseGuards,
  Query,
  BadRequestException,
  Request,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiHeader,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { TaskStatus, TaskPriority } from "../common/enums/task-status.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { TasksService } from "./tasks.service";
import { CreateTaskDto } from "./dto/create-task.dto";
import { UpdateTaskDto } from "./dto/update-task.dto";
import { UpdateTaskStatusDto } from "./dto/update-task-status.dto";

@ApiTags("Tasks")
@Controller("tasks")
@UseGuards(JwtAuthGuard, RolesGuard, FarmerOnboardingGuard)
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
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  @ApiOperation({ summary: "Get all tasks" })
  @ApiResponse({ status: 200, description: "Tasks retrieved successfully" })
  findAll(
    @Request() req: any,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    const role = req.user.role as UserRole;
    return this.tasksService.getAllTasks(
      userId || undefined,
      role,
    );
  }

  @Get("paged")
  @ApiOperation({ summary: "Get tasks with server-side pagination, search and status filters" })
  findPaged(
    @Request() req: any,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("q") q?: string,
    @Query("status") status?: string,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    const role = req.user.role as UserRole;
    return this.tasksService.getTasksPaged(
      userId || undefined,
      role,
      {
        page: Math.max(1, parseInt(page || "1", 10) || 1),
        limit: Math.min(100, Math.max(1, parseInt(limit || "20", 10) || 20)),
        q: (q || "").trim() || undefined,
        status: (status || "").trim() || undefined,
      },
    );
  }

  @Get(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get task by ID" })
  @ApiResponse({ status: 200, description: "Task found" })
  @ApiResponse({ status: 404, description: "Task not found" })
  findOne(
    @Request() req: any,
    @Param("id") id: string,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    return this.tasksService.getTaskById(
      +id,
      userId || undefined,
      req.user.role as UserRole,
    );
  }

  @Get("status/:status")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get tasks by status" })
  @ApiParam({ enum: TaskStatus, name: "status" })
  @ApiResponse({ status: 200, description: "Tasks by status" })
  findByStatus(
    @Param("status") status: TaskStatus,
    @Request() req: any,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    return this.tasksService.getTasksByStatus(
      status,
      userId || undefined,
      req.user.role as UserRole,
    );
  }

  @Get("priority/:priority")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get tasks by priority" })
  @ApiParam({ enum: TaskPriority, name: "priority" })
  @ApiResponse({ status: 200, description: "Tasks by priority" })
  findByPriority(
    @Param("priority") priority: TaskPriority,
    @Request() req: any,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    return this.tasksService.getTasksByPriority(
      priority,
      userId || undefined,
      req.user.role as UserRole,
    );
  }

  @Get("worker/:workerId")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get worker's tasks" })
  @ApiParam({ name: "workerId", description: "Worker ID" })
  @ApiResponse({ status: 200, description: "Worker tasks" })
  findByWorker(
    @Param("workerId") workerId: string,
    @Request() req: any,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    return this.tasksService.getWorkerTasks(
      +workerId,
      userId || undefined,
      req.user.role as UserRole,
    );
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Create new task" })
  @ApiResponse({ status: 201, description: "Task created successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  create(
    @Request() req: any,
    @Body() createTaskDto: CreateTaskDto,
  ) {
    const creatorId = Number(req.user.id || req.user.sub);
    return this.tasksService.createTask(
      createTaskDto,
      creatorId || undefined,
      req.user.role as UserRole,
    );
  }

  @Put(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Update task" })
  @ApiResponse({ status: 200, description: "Task updated successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  update(
    @Request() req: any,
    @Param("id") id: string,
    @Body() updateTaskDto: UpdateTaskDto,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    return this.tasksService.updateTask(
      +id,
      updateTaskDto,
      userId || undefined,
      req.user.role as UserRole,
    );
  }

  @Patch(":id/status")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Update task status" })
  @ApiResponse({ status: 200, description: "Task status updated" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  updateStatus(
    @Param("id") id: string,
    @Body() body: UpdateTaskStatusDto,
    @Request() req: any,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    return this.tasksService.updateTaskStatus(
      +id,
      body?.status,
      userId || undefined,
      req.user.role as UserRole,
      body?.progress,
      body?.startLocation,
    );
  }

  @Post(":id/assignment-response")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker accepts or declines an assigned task" })
  respondToAssignment(
    @Param("id") id: string,
    @Body() body: { accepted: boolean },
    @Request() req: any,
  ) {
    if (typeof body?.accepted !== "boolean") {
      throw new BadRequestException("accepted must be a boolean.");
    }
    return this.tasksService.respondToAssignment(
      +id,
      Number(req.user.id || req.user.sub),
      body.accepted,
    );
  }

  @Post(":id/submit-review")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker asks the farmer to inspect a finished task" })
  submitForReview(
    @Param("id") id: string,
    @Body() body: { note?: string },
    @Request() req: any,
  ) {
    return this.tasksService.submitForReview(
      +id,
      Number(req.user.id || req.user.sub),
      body || {},
    );
  }

  @Post(":id/review")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Farmer approves an inspected task or sends it back" })
  reviewTask(
    @Param("id") id: string,
    @Body() body: { decision: "approve" | "send-back"; reason?: string },
    @Request() req: any,
  ) {
    return this.tasksService.reviewTask(
      +id,
      Number(req.user.id || req.user.sub),
      req.user.role as UserRole,
      body as any,
    );
  }

  @Patch(":id/cancel")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Cancel a task without deleting it" })
  @ApiResponse({ status: 200, description: "Task cancelled" })
  cancelTask(
    @Param("id") id: string,
    @Body() body: { reason?: string },
    @Request() req: any,
  ) {
    return this.tasksService.cancelTask(
      +id,
      Number(req.user.id || req.user.sub) || undefined,
      req.user.role as UserRole,
      body?.reason,
    );
  }

  @Delete(":id")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Delete task (admin only; normal workflow uses cancel)" })
  @ApiResponse({ status: 200, description: "Task deleted successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  remove(
    @Request() req: any,
    @Param("id") id: string,
  ) {
    return this.tasksService.deleteTask(
      +id,
      Number(req.user.id || req.user.sub) || undefined,
      req.user.role as UserRole,
    );
  }
}
