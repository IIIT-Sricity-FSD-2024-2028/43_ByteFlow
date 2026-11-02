import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Headers,
  Query,
  UseInterceptors,
  UploadedFile,
  Res,
  BadRequestException,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import {
  ApiBody,
  ApiConsumes,
  ApiTags,
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { IssueStatus, IssueCategory } from "../common/enums/issue-status.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { IssuesService } from "./issues.service";
import { issueMulterOptions } from "../upload/upload.controller";
import { CreateIssueDto } from "./dto/create-issue.dto";
import { UpdateIssueDto } from "./dto/update-issue.dto";

@ApiTags("Issues")
@Controller("issues")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Admin, Supervisor, Farmer, or Worker",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID of the requester",
  required: false,
})
export class IssuesController {
  constructor(private readonly service: IssuesService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get all issues (filtered by role)" })
  @ApiResponse({ status: 200, description: "Returns list of issues" })
  findAll(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getAll(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("paged")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get issues with server-side pagination, search and filters" })
  findPaged(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("q") q?: string,
    @Query("status") status?: string,
    @Query("category") category?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    return this.service.getPaged(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
      {
        page: Math.max(1, parseInt(page || "1", 10) || 1),
        limit: Math.min(100, Math.max(1, parseInt(limit || "20", 10) || 20)),
        q: (q || "").trim() || undefined,
        status: (status || "").trim() || undefined,
        category: (category || "").trim() || undefined,
        from: (from || "").trim() || undefined,
        to: (to || "").trim() || undefined,
      },
    );
  }

  @Get("stats/overview")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Get aggregated complaint and issue statistics" })
  @ApiResponse({
    status: 200,
    description: "Returns complaint metrics and breakdown",
  })
  getStats(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getAdminStats(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Post(":id/reopen")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Reopen a resolved issue with a reason (Feature 4)" })
  reopen(
    @Param("id") id: string,
    @Body() body: { reason?: string },
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.reopen(
      parseInt(id, 10),
      userId ? parseInt(userId, 10) : 0,
      role as any,
      body?.reason || "",
    );
  }

  @Post(":id/escalate")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Escalate a repeatedly reopened issue (Feature 4)" })
  escalate(
    @Param("id") id: string,
    @Body() body: { reason?: string },
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.escalate(
      parseInt(id, 10),
      userId ? parseInt(userId, 10) : 0,
      role as any,
      body?.reason,
    );
  }

  @Patch(":id/escalation")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Acknowledge or resolve a complaint (Feature 4)" })
  respondToEscalation(
    @Param("id") id: string,
    @Body() body: { action?: string; notes?: string },
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    const action = String(body?.action || "").toLowerCase();
    if (action !== "acknowledge" && action !== "resolve") {
      throw new BadRequestException(
        "action must be 'acknowledge' or 'resolve'",
      );
    }
    return this.service.respondToEscalation(
      parseInt(id, 10),
      userId ? parseInt(userId, 10) : 0,
      role as any,
      action as "acknowledge" | "resolve",
      body?.notes,
    );
  }

  @Get(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get issue by ID" })
  @ApiResponse({ status: 200, description: "Returns issue details" })
  @ApiResponse({ status: 404, description: "Issue not found" })
  findOne(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Param("id") id: string,
  ) {
    return this.service.getById(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("status/:status")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get issues by status" })
  @ApiResponse({ status: 200, description: "Returns filtered list of issues" })
  findByStatus(
    @Param("status") status: IssueStatus,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getByStatus(
      status,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("category/:category")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get issues by category" })
  @ApiResponse({ status: 200, description: "Returns filtered list of issues" })
  findByCategory(
    @Param("category") category: IssueCategory,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getByCategory(
      category,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Report a new issue" })
  @ApiResponse({ status: 201, description: "Issue reported successfully" })
  create(@Body() dto: CreateIssueDto, @Headers("x-user-id") userId: string) {
    const reporterId = userId ? parseInt(userId, 10) : null;
    return this.service.create(dto, reporterId);
  }

  @Post(":id/attachment")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @UseInterceptors(FileInterceptor("file", issueMulterOptions))
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { file: { type: "string", format: "binary" } },
    },
  })
  @ApiOperation({ summary: "Attach a photo to an issue (Feature 3)" })
  uploadAttachment(
    @Param("id") id: string,
    @UploadedFile() file: Express.Multer.File,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.addAttachment(
      parseInt(id, 10),
      file,
      userId ? parseInt(userId, 10) : 0,
      role as any,
    );
  }

  @Get(":id/attachment/:filename")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Download an issue photo (authorised viewers only)" })
  async getAttachment(
    @Param("id") id: string,
    @Param("filename") filename: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Res() res: Response,
  ) {
    const attachment = await this.service.getAttachmentFile(
      parseInt(id, 10),
      filename,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
    res.setHeader("Content-Type", attachment.mimetype);
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${attachment.originalName.replace(/["\r\n]/g, "")}"`,
    );
    res.sendFile(attachment.path);
  }

  @Put(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Update issue details" })
  @ApiResponse({ status: 200, description: "Issue updated successfully" })
  update(
    @Param("id") id: string,
    @Body() dto: UpdateIssueDto,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.update(
      +id,
      dto,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Patch(":id/status")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Update issue status" })
  @ApiResponse({ status: 200, description: "Issue status updated" })
  updateStatus(
    @Param("id") id: string,
    @Body()
    body: { status: IssueStatus; resolutionNotes?: string; adminName?: string },
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    const status = body.status || (body as any);
    return this.service.updateStatus(
      +id,
      status,
      body.adminName || "Admin",
      body.resolutionNotes,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Patch(":id/assign")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Assign issue / complaint to staff" })
  @ApiResponse({ status: 200, description: "Issue assigned successfully" })
  assign(
    @Param("id") id: string,
    @Body() body: { assigneeId: number; adminName?: string },
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.assign(
      +id,
      body.assigneeId,
      body.adminName || "Admin",
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Delete(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Delete an issue" })
  @ApiResponse({ status: 200, description: "Issue deleted" })
  remove(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.delete(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }
}
