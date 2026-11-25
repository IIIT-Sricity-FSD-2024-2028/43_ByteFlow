import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { RolesGuard } from "../common/guards/roles.guard";
import { LandService } from "../common/land/land.service";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { AssessmentService } from "./assessment.service";
import { PlansService } from "./plans.service";
import { PlotsService } from "./plots.service";
import { ReferenceService } from "./reference.service";

const FARMER = UserRole.FARMER;
const SUPERVISOR = UserRole.SUPERVISOR;

/**
 * Smart crop planning. The caller's id and role come from the signed token
 * (AuthIdentityMiddleware sets x-user-id / x-role); services check ownership.
 * Like the crops API, a farmer whose onboarding (payment) is not finished is refused.
 */
@ApiTags("Crop Planning")
@ApiBearerAuth("x-role")
@Controller("crop-planning")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
export class CropPlanningController {
  constructor(
    private readonly reference: ReferenceService,
    private readonly plots: PlotsService,
    private readonly assessment: AssessmentService,
    private readonly plans: PlansService,
    private readonly landService: LandService,
  ) {}

  // ----- reference data (read-only) -----

  @Get("reference/meta")
  @Roles(FARMER, SUPERVISOR)
  @ApiOperation({ summary: "Reference dataset version and row counts" })
  meta() {
    return this.reference.meta();
  }

  @Get("reference/crops")
  @Roles(FARMER, SUPERVISOR)
  @ApiOperation({ summary: "Crop catalog" })
  crops() {
    return this.reference.crops();
  }

  @Get("reference/crops/:id/calendars")
  @Roles(FARMER, SUPERVISOR)
  @ApiOperation({ summary: "Every crop-calendar row (season and sowing window) of a crop" })
  calendars(@Param("id") id: string) {
    return this.reference.calendars(id);
  }

  @Get("reference/rotation-rules")
  @Roles(FARMER, SUPERVISOR)
  rotationRules() {
    return this.reference.rotationRules();
  }

  @Get("reference/soil-ranges")
  @Roles(FARMER, SUPERVISOR)
  soilRanges() {
    return this.reference.soilRanges();
  }

  // ----- plots and soil tests (farmer's own) -----

  @Get("land")
  @Roles(FARMER)
  @ApiOperation({ summary: "The farmer's registered land and what is still free for a new crop" })
  async land(
    @Headers("x-user-id") userId: string,
    @Query("planId") planId?: string,
    @Query("cropId") cropId?: string,
    @Query("unit") unit?: string,
  ) {
    const allocation = await this.landService.allocation(Number(userId), {
      planId: planId ? Number(planId) : undefined,
      cropId: cropId ? Number(cropId) : undefined,
    });
    // A form working in a plot's unit asks for the figures in that unit.
    return this.landService.allocationIn(allocation, unit);
  }

  @Get("plots")
  @Roles(FARMER)
  listPlots(@Headers("x-user-id") userId: string) {
    return this.plots.list(Number(userId));
  }

  @Post("plots")
  @Roles(FARMER)
  createPlot(@Headers("x-user-id") userId: string, @Body() body: any) {
    return this.plots.create(Number(userId), body);
  }

  @Put("plots/:id")
  @Roles(FARMER)
  updatePlot(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plots.update(Number(userId), id, body);
  }

  @Delete("plots/:id")
  @Roles(FARMER)
  deletePlot(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number) {
    return this.plots.remove(Number(userId), id);
  }

  @Get("soil-tests")
  @Roles(FARMER)
  listSoilTests(@Headers("x-user-id") userId: string, @Query("plotId") plotId?: string) {
    return this.plots.listTests(Number(userId), plotId ? Number(plotId) : undefined);
  }

