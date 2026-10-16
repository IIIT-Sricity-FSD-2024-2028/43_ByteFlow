import {
  Controller,
  Get,
  Post,
  Patch,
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
import { SupervisorApprovalGuard } from "../common/supervisors/supervisor-approval.guard";
import {
  SupervisionsService,
  RequestSupervisionDto,
  RespondSupervisionDto,
} from "./supervisions.service";

@ApiTags("Supervisions")
@Controller("supervisions")
@UseGuards(RolesGuard, SupervisorApprovalGuard)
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
  constructor(private readonly supervisionsService: SupervisionsService) {}

  @Get("discover")
  @ApiOperation({
    summary:
      "Farmer discovers admin-approved, active supervisors and their three predefined plans",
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

  @Get("my-requests")
  @Roles(UserRole.FARMER, UserRole.ADMIN)
  @ApiOperation({
    summary: "Get all supervision requests & active plans for logged-in farmer",
  })
  async getMyFarmerSupervisions(@Headers("x-user-id") userIdStr: string) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.supervisionsService.getFarmerSupervisions(farmerId);
  }

  @Get("my-status")
  @Roles(UserRole.FARMER, UserRole.ADMIN)
  @ApiOperation({
    summary:
      "Lightweight supervisor summary for the farmer dashboard (no heavy discovery payload)",
  })
  async getMySupervisionStatus(@Headers("x-user-id") userIdStr: string) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.supervisionsService.getMySupervisionStatus(farmerId);
  }

  @Get("farmer/:farmerId")
  @ApiOperation({ summary: "Get supervision requests for a specific farmer" })
  async getFarmerSupervisions(@Param("farmerId") farmerIdStr: string) {
    return this.supervisionsService.getFarmerSupervisions(
      parseInt(farmerIdStr, 10),
    );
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
  @ApiOperation({
    summary: "Get supervision requests for a specific supervisor",
  })
  async getSupervisorSupervisions(
    @Param("supervisorId") supervisorIdStr: string,
  ) {
    return this.supervisionsService.getSupervisorSupervisions(
      parseInt(supervisorIdStr, 10),
    );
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
}
