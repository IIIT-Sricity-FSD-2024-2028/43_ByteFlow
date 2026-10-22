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
  Headers,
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
import { TasksService } from "./tasks.service";
import { CreateTaskDto } from "./dto/create-task.dto";
import { UpdateTaskDto } from "./dto/update-task.dto";

@ApiTags("Tasks")
@Controller("tasks")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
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
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.tasksService.getAllTasks(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get(":id")
  @ApiOperation({ summary: "Get task by ID" })
  @ApiResponse({ status: 200, description: "Task found" })
  @ApiResponse({ status: 404, description: "Task not found" })
  findOne(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Param("id") id: string,
  ) {
    return this.tasksService.getTaskById(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("status/:status")
  @ApiOperation({ summary: "Get tasks by status" })
  @ApiParam({ enum: TaskStatus, name: "status" })
  @ApiResponse({ status: 200, description: "Tasks by status" })
  findByStatus(@Param("status") status: TaskStatus) {
    return this.tasksService.getTasksByStatus(status);
  }

  @Get("priority/:priority")
  @ApiOperation({ summary: "Get tasks by priority" })
  @ApiParam({ enum: TaskPriority, name: "priority" })
  @ApiResponse({ status: 200, description: "Tasks by priority" })
  findByPriority(@Param("priority") priority: TaskPriority) {
    return this.tasksService.getTasksByPriority(priority);
  }

  @Get("worker/:workerId")
  @ApiOperation({ summary: "Get worker's tasks" })
  @ApiParam({ name: "workerId", description: "Worker ID" })
  @ApiResponse({ status: 200, description: "Worker tasks" })
  findByWorker(@Param("workerId") workerId: string) {
    return this.tasksService.getWorkerTasks(+workerId);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Create new task" })
  @ApiResponse({ status: 201, description: "Task created successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  create(
    @Headers("x-user-id") userId: string,
    @Body() createTaskDto: CreateTaskDto,
  ) {
    const creatorId = userId ? parseInt(userId, 10) : undefined;
    return this.tasksService.createTask(createTaskDto, creatorId);
  }

  @Put(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Update task" })
  @ApiResponse({ status: 200, description: "Task updated successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  update(
    @Headers("x-user-id") userId: string,
    @Param("id") id: string,
    @Body() updateTaskDto: UpdateTaskDto,
    @Headers("x-role") role: string,
  ) {
    return this.tasksService.updateTask(
      +id,
      updateTaskDto,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Patch(":id/status")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Update task status" })
  @ApiResponse({ status: 200, description: "Task status updated" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  updateStatus(
    @Param("id") id: string,
    @Body() body: { status: TaskStatus; progress?: number },
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.tasksService.updateTaskStatus(
      +id,
      body?.status,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
      body?.progress,
    );
  }

  @Post(":id/submit-review")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker submits a finished task for the farmer's review" })
  submitForReview(
    @Param("id") id: string,
    @Body() body: { note?: string; photoUrl?: string },
    @Headers("x-user-id") userId: string,
  ) {
    return this.tasksService.submitForReview(+id, parseInt(userId, 10), body || {});
  }

  @Post(":id/review")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Farmer approves a submitted task or sends it back" })
  reviewTask(
    @Param("id") id: string,
    @Body() body: { decision: "approve" | "send-back"; reason?: string },
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.tasksService.reviewTask(
      +id,
      parseInt(userId, 10),
      role as any,
      body as any,
    );
  }

  @Delete(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Delete task" })
  @ApiResponse({ status: 200, description: "Task deleted successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  remove(
    @Headers("x-user-id") userId: string,
    @Param("id") id: string,
    @Headers("x-role") role: string,
  ) {
    return this.tasksService.deleteTask(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }
}
