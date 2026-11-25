import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Headers,
  Query,
  Req,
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
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import {
  SupervisionsService,
  RequestSupervisionDto,
  RespondSupervisionDto,
} from "./supervisions.service";
import { NearbySupervisorsService } from "./nearby-supervisors.service";

@ApiTags("Supervisions")
@Controller("supervisions")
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
export class SupervisionsController {
  constructor(
    private readonly supervisionsService: SupervisionsService,
    private readonly nearbyService: NearbySupervisorsService,
  ) {}

  /** Farmer-only identity resolution; admins are rejected by the role guard. */
  private requireUserId(req: any): number {
    const raw = req?.user?.id ?? req?.user?.sub ?? req?.headers?.["x-user-id"];
    const userId = Number(raw);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return userId;
  }

  private getAuthenticatedFarmerId(req: any): number {
    const role = req.user?.role;
    const adminRoles = [
      UserRole.ADMIN,
      UserRole.ADMIN1,
      UserRole.ADMIN2,
      UserRole.ADMIN3,
      UserRole.SUPERUSER,
      UserRole.TECHNICAL_ADMIN,
      UserRole.SUPERVISOR_VERIFICATION_ADMIN,
      UserRole.OPERATIONS_ADMIN,
    ];
    if (role !== UserRole.FARMER && !adminRoles.includes(role)) {
      throw new ForbiddenException("Only a farmer or administrator can access this data.");
    }
    const userId = Number(req.user.id || req.user.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return userId;
  }

  @Get("nearby")
  @Roles(UserRole.FARMER)
  @ApiOperation({
    summary:
      "Supervisors whose verified workplace is within 15 km of the caller's saved farm location",
  })
  @ApiResponse({
    status: 200,
    description:
      "Nearby supervisors, nearest first. radiusKm is clamped to 15 server-side.",
  })
  async nearbySupervisors(
    @Req() req: any,
    @Query("radiusKm") radiusKm?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    // The farmer identity comes from the session, never from the query string,
    // so a client cannot read another farmer's location by changing an id.
    const farmerId = this.requireUserId(req);
    return this.nearbyService.findNearby(farmerId, { radiusKm, limit, offset });
  }

  @Get("nearby/:supervisorId/eligible")
  @Roles(UserRole.FARMER)
  @ApiOperation({
    summary:
      "Re-check that one supervisor is inside the radius before selecting them",
  })
  async checkSupervisorEligibility(
    @Req() req: any,
    @Param("supervisorId") supervisorId: string,
  ) {
    const farmerId = this.requireUserId(req);
    const { distanceKm } = await this.nearbyService.assertSelectable(
      farmerId,
      Number(supervisorId),
    );
    return { supervisorId: Number(supervisorId), distanceKm, selectable: true };
  }

  @Get("discover")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({
    summary:
      "Deprecated: admin/supervisor directory. Farmer discovery must use /nearby, which enforces the configured radius and coordinates.",
  })
  async discoverSupervisors(
    @Query("search") search?: string,
    @Query("crop") crop?: string,
    @Query("experience") experience?: string,
    @Query("qualification") qualification?: string,
    @Query("location") location?: string,
    @Query("minPrice") minPrice?: string,
    @Query("maxPrice") maxPrice?: string,
  ) {
    return this.supervisionsService.discoverSupervisors({
      search,
      crop,
      experience,
      qualification,
      location,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
    });
  }

  @Get("supervisor/:supervisorId/profile")
  @ApiOperation({
    summary:
      "Get an approved supervisor's profile and their three predefined plans with live capacity",
  })
  async getSupervisorProfile(@Param("supervisorId") supervisorIdStr: string) {
    return this.supervisionsService.getSupervisorProfile(
      parseInt(supervisorIdStr, 10),
    );
  }

  @Post("request")
  @Roles(UserRole.FARMER, UserRole.ADMIN)
  @ApiOperation({
    summary:
      "Farmer requests one of the three predefined plans of an approved supervisor",
  })
  async requestSupervision(
    @Headers("x-user-id") userIdStr: string,
    @Body() body: RequestSupervisionDto,
  ) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.supervisionsService.requestSupervision(farmerId, body);
  }

