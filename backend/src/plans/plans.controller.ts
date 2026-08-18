import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Headers,
  Query,
  UseGuards,
  BadRequestException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiHeader,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { PlansService, CreatePlanDto, UpdatePlanDto } from "./plans.service";

@ApiTags("Plans")
@Controller("plans")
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
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Post()
  @Roles(UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Create a new supervision service plan" })
  async createPlan(
    @Headers("x-user-id") userIdStr: string,
    @Body() body: CreatePlanDto,
  ) {
    const supervisorId = parseInt(userIdStr, 10) || (body as any).supervisorId;
    if (!supervisorId) {
      throw new BadRequestException("Supervisor ID is required");
    }
    return this.plansService.createPlan(supervisorId, body);
  }

  @Get("supervisor/:supervisorId")
  @ApiOperation({ summary: "Get plans offered by a specific supervisor" })
  async getSupervisorPlans(
    @Param("supervisorId") supervisorIdStr: string,
    @Query("includeInactive") includeInactive?: string,
  ) {
    const supervisorId = parseInt(supervisorIdStr, 10);
    const incInactive = includeInactive === "true";
    return this.plansService.getPlansBySupervisor(supervisorId, incInactive);
  }

  @Get("all")
  @ApiOperation({ summary: "Get all active supervision plans across all supervisors" })
  async getAllActivePlans() {
    return this.plansService.getAllActivePlans();
  }

  @Get(":id")
  @ApiOperation({ summary: "Get plan details by ID" })
  async getPlanById(@Param("id") idStr: string) {
    return this.plansService.getPlanById(parseInt(idStr, 10));
  }

  @Put(":id")
  @Roles(UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Update an existing supervision plan" })
  async updatePlan(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
    @Body() body: UpdatePlanDto,
  ) {
    const supervisorId = parseInt(userIdStr, 10);
    return this.plansService.updatePlan(parseInt(idStr, 10), supervisorId, body);
  }

  @Patch(":id/status")
  @Roles(UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Enable or disable a supervision plan" })
  async togglePlanStatus(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
    @Body() body: { isActive?: boolean },
  ) {
    const supervisorId = parseInt(userIdStr, 10);
    return this.plansService.togglePlanStatus(parseInt(idStr, 10), supervisorId, body?.isActive);
  }

  @Delete(":id")
  @Roles(UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Delete a supervision plan" })
  async deletePlan(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
  ) {
    const supervisorId = parseInt(userIdStr, 10);
    return this.plansService.deletePlan(parseInt(idStr, 10), supervisorId);
  }
}
