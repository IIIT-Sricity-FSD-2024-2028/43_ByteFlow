import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiHeader,
} from "@nestjs/swagger";
import { RolesGuard } from "../common/guards/roles.guard";
import { PlansService } from "./plans.service";
import {
  MAX_FARMERS_PER_PLAN,
  MAX_TOTAL_FARMERS_PER_SUPERVISOR,
  TOTAL_SYSTEM_PLANS,
} from "./system-plans";

/**
 * Plans are a read-only, system-owned resource.
 *
 * FarmOps defines exactly three plans and every approved supervisor offers
 * the same three. There are intentionally NO create / update / delete /
 * toggle endpoints: supervisors cannot manage plans.
 */
@ApiTags("Plans")
@Controller("plans")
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
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Get("system")
  @ApiOperation({
    summary:
      "Get the three predefined FarmOps supervision plans (system configuration)",
  })
  getSystemPlans() {
    return {
      totalPlans: TOTAL_SYSTEM_PLANS,
      maxFarmersPerPlan: MAX_FARMERS_PER_PLAN,
      maxFarmersPerSupervisor: MAX_TOTAL_FARMERS_PER_SUPERVISOR,
      managedBy: "FarmOps System",
      editableBySupervisors: false,
      plans: this.plansService.getSystemPlans(),
    };
  }

  @Get("supervisor/:supervisorId")
  @ApiOperation({
    summary:
      "Get the three predefined plans for a supervisor, including live slot availability",
  })
  async getSupervisorPlans(@Param("supervisorId") supervisorIdStr: string) {
    return this.plansService.getPlansForSupervisor(
      parseInt(supervisorIdStr, 10),
    );
  }

  @Get("supervisor/:supervisorId/capacity")
  @ApiOperation({
    summary: "Get per-plan and overall capacity usage for a supervisor",
  })
  async getSupervisorCapacity(@Param("supervisorId") supervisorIdStr: string) {
    return this.plansService.getSupervisorCapacity(
      parseInt(supervisorIdStr, 10),
    );
  }

  @Get("resolve")
  @ApiOperation({
    summary: "Resolve a plan from a supervisorId plus a plan code",
  })
  async resolvePlan(
    @Query("supervisorId") supervisorId?: string,
    @Query("planCode") planCode?: string,
    @Query("planId") planId?: string,
  ) {
    return this.plansService.resolvePlan({ supervisorId, planCode, planId });
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a supervisor plan by its encoded plan id" })
  async getPlanById(@Param("id") idStr: string) {
    return this.plansService.getPlanById(parseInt(idStr, 10));
  }
}