  @Get("pricing")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "The logged-in farmer's land-size price band and billing cycles" })
  async getPricing(@Headers("x-user-id") userIdStr: string) {
    return this.supervisionsService.getPricing(parseInt(userIdStr, 10));
  }

  @Get("my-requests")
  @Roles(UserRole.FARMER, UserRole.ADMIN)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: "Get all supervision requests & active plans for logged-in farmer",
  })
  async getMyFarmerSupervisions(@Request() req: any) {
    const farmerId = this.getAuthenticatedFarmerId(req);
    return this.supervisionsService.getFarmerSupervisions(farmerId);
  }

  @Get("my-status")
  @Roles(UserRole.FARMER, UserRole.ADMIN)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary:
      "Lightweight supervisor summary for the farmer dashboard (no heavy discovery payload)",
  })
  async getMySupervisionStatus(@Request() req: any) {
    const farmerId = this.getAuthenticatedFarmerId(req);
    return this.supervisionsService.getMySupervisionStatus(farmerId);
  }

  @Get("farmer/:farmerId")
  @Roles(
    UserRole.FARMER,
    UserRole.SUPERVISOR,
    UserRole.ADMIN,
    UserRole.SUPERUSER,
  )
  @ApiOperation({ summary: "Get supervision requests for a specific farmer" })
  async getFarmerSupervisions(
    @Param("farmerId") farmerIdStr: string,
    @Headers("x-user-id") callerIdStr: string,
    @Headers("x-role") callerRole: string,
  ) {
    const farmerId = parseInt(farmerIdStr, 10);
    const callerId = parseInt(callerIdStr, 10);
    if (callerRole === UserRole.FARMER && callerId !== farmerId) {
      throw new ForbiddenException(
        "You can only read your own supervision requests.",
      );
    }
    // A supervisor may only see their own relationship with this farmer: the
    // history includes the plan, price and the farmer's land profile, so an
    // unscoped read leaked a competitor's request to any supervisor.
    if (callerRole === UserRole.SUPERVISOR) {
      const own = await this.supervisionsService.getFarmerSupervisions(
        farmerId,
        callerId,
      );
      return own;
    }
    return this.supervisionsService.getFarmerSupervisions(farmerId);
  }

  @Get("incoming")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN)
  @ApiOperation({
    summary:
      "Get all supervision requests & active supervised farmers for logged-in supervisor",
  })
  async getMySupervisorSupervisions(@Headers("x-user-id") userIdStr: string) {
    const supervisorId = parseInt(userIdStr, 10);
    if (!supervisorId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.supervisionsService.getSupervisorSupervisions(supervisorId);
  }

  @Get("supervisor/:supervisorId")
  @Roles(
    UserRole.SUPERVISOR,
    UserRole.ADMIN,
    UserRole.SUPERUSER,
    UserRole.FARMER,
  )
  @ApiOperation({
    summary: "Get supervision requests for a specific supervisor",
  })
  async getSupervisorSupervisions(
    @Param("supervisorId") supervisorIdStr: string,
    @Headers("x-user-id") callerIdStr: string,
    @Headers("x-role") callerRole: string,
  ) {
    const supervisorId = parseInt(supervisorIdStr, 10);
    const callerId = parseInt(callerIdStr, 10);
    if (callerRole === UserRole.SUPERVISOR && callerId !== supervisorId) {
      throw new ForbiddenException(
        "You can only read your own supervision requests.",
      );
    }
    return this.supervisionsService.getSupervisorSupervisions(supervisorId);
  }

  @Patch(":id/respond")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN)
  @ApiOperation({
    summary: "Supervisor accepts or rejects a supervision request",
  })
  async respondSupervisionRequest(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
    @Body() body: RespondSupervisionDto,
  ) {
    const supervisorId = parseInt(userIdStr, 10);
    if (!supervisorId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.supervisionsService.respondSupervisionRequest(
      parseInt(idStr, 10),
      supervisorId,
      body,
    );
  }

  @Patch(":id/cancel")
  @ApiOperation({ summary: "Cancel a supervision request or relationship" })
  async cancelSupervision(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
    @Headers("x-role") userRole: string,
    @Body() body: { reason?: string },
  ) {
    const userId = parseInt(userIdStr, 10);
    return this.supervisionsService.cancelSupervision(
      parseInt(idStr, 10),
      userId,
      userRole,
      body?.reason,
    );
  }

  @Patch(":id/request-changes")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN)
  @ApiOperation({ summary: "Ask the farmer to change a pending request" })
  async requestChanges(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
    @Body() body: { explanation?: string },
  ) {
    return this.supervisionsService.requestChanges(
      parseInt(idStr, 10),
      parseInt(userIdStr, 10),
      body?.explanation || "",
    );
  }

  @Patch(":id/resubmit")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Farmer resubmits a request after a change request" })
  async resubmit(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
    @Body()
    body: { notes?: string; requestedStartDate?: string; billingCycle?: string },
  ) {
    return this.supervisionsService.resubmitRequest(
      parseInt(idStr, 10),
      parseInt(userIdStr, 10),
      body || {},
    );
  }

  @Post(":id/request-again")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Farmer re-raises an expired request as a new request" })
  async requestAgain(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
  ) {
    return this.supervisionsService.requestAgain(
      parseInt(idStr, 10),
      parseInt(userIdStr, 10),
    );
  }

  @Get(":id/history")
  @ApiOperation({ summary: "Lifecycle timeline for one supervision request" })
  async requestHistory(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
    @Headers("x-role") userRole: string,
  ) {
    return this.supervisionsService.getRequestHistory(
      parseInt(idStr, 10),
      parseInt(userIdStr, 10),
      userRole,
    );
  }

  @Post("admin/expire-sweep")
  @Roles(UserRole.SUPERUSER, UserRole.ADMIN)
  @ApiOperation({ summary: "Run the supervision expiry sweep now (operations)" })
  async expireSweep() {
    return this.supervisionsService.runExpirySweep();
  }
}
