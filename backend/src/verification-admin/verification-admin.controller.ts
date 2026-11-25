import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { IsString, IsNotEmpty, IsOptional, IsIn } from "class-validator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { StrictRoles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { VerificationAdminService } from "./verification-admin.service";

class ProcessVerificationDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(["APPROVED", "REJECTED", "REQUEST_INFO"])
  action: string;

  @IsOptional()
  @IsString()
  rejectionReason?: string;

  @IsOptional()
  @IsString()
  infoRequestReason?: string;

  @IsOptional()
  @IsString()
  reviewerNotes?: string;
}

class HistoryQueryDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsString()
  action?: string;

  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  offset?: string;
}

@ApiTags("Verification Admin")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("verification-admin")
export class VerificationAdminController {
  constructor(
    private readonly verificationAdminService: VerificationAdminService,
  ) {}

  @Get("stats")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get verification statistics" })
  @ApiResponse({
    status: 200,
    description: "Verification statistics retrieved",
  })
  async getStats() {
    return this.verificationAdminService.getStats();
  }

  @Get("queue")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get full verification queue with all types" })
  @ApiResponse({ status: 200, description: "Verification queue retrieved" })
  async getQueue(@Query("status") status?: string) {
    if (status) {
      return this.verificationAdminService.getQueueByStatus(status);
    }
    return this.verificationAdminService.getQueue();
  }

  @Get("supervisors")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get all supervisors with approval status" })
  @ApiResponse({ status: 200, description: "Supervisors retrieved" })
  async getAllSupervisors(@Query("status") status?: string) {
    if (status) {
      return this.verificationAdminService.getSupervisorsByStatus(status);
    }
    return this.verificationAdminService.getAllSupervisorsWithStatus();
  }

  @Get("verification/:id")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get verification details by ID" })
  @ApiResponse({ status: 200, description: "Verification details retrieved" })
  async getVerification(@Param("id", ParseIntPipe) id: number) {
    return this.verificationAdminService.getVerificationDetails(id);
  }

  @Patch("verification/:id/process")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({
    summary: "Process verification (approve/reject/request_info)",
  })
  @ApiResponse({ status: 200, description: "Verification processed" })
  @ApiResponse({
    status: 400,
    description: "Validation failed or approval blockers remain",
  })
  @ApiResponse({ status: 409, description: "Invalid state transition" })
  async processVerification(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ProcessVerificationDto,
    @Request() req: any,
  ) {
    return this.verificationAdminService.processVerification(
      id,
      dto.action as "APPROVED" | "REJECTED" | "REQUEST_INFO",
      {
        rejectionReason: dto.rejectionReason,
        infoRequestReason: dto.infoRequestReason,
        reviewerNotes: dto.reviewerNotes,
      },
      { id: req.user.id, role: req.user.role },
    );
  }

  @Patch("verification/:id/claim")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Claim an application for review" })
  async claimVerification(
    @Param("id", ParseIntPipe) id: number,
    @Request() req: any,
  ) {
    return this.verificationAdminService.claim(id, {
      id: req.user.id,
      role: req.user.role,
    });
  }

  @Patch("verification/:id/release")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Release a review claim" })
  async releaseVerification(
    @Param("id", ParseIntPipe) id: number,
    @Request() req: any,
  ) {
    return this.verificationAdminService.release(id, {
      id: req.user.id,
      role: req.user.role,
    });
  }

  @Get("verification/:id/blockers")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "List the conditions blocking approval" })
  async getBlockers(@Param("id", ParseIntPipe) id: number) {
    return { blockers: await this.verificationAdminService.getApprovalBlockers(id) };
  }

  @Get("certifications")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get certification verification queue" })
  @ApiResponse({ status: 200, description: "Certification queue retrieved" })
  async getCertifications() {
    return this.verificationAdminService.getCertificationQueue();
  }

  @Get("documents")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get document review queue" })
  @ApiResponse({ status: 200, description: "Document review queue retrieved" })
  async getDocuments() {
    return this.verificationAdminService.getDocumentReviewQueue();
  }

  @Get("history")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get verification history/audit trail" })
  @ApiResponse({ status: 200, description: "Verification history retrieved" })
  async getHistory(@Query() query: HistoryQueryDto) {
    return this.verificationAdminService.getHistory({
      userId: query.userId ? parseInt(query.userId, 10) : undefined,
      action: query.action,
      from: query.from,
      to: query.to,
      limit: query.limit ? parseInt(query.limit, 10) : undefined,
      offset: query.offset ? parseInt(query.offset, 10) : undefined,
    });
  }

  @Get("supervisors/pending")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get pending supervisors" })
  @ApiResponse({ status: 200, description: "Pending supervisors retrieved" })
  async getPendingSupervisors() {
    return this.verificationAdminService.getPendingSupervisors();
  }

  @Patch("supervisors/:id/approve")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Approve supervisor" })
  @ApiResponse({ status: 200, description: "Supervisor approved" })
  async approveSupervisor(
    @Param("id", ParseIntPipe) id: number,
    @Request() req: any,
  ) {
    return this.verificationAdminService.approveSupervisor(id, req.user.id);
  }

  @Patch("supervisors/:id/reject")
  @StrictRoles(UserRole.SUPERVISOR_VERIFICATION_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Reject supervisor with reason" })
  @ApiResponse({ status: 200, description: "Supervisor rejected" })
  async rejectSupervisor(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: { rejectionReason?: string },
    @Request() req: any,
  ) {
    return this.verificationAdminService.rejectSupervisor(
      id,
      body.rejectionReason,
      req.user.id,
    );
  }
}
