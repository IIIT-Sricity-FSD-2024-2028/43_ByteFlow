import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Headers,
  UseGuards,
  ForbiddenException,
  ParseIntPipe,
  Res,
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

@ApiTags("Worker Payments")
@ApiBearerAuth("x-role")
@ApiHeader({ name: "x-role", description: "User role", required: true })
@ApiHeader({ name: "x-user-id", description: "User ID", required: true })
@Controller("worker-payments")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
export class WorkerPaymentsController {
  constructor(private readonly workerPaymentsService: WorkerPaymentsService) {}

  @Get()
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Get all worker payments for the farmer" })
  @ApiResponse({ status: 200, description: "Returns worker payments" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async getPayments(
    @Headers("x-user-id") userId: string,
    @Query() filter: WorkerPaymentFilterDto,
  ) {
    return this.workerPaymentsService.getPaymentsByFarmer(
      parseInt(userId, 10),
      filter,
    );
  }

  @Get("summary")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Get payment summary for the farmer" })
  @ApiResponse({ status: 200, description: "Returns payment summary" })
  async getSummary(@Headers("x-user-id") userId: string) {
    return this.workerPaymentsService.getSummary(parseInt(userId, 10));
  }

  @Get("pending")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Get pending worker payments" })
  @ApiResponse({ status: 200, description: "Returns pending payments" })
  async getPendingPayments(@Headers("x-user-id") userId: string) {
    return this.workerPaymentsService.getPendingPayments(parseInt(userId, 10));
  }

  @Get("worker/:workerId")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Get payments for a specific worker" })
  @ApiResponse({ status: 200, description: "Returns worker payments" })
  async getWorkerPayments(
    @Headers("x-user-id") userId: string,
    @Param("workerId", ParseIntPipe) workerId: number,
  ) {
    return this.workerPaymentsService.getPaymentsByWorker(
      parseInt(userId, 10),
      workerId,
    );
  }

  @Get("my-payments")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Get worker's own payment history" })
  @ApiResponse({ status: 200, description: "Returns worker's payments" })
  async getMyPayments(@Headers("x-user-id") userId: string) {
    return this.workerPaymentsService.getWorkerOwnPayments(
      parseInt(userId, 10),
    );
  }

  @Get(":id/slip.pdf")
  @Roles(UserRole.WORKER, UserRole.FARMER, UserRole.ADMIN)
  @ApiOperation({ summary: "Download the wage slip for a payment (Feature 5)" })
  async wageSlip(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Param("id", ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.workerPaymentsService.wageSlip(
      id,
      parseInt(userId, 10),
      role,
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
    @Headers("x-user-id") userId: string,
    @Param("id", ParseIntPipe) id: number,
  ) {
    return this.workerPaymentsService.getPayment(id, parseInt(userId, 10));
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
    @Headers("x-user-id") userId: string,
    @Body() dto: CalculatePaymentDto,
  ) {
    return this.workerPaymentsService.calculatePayment(
      dto,
      parseInt(userId, 10),
    );
  }

  @Post()
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Create a new worker payment record" })
  @ApiBody({ type: CreateWorkerPaymentDto })
  @ApiResponse({ status: 201, description: "Payment created" })
  @ApiResponse({ status: 400, description: "Bad request" })
  async createPayment(
    @Headers("x-user-id") userId: string,
    @Body() dto: CreateWorkerPaymentDto,
  ) {
    return this.workerPaymentsService.createPayment(dto, parseInt(userId, 10));
  }

  @Post(":id/confirm")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Confirm and mark a payment as paid" })
  @ApiBody({ type: ConfirmPaymentDto })
  @ApiResponse({ status: 200, description: "Payment confirmed" })
  @ApiResponse({ status: 400, description: "Bad request" })
  async confirmPayment(
    @Headers("x-user-id") userId: string,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ConfirmPaymentDto,
  ) {
    return this.workerPaymentsService.confirmPayment(
      id,
      dto,
      parseInt(userId, 10),
    );
  }

  @Delete(":id")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Cancel a pending payment" })
  @ApiResponse({ status: 200, description: "Payment cancelled" })
  @ApiResponse({ status: 400, description: "Bad request" })
  async cancelPayment(
    @Headers("x-user-id") userId: string,
    @Param("id", ParseIntPipe) id: number,
  ) {
    return this.workerPaymentsService.cancelPayment(id, parseInt(userId, 10));
  }
}