  @Post("plots/:id/soil-tests")
  @Roles(FARMER)
  createSoilTest(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) plotId: number, @Body() body: any) {
    return this.plots.createTest(Number(userId), plotId, body);
  }

  @Put("soil-tests/:id")
  @Roles(FARMER)
  updateSoilTest(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plots.updateTest(Number(userId), id, body);
  }

  @Delete("soil-tests/:id")
  @Roles(FARMER)
  deleteSoilTest(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number) {
    return this.plots.removeTest(Number(userId), id);
  }

  // ----- checks, recommendations, preview -----

  @Post("assess")
  @Roles(FARMER)
  @ApiOperation({ summary: "Season, sowing date, rotation, soil, water and budget checks for one crop" })
  assess(@Headers("x-user-id") userId: string, @Body() body: any) {
    return this.assessment.assess(Number(userId), body);
  }

  @Post("recommendations")
  @Roles(FARMER)
  @ApiOperation({ summary: "Top crops for a plot, scored only on checks with data" })
  recommend(@Headers("x-user-id") userId: string, @Body() body: any) {
    return this.assessment.recommend(Number(userId), body || {});
  }

  @Post("timeline-preview")
  @Roles(FARMER)
  @ApiOperation({ summary: "Checks plus the generated timeline, before saving" })
  preview(@Headers("x-user-id") userId: string, @Body() body: any) {
    return this.assessment.preview(Number(userId), body);
  }

  // ----- plans -----

  @Get("plans")
  @Roles(FARMER, SUPERVISOR)
  listPlans(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Query("status") status?: string,
    @Query("farmerId") farmerId?: string,
  ) {
    return this.plans.list({ id: Number(userId), role }, { status, farmerId: farmerId ? Number(farmerId) : undefined });
  }

  @Get("plans/:id")
  @Roles(FARMER, SUPERVISOR)
  getPlan(@Headers("x-user-id") userId: string, @Headers("x-role") role: string, @Param("id", ParseIntPipe) id: number) {
    return this.plans.detail({ id: Number(userId), role }, id);
  }

  @Post("plans")
  @Roles(FARMER)
  @ApiOperation({ summary: "Save a crop plan as a draft (submit: true also sends it to the supervisor)" })
  createPlan(@Headers("x-user-id") userId: string, @Body() body: any) {
    return this.plans.create(Number(userId), body || {});
  }

  @Put("plans/:id")
  @Roles(FARMER)
  updatePlan(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plans.update(Number(userId), id, body || {});
  }

  @Delete("plans/:id")
  @Roles(FARMER)
  deletePlan(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number) {
    return this.plans.remove(Number(userId), id);
  }

  @Post("plans/:id/submit")
  @Roles(FARMER)
  submit(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plans.submit(Number(userId), id, body || {});
  }

  @Post("plans/:id/withdraw")
  @Roles(FARMER)
  withdraw(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plans.withdraw(Number(userId), id, body || {});
  }

  @Post("plans/:id/request-changes")
  @Roles(SUPERVISOR)
  requestChanges(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plans.requestChanges(Number(userId), id, body || {});
  }

  @Post("plans/:id/approve")
  @Roles(SUPERVISOR)
  @ApiOperation({ summary: "Approve and send; with activities it is Edit and send" })
  approve(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plans.approve(Number(userId), id, body || {});
  }

  @Post("plans/:id/accept")
  @Roles(FARMER)
  accept(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number) {
    return this.plans.accept(Number(userId), id);
  }

  @Post("plans/:id/request-revision")
  @Roles(FARMER)
  requestRevision(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plans.requestRevision(Number(userId), id, body || {});
  }

  @Post("plans/:id/decline-modification")
  @Roles(SUPERVISOR)
  declineModification(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plans.declineModification(Number(userId), id, body || {});
  }

  @Post("plans/:id/request-cancellation")
  @Roles(FARMER)
  requestCancellation(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plans.requestCancellation(Number(userId), id, body || {});
  }

  @Post("plans/:id/approve-cancellation")
  @Roles(SUPERVISOR)
  approveCancellation(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number) {
    return this.plans.approveCancellation(Number(userId), id);
  }

  @Post("plans/:id/decline-cancellation")
  @Roles(SUPERVISOR)
  declineCancellation(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plans.declineCancellation(Number(userId), id, body || {});
  }

  @Post("plans/:id/cancel")
  @Roles(FARMER, SUPERVISOR)
  cancel(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.plans.cancel({ id: Number(userId), role }, id, body || {});
  }

  @Post("plans/:id/complete")
  @Roles(FARMER)
  complete(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number, @Body() body: any) {
    return this.plans.complete(Number(userId), id, body || {});
  }

  @Patch("plans/:id/progress/:activityId")
  @Roles(FARMER)
  progress(
    @Headers("x-user-id") userId: string,
    @Param("id", ParseIntPipe) id: number,
    @Param("activityId") activityId: string,
    @Body() body: any,
  ) {
    return this.plans.updateProgress(Number(userId), id, activityId, body || {});
  }

  // ----- history and reports -----

  @Get("history")
  @Roles(FARMER, SUPERVISOR)
  history(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Query("farmerId") farmerId?: string,
    @Query("plotId") plotId?: string,
  ) {
    return this.plans.history(
      { id: Number(userId), role },
      { farmerId: farmerId ? Number(farmerId) : undefined, plotId: plotId ? Number(plotId) : undefined },
    );
  }

  @Get("reports/farmers/:farmerId")
  @Roles(SUPERVISOR)
  @ApiOperation({ summary: "Crop planning history of one supervised farmer" })
  report(@Headers("x-user-id") userId: string, @Param("farmerId", ParseIntPipe) farmerId: number) {
    return this.plans.farmerReport(Number(userId), farmerId);
  }
}
