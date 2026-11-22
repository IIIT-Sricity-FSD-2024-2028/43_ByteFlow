import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
  Res,
  Request,
} from "@nestjs/common";
import type { Response } from "express";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiHeader,
  ApiBody,
  ApiBearerAuth,
  ApiQuery,
} from "@nestjs/swagger";
import { WorkerPaymentsService } from "./worker-payments.service";
import {
  CreateWorkerPaymentDto,
  CalculatePaymentDto,
  ConfirmPaymentDto,
  WorkerPaymentFilterDto,
} from "./dto/create-worker-payment.dto";
import { UserRole } from "../common/enums/role.enum";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";

@ApiTags("Worker Payments")
@ApiBearerAuth("x-role")
@ApiHeader({ name: "x-role", description: "User role", required: true })
@ApiHeader({ name: "x-user-id", description: "User ID", required: true })
@Controller("worker-payments")
@UseGuards(JwtAuthGuard, RolesGuard, FarmerOnboardingGuard)
export class WorkerPaymentsController {
  constructor(private readonly workerPaymentsService: WorkerPaymentsService) {}

  @Get()
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Get all worker payments for the farmer" })
  @ApiResponse({ status: 200, description: "Returns worker payments" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async getPayments(
    @Request() req: any,
    @Query() filter: WorkerPaymentFilterDto,
  ) {
    return this.workerPaymentsService.getPaymentsByFarmer(
      Number(req.user.id || req.user.sub),
      filter,
    );
  }

  @Get("summary")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Get payment summary for the farmer" })
  @ApiResponse({ status: 200, description: "Returns payment summary" })
  async getSummary(@Request() req: any) {
    return this.workerPaymentsService.getSummary(
      Number(req.user.id || req.user.sub),
    );
  }

  @Get("pending")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Get pending worker payments" })
  @ApiResponse({ status: 200, description: "Returns pending payments" })
  async getPendingPayments(@Request() req: any) {
    return this.workerPaymentsService.getPendingPayments(
      Number(req.user.id || req.user.sub),
    );
  }

  @Get("worker/:workerId")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Get payments for a specific worker" })
  @ApiResponse({ status: 200, description: "Returns worker payments" })
  async getWorkerPayments(
    @Request() req: any,
    @Param("workerId", ParseIntPipe) workerId: number,
  ) {
    return this.workerPaymentsService.getPaymentsByWorker(
      Number(req.user.id || req.user.sub),
      workerId,
    );
  }

  @Get("my-payments")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Get worker's own payment history" })
  @ApiResponse({ status: 200, description: "Returns worker's payments" })
  async getMyPayments(@Request() req: any) {
    return this.workerPaymentsService.getWorkerOwnPayments(
      Number(req.user.id || req.user.sub),
    );
  }

  @Get(":id/slip.pdf")
  @Roles(UserRole.WORKER, UserRole.FARMER, UserRole.ADMIN)
  @ApiOperation({ summary: "Download the wage slip for a payment (Feature 5)" })
  async wageSlip(
    @Request() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.workerPaymentsService.wageSlip(
      id,
      Number(req.user.id || req.user.sub),
      req.user.role,
    );
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`,
    );
    res.send(buffer);
  }

  @Get(":id")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Get a specific payment" })
  @ApiResponse({ status: 200, description: "Returns the payment" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async getPayment(
    @Request() req: any,
    @Param("id", ParseIntPipe) id: number,
  ) {
    return this.workerPaymentsService.getPayment(
      id,
      Number(req.user.id || req.user.sub),
    );
  }

  @Post("calculate")
  @Roles(UserRole.FARMER)
  @ApiOperation({
    summary: "Calculate payment for a worker without creating a record",
  })
  @ApiBody({ type: CalculatePaymentDto })
  @ApiResponse({
    status: 200,
    description: "Returns calculated payment details",
  })
  async calculatePayment(
    @Request() req: any,
    @Body() dto: CalculatePaymentDto,
  ) {
    return this.workerPaymentsService.calculatePayment(
      dto,
      Number(req.user.id || req.user.sub),
    );
  }

  @Post()
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Create a new worker payment record" })
  @ApiBody({ type: CreateWorkerPaymentDto })
  @ApiResponse({ status: 201, description: "Payment created" })
  @ApiResponse({ status: 400, description: "Bad request" })
  async createPayment(
    @Request() req: any,
    @Body() dto: CreateWorkerPaymentDto,
  ) {
    return this.workerPaymentsService.createPayment(
      dto,
      Number(req.user.id || req.user.sub),
    );
  }

  @Post(":id/confirm")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Confirm and mark a payment as paid" })
  @ApiBody({ type: ConfirmPaymentDto })
  @ApiResponse({ status: 200, description: "Payment confirmed" })
  @ApiResponse({ status: 400, description: "Bad request" })
  async confirmPayment(
    @Request() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ConfirmPaymentDto,
  ) {
    return this.workerPaymentsService.confirmPayment(
      id,
      dto,
      Number(req.user.id || req.user.sub),
    );
  }

  @Delete(":id")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Cancel a pending payment" })
  @ApiResponse({ status: 200, description: "Payment cancelled" })
  @ApiResponse({ status: 400, description: "Bad request" })
  async cancelPayment(
    @Request() req: any,
    @Param("id", ParseIntPipe) id: number,
  ) {
    return this.workerPaymentsService.cancelPayment(
      id,
      Number(req.user.id || req.user.sub),
    );
  }
}
