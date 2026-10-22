import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Headers,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ForbiddenException,
  BadRequestException,
  Res,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes } from "@nestjs/swagger";
import type { Response } from "express";
import { paymentProofMulterOptions } from "../upload/upload.controller";
import { ApiTags, ApiHeader, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { PaymentsService } from "./payments.service";

@ApiTags("Payments")
@ApiHeader({ name: "x-role", description: "User role", required: true })
@ApiHeader({ name: "x-user-id", description: "User ID", required: true })
@Controller("payments")
@UseGuards(RolesGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get("status")
  @Roles(UserRole.FARMER, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get current payment status for farmer" })
  async getStatus(
    @Headers("x-role") role: string,
    @Headers("x-user-id") userIdStr: string,
  ) {
    if (
      role !== UserRole.FARMER &&
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERUSER
    ) {
      throw new ForbiddenException("Only farmers can view payment status.");
    }
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.getStatusForFarmer(farmerId);
  }

  @Post("initiate")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Initiate payment for farmer's accepted plan" })
  async initiate(@Headers("x-user-id") userIdStr: string) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.initiate(farmerId);
  }

  @Post(":id/confirm")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Confirm payment" })
  async confirm(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
  ) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.confirm(parseInt(idStr, 10), farmerId);
  }

  @Post(":id/proof")
  @Roles(UserRole.FARMER)
  @UseInterceptors(FileInterceptor("file", paymentProofMulterOptions))
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        file: { type: "string", format: "binary" },
        transactionRef: { type: "string" },
      },
    },
  })
  @ApiOperation({ summary: "Upload a payment proof for supervisor review (Feature 8)" })
  async uploadProof(
    @Param("id") idStr: string,
    @UploadedFile() file: Express.Multer.File,
    @Body("transactionRef") transactionRef: string,
    @Headers("x-user-id") userIdStr: string,
  ) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.uploadProof(
      parseInt(idStr, 10),
      farmerId,
      file,
      transactionRef,
    );
  }

  @Get(":id/proof")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Download a payment proof (authorised viewers only)" })
  async getProof(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
    @Headers("x-role") role: string,
    @Res() res: Response,
  ) {
    const proof = await this.paymentsService.getProofFile(
      parseInt(idStr, 10),
      parseInt(userIdStr, 10),
      role,
    );
    res.setHeader("Content-Type", proof.mimetype);
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${proof.originalName.replace(/["\r\n]/g, "")}"`,
    );
    res.sendFile(proof.path);
  }

  @Patch(":id/proof/review")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Confirm or reject a payment proof (Feature 8)" })
  async reviewProof(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
    @Headers("x-role") role: string,
    @Body() body: { action?: string; notes?: string },
  ) {
    const action = String(body?.action || "").toLowerCase();
    if (action !== "confirm" && action !== "reject") {
      throw new BadRequestException("action must be 'confirm' or 'reject'");
    }
    return this.paymentsService.reviewProof(
      parseInt(idStr, 10),
      parseInt(userIdStr, 10),
      role,
      action as "confirm" | "reject",
      body?.notes,
    );
  }

  @Get("proof/inbox")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "List payment proofs awaiting supervisor review (Feature 8)" })
  async proofInbox(@Headers("x-user-id") userIdStr: string) {
    const supervisorId = parseInt(userIdStr, 10);
    if (!supervisorId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.listProofInbox(supervisorId);
  }

  @Get("payment/:id")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get one payment (authorised viewers)" })
  async getPaymentById(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
    @Headers("x-role") role: string,
  ) {
    return this.paymentsService.getPaymentForRequester(
      parseInt(idStr, 10),
      parseInt(userIdStr, 10),
      role,
    );
  }

  @Get("supervisor/farmers")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({
    summary:
      "Get connected farmers with subscription and payment details for supervisor",
  })
  async getSupervisorConnectedFarmers(@Headers("x-user-id") userIdStr: string) {
    const supervisorId = parseInt(userIdStr, 10);
    if (!supervisorId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.getSupervisorConnectedFarmers(supervisorId);
  }

  @Get("supervisor")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get payments received by logged-in supervisor" })
  async getMySupervisorPayments(@Headers("x-user-id") userIdStr: string) {
    const supervisorId = parseInt(userIdStr, 10);
    if (!supervisorId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.getPaymentsForSupervisor(supervisorId);
  }

  @Get("supervisor/:supervisorId")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get payments received by a specific supervisor" })
  async getSupervisorPayments(@Param("supervisorId") supervisorIdStr: string) {
    const supervisorId = parseInt(supervisorIdStr, 10);
    if (!supervisorId) {
      throw new BadRequestException("Invalid supervisor ID");
    }
    return this.paymentsService.getPaymentsForSupervisor(supervisorId);
  }

  @Get("transactions")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.TECHNICAL_ADMIN,
    UserRole.OPERATIONS_ADMIN,
    UserRole.SUPERVISOR_VERIFICATION_ADMIN,
    UserRole.ADMIN1,
    UserRole.ADMIN2,
    UserRole.ADMIN3,
  )
  @ApiOperation({
    summary:
      "Get all payment transactions with 10% organization / 90% supervisor distribution for Super Admin",
  })
  async getAllTransactions() {
    return this.paymentsService.getAllTransactions();
  }

  @Get("transactions/:id")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.TECHNICAL_ADMIN,
    UserRole.OPERATIONS_ADMIN,
    UserRole.SUPERVISOR_VERIFICATION_ADMIN,
    UserRole.ADMIN1,
    UserRole.ADMIN2,
    UserRole.ADMIN3,
  )
  @ApiOperation({
    summary: "Get transaction details by ID or TxnId for Super Admin",
  })
  async getTransactionDetails(@Param("id") id: string) {
    return this.paymentsService.getTransactionById(id);
  }
}
