import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Headers,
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
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { VerificationsService } from "./verifications.service";

@ApiTags("Verifications")
@Controller("verifications")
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
export class VerificationsController {
  constructor(private readonly verificationsService: VerificationsService) {}

  @Post("submit")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({
    summary: "Submit supervisor verification documents & qualifications",
  })
  @ApiResponse({
    status: 201,
    description: "Verification submitted successfully",
  })
  async submitVerification(
    @Headers("x-user-id") userIdStr: string,
    @Body()
    body: {
      documents: any[];
      certifications?: any[];
      education: any;
      experience?: any;
    },
  ) {
    const userId = parseInt(userIdStr, 10);
    if (!userId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.verificationsService.submitVerification(userId, body);
  }

  @Get("my-status")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Get verification status for logged-in supervisor" })
  @ApiResponse({ status: 200, description: "Verification status retrieved" })
  async getMyStatus(@Headers("x-user-id") userIdStr: string) {
    const userId = parseInt(userIdStr, 10);
    if (!userId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.verificationsService.getMyVerification(userId);
  }

  @Get("pending")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Get all pending supervisor verification requests" })
  @ApiResponse({ status: 200, description: "Pending verifications retrieved" })
  async getPendingVerifications() {
    return this.verificationsService.getPendingVerifications();
  }

  @Get("supervisors/pending")
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      "Get every supervisor awaiting admin approval, including those who have not uploaded documents",
  })
  @ApiResponse({ status: 200, description: "Pending supervisors retrieved" })
  async getPendingSupervisors() {
    return this.verificationsService.getPendingSupervisors();
  }

  @Get("supervisors")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Get all supervisors with their approval state" })
  @ApiResponse({ status: 200, description: "Supervisors retrieved" })
  async getAllSupervisors() {
    return this.verificationsService.getAllSupervisors();
  }

  @Patch("supervisors/:userId/approve")
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: "Approve a supervisor so they become visible to farmers",
  })
  @ApiResponse({ status: 200, description: "Supervisor approved" })
  async approveSupervisor(@Param("userId") userId: string) {
    return this.verificationsService.approveSupervisor(+userId);
  }

  @Patch("supervisors/:userId/reject")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Reject a supervisor application" })
  @ApiResponse({ status: 200, description: "Supervisor rejected" })
  async rejectSupervisor(
    @Param("userId") userId: string,
    @Body() body: { rejectionReason?: string },
  ) {
    return this.verificationsService.rejectSupervisor(
      +userId,
      body?.rejectionReason,
    );
  }

  @Get("all")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Get all supervisor verifications" })
  @ApiResponse({ status: 200, description: "All verifications retrieved" })
  async getAllVerifications() {
    return this.verificationsService.getAllVerifications();
  }

  @Patch(":id/approve")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Approve supervisor verification request" })
  @ApiResponse({
    status: 200,
    description: "Verification approved successfully",
  })
  async approveVerification(@Param("id") id: string) {
    return this.verificationsService.approveVerification(+id);
  }

  @Patch(":id/reject")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Reject supervisor verification request" })
  @ApiResponse({
    status: 200,
    description: "Verification rejected successfully",
  })
  async rejectVerification(
    @Param("id") id: string,
    @Body() body: { rejectionReason?: string },
  ) {
    return this.verificationsService.rejectVerification(
      +id,
      body?.rejectionReason,
    );
  }
}
