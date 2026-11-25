import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import * as fs from "fs";
import { UserRole } from "../common/enums/role.enum";
import { Roles, StrictRoles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { VerificationsService } from "./verifications.service";
import {
  PrivateFileService,
  verificationMulterOptions,
} from "./private-file.service";
import {
  ApproveVerificationDto,
  DecisionReasonDto,
  RejectSupervisorDto,
  SubmitVerificationDto,
  SuspendVerificationDto,
  UploadVerificationDocumentDto,
} from "./dto/submit-verification.dto";

/**
 * Roles allowed to read identity evidence. Deliberately narrower than
 * `UserRole.ADMIN`: the RolesGuard treats every admin variant as satisfying
 * `ADMIN`, so accepting ADMIN here would let TechnicalAdmin/OperationsAdmin
 * read Aadhaar scans.
 */
const IDENTITY_READER_ROLES = [
  UserRole.SUPERVISOR_VERIFICATION_ADMIN,
  UserRole.SUPERUSER,
];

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
  constructor(
    private readonly verificationsService: VerificationsService,
    private readonly privateFiles: PrivateFileService,
  ) {}

  private requireUserId(userIdStr: string | undefined): number {
    const userId = parseInt(String(userIdStr || ""), 10);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return userId;
  }

  // ------------------------------------------------------------------
  // Supervisor: submission
  // ------------------------------------------------------------------

  @Post("submit")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({
    summary: "Submit or resubmit supervisor verification (creates a new version)",
  })
  @ApiResponse({ status: 201, description: "Verification submitted" })
  @ApiResponse({ status: 400, description: "Validation failed" })
  @ApiResponse({ status: 409, description: "Submission not allowed in the current state" })
  async submitVerification(
    @Headers("x-user-id") userIdStr: string,
    @Body() dto: SubmitVerificationDto,
  ) {
    return this.verificationsService.submitVerification(
      this.requireUserId(userIdStr),
      dto,
    );
  }

  @Get("my-status")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Get verification status for the signed-in supervisor" })
  async getMyStatus(@Headers("x-user-id") userIdStr: string) {
    return this.verificationsService.getMyVerification(
      this.requireUserId(userIdStr),
    );
  }

  // ------------------------------------------------------------------
  // Supervisor: private document upload
  // ------------------------------------------------------------------

  @Post("uploads")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({
    summary: "Upload one private verification document (PDF/PNG/JPEG)",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        file: { type: "string", format: "binary" },
        docType: { type: "string" },
        captureSource: { type: "string" },
        captureMeta: { type: "string" },
      },
      required: ["file", "docType"],
    },
  })
  @UseInterceptors(FileInterceptor("file", verificationMulterOptions))
  async uploadDocument(
    @Headers("x-user-id") userIdStr: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadVerificationDocumentDto,
  ) {
    const userId = this.requireUserId(userIdStr);
    if (!file) {
      throw new BadRequestException("No file was received.");
    }
    try {
      // Validate signature, extension, size and dimensions, then re-encode
      // images so EXIF/metadata never reaches disk.
      const stored = await this.privateFiles.store(file, dto.docType);
      let captureMeta: any = {};
      if (dto.captureMeta) {
        try {
          captureMeta = JSON.parse(dto.captureMeta);
        } catch {
          captureMeta = { raw: String(dto.captureMeta).slice(0, 500) };
        }
      }
      if (dto.captureSource) captureMeta.captureSource = dto.captureSource;

      return await this.verificationsService.registerDocument(
        userId,
        dto.docType,
        file,
        stored,
        captureMeta,
      );
    } catch (error) {
      // A rejected upload must never leave the file behind.
      this.privateFiles.removeQuietly(file.path);
      throw error;
    }
  }

  @Get("uploads")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "List my uploaded verification documents (metadata only)" })
  async listMyDocuments(@Headers("x-user-id") userIdStr: string) {
    return this.verificationsService.listMyDocuments(
      this.requireUserId(userIdStr),
    );
  }

  @Delete("uploads/:id")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Remove a document that is not yet submitted" })
  async removeDocument(
    @Headers("x-user-id") userIdStr: string,
    @Param("id", ParseIntPipe) id: number,
  ) {
    return this.verificationsService.removeDraftDocument(
      this.requireUserId(userIdStr),
      id,
    );
  }

  /**
   * Authenticated document retrieval.
   *
   * Allowed: the owning supervisor (their own application), and
   * SupervisorVerificationAdmin / Superuser. No public static route serves
   * this directory.
   */
  @Get(":id/documents/:documentId")
  @StrictRoles(
    UserRole.SUPERVISOR,
    UserRole.SUPERVISOR_VERIFICATION_ADMIN,
    UserRole.SUPERUSER,
  )
  @ApiOperation({ summary: "Download a private verification document (authorized)" })
  @ApiResponse({ status: 403, description: "Not allowed to read this document" })
  async downloadDocument(
    @Param("id", ParseIntPipe) id: number,
    @Param("documentId", ParseIntPipe) documentId: number,
    @Headers("x-user-id") userIdStr: string,
    @Headers("x-role") role: string,
    @Res({ passthrough: true }) res: any,
  ): Promise<StreamableFile> {
    const actorId = this.requireUserId(userIdStr);
    const meta = await this.verificationsService.getDocumentForDownload(
      id,
      documentId,
      { id: actorId, role },
    );

    const fullPath = this.privateFiles.resolve(meta.storedName);
    if (!fullPath) {
      throw new BadRequestException("The stored file is no longer available.");
    }

    // Identity documents must not be cached by browsers or proxies, and must
    // not be sniffed into an executable type.
    res.set({
      "Content-Type": meta.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(meta.originalName)}"`,
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      Pragma: "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    });
    return new StreamableFile(fs.createReadStream(fullPath));
  }

  // ------------------------------------------------------------------
  // Admin: queue and review
  // ------------------------------------------------------------------

  @Get("pending")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Pending verification applications" })
  async getPendingVerifications() {
    return this.verificationsService.getPendingVerifications();
  }

  @Get("all")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "All verification applications (document metadata only)" })
  async getAllVerifications(@Query("status") status?: string) {
    return this.verificationsService.getVerificationsByStatus(status);
  }

  @Get("supervisors/pending")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Supervisors awaiting an admin decision" })
  async getPendingSupervisors() {
    return this.verificationsService.getPendingSupervisors();
  }

  @Patch("supervisors/:userId/approve")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({
    summary: "Approve a supervisor (requires a valid, complete application)",
  })
  @ApiResponse({ status: 400, description: "Application is incomplete" })
  async approveSupervisor(
    @Param("userId", ParseIntPipe) userId: number,
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    return this.verificationsService.approveSupervisor(userId, {
      id: this.requireUserId(actorStr),
      role,
    });
  }

  @Patch("supervisors/:userId/reject")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Reject a supervisor application" })
  async rejectSupervisor(
    @Param("userId", ParseIntPipe) userId: number,
    @Body() body: RejectSupervisorDto,
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    return this.verificationsService.rejectSupervisor(
      userId,
      body?.rejectionReason,
      { id: this.requireUserId(actorStr), role },
    );
  }

  @Get("supervisors")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "All supervisors with their approval state" })
  async getAllSupervisors() {
    return this.verificationsService.getAllSupervisors();
  }

  @Get(":id")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Full application details for review" })
  async getVerification(@Param("id", ParseIntPipe) id: number) {
    return this.verificationsService.getVerificationDetails(id);
  }

  @Patch(":id/claim")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Claim an application for review (concurrency-safe)" })
  async claim(
    @Param("id", ParseIntPipe) id: number,
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    return this.verificationsService.claimForReview(id, {
      id: this.requireUserId(actorStr),
      role,
    });
  }

  @Patch(":id/release")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Release a review claim back to the queue" })
  async release(
    @Param("id", ParseIntPipe) id: number,
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    return this.verificationsService.releaseClaim(id, {
      id: this.requireUserId(actorStr),
      role,
    });
  }

  @Patch(":id/approve")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Approve a verification (all gates must pass)" })
  @ApiResponse({ status: 400, description: "Approval blockers present" })
  async approveVerification(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: ApproveVerificationDto,
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    return this.verificationsService.approveVerification(
      id,
      { id: this.requireUserId(actorStr), role },
      body?.reviewerNotes,
    );
  }

  @Patch(":id/reject")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Reject a verification (reason required)" })
  async rejectVerification(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: DecisionReasonDto,
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    const reason = body?.rejectionReason || body?.infoRequestReason;
    if (!reason) {
      throw new BadRequestException("A rejection reason is required.");
    }
    return this.verificationsService.rejectVerification(
      id,
      reason,
      { id: this.requireUserId(actorStr), role },
      body?.reviewerNotes,
    );
  }

  @Patch(":id/request-info")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Request more information from the supervisor" })
  async requestInfo(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: DecisionReasonDto,
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    const reason = body?.infoRequestReason || body?.rejectionReason;
    if (!reason) {
      throw new BadRequestException(
        "Describe what additional information is required.",
      );
    }
    return this.verificationsService.requestMoreInformation(
      id,
      reason,
      { id: this.requireUserId(actorStr), role },
      body?.reviewerNotes,
    );
  }

  @Patch(":id/suspend")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Suspend a verified supervisor" })
  async suspend(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: SuspendVerificationDto,
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    return this.verificationsService.suspendVerification(
      id,
      body?.reason || "",
      { id: this.requireUserId(actorStr), role },
    );
  }

  @Patch(":id/documents/:documentId/review")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Record a per-document review decision" })
  async reviewDocument(
    @Param("id", ParseIntPipe) id: number,
    @Param("documentId", ParseIntPipe) documentId: number,
    @Body() body: { decision: "VERIFIED" | "REJECTED"; reason?: string },
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    if (body?.decision !== "VERIFIED" && body?.decision !== "REJECTED") {
      throw new BadRequestException("Decision must be VERIFIED or REJECTED.");
    }
    return this.verificationsService.reviewDocument(
      id,
      documentId,
      body.decision,
      { id: this.requireUserId(actorStr), role },
      body?.reason,
    );
  }

  @Patch(":id/identity-check")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Record the manual photo/ID comparison" })
  async identityCheck(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: { photoMatchesId: boolean; notes?: string },
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    if (typeof body?.photoMatchesId !== "boolean") {
      throw new BadRequestException("photoMatchesId must be true or false.");
    }
    return this.verificationsService.recordIdentityCheck(
      id,
      body.photoMatchesId,
      { id: this.requireUserId(actorStr), role },
      body?.notes,
    );
  }

  @Patch(":id/notes")
  @StrictRoles(...IDENTITY_READER_ROLES)
  @ApiOperation({ summary: "Save reviewer notes" })
  async saveNotes(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: { notes?: string },
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    return this.verificationsService.setReviewerNotes(
      id,
      body?.notes ?? "",
      { id: this.requireUserId(actorStr), role },
    );
  }

  @Post("expiry-sweep")
  @StrictRoles(UserRole.SUPERUSER, UserRole.SUPERVISOR_VERIFICATION_ADMIN)
  @ApiOperation({
    summary:
      "Expire lapsed verifications and send renewal reminders (scheduler hook)",
  })
  async expirySweep(
    @Headers("x-user-id") actorStr: string,
    @Headers("x-role") role: string,
  ) {
    return this.verificationsService.runExpirySweep({
      id: this.requireUserId(actorStr),
      role,
    });
  }
}
