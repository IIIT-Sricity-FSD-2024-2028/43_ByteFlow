import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { WorkerPaymentsRepository } from "./worker-payments.repository";
import {
  CreateWorkerPaymentDto,
  CalculatePaymentDto,
  ConfirmPaymentDto,
  WorkerPaymentFilterDto,
} from "./dto/create-worker-payment.dto";
import {
  WorkerPayment,
  WorkerPaymentStatus,
} from "./entities/worker-payment.entity";
import { inMemoryStore } from "../common/data-store";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@Injectable()
export class WorkerPaymentsService {
  constructor(
    private readonly repository: WorkerPaymentsRepository,
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async calculatePayment(
    dto: CalculatePaymentDto,
    farmerId: number,
  ): Promise<{
    worker: any;
    wageRate: number;
    eligibleDays: number;
    totalHoursWorked: number;
    attendanceRecords: any[];
    attendanceDetails: any;
    calculatedAmount: number;
    periodStart: string;
    periodEnd: string;
  }> {
    const worker = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(dto.workerId) && u.role === "Worker",
    );

    if (!worker) {
      throw new NotFoundException("Worker not found");
    }

    if (Number(worker.assignedFarmerId) !== Number(farmerId)) {
      throw new ForbiddenException("This worker is not assigned to you");
    }

    const wageRecord = (inMemoryStore.wages || []).find(
      (w: any) => Number(w.userId) === Number(dto.workerId),
    );

    const wageRate = wageRecord ? Number(wageRecord.dailyRate) || 500 : 500;

    const attendanceRecords = (inMemoryStore.attendance || []).filter(
      (a: any) => {
        const inDateRange =
          a.date >= dto.periodStart && a.date <= dto.periodEnd;
        const isCorrectWorker = Number(a.userId) === Number(dto.workerId);
        const isPresent = a.status === "present" || a.status === "approved";
        return inDateRange && isCorrectWorker && isPresent;
      },
    );

    const eligibleDays = attendanceRecords.length;

    let totalHoursWorked = 0;
    attendanceRecords.forEach((a: any) => {
      if (a.checkIn && a.checkOut) {
        const [inH, inM] = a.checkIn.split(":").map(Number);
        const [outH, outM] = a.checkOut.split(":").map(Number);
        const hours = outH * 60 + outM - (inH * 60 + inM);
        totalHoursWorked += hours / 60;
      }
    });

    const calculatedAmount = wageRate * eligibleDays;

    const attendanceDetails = {
      totalRecords: attendanceRecords.length,
      totalHoursWorked: Math.round(totalHoursWorked * 100) / 100,
      presentDays: eligibleDays,
      wageRateUsed: wageRate,
      calculation: `${wageRate} × ${eligibleDays} days = ₹${calculatedAmount}`,
    };

    return {
      worker: {
        id: worker.id,
        name: worker.name,
        phone: worker.phone,
      },
      wageRate,
      eligibleDays,
      totalHoursWorked: Math.round(totalHoursWorked * 100) / 100,
      attendanceRecords,
      attendanceDetails,
      calculatedAmount,
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
    };
  }

  async createPayment(
    dto: CreateWorkerPaymentDto,
    farmerId: number,
  ): Promise<WorkerPayment> {
    const existingPayment = await this.repository.findByPeriod(
      farmerId,
      dto.workerId,
      dto.periodStart,
      dto.periodEnd,
    );

    if (existingPayment) {
      if (existingPayment.status === WorkerPaymentStatus.PAID) {
        throw new BadRequestException(
          `Payment for this period (${dto.periodStart} to ${dto.periodEnd}) has already been processed. Please check the payment history.`,
        );
      }
      if (existingPayment.status === WorkerPaymentStatus.PENDING) {
        throw new BadRequestException(
          `A pending payment already exists for this worker and period. Please complete or cancel it first.`,
        );
      }
    }

    const calculation = await this.calculatePayment(
      {
        workerId: dto.workerId,
        periodStart: dto.periodStart,
        periodEnd: dto.periodEnd,
      },
      farmerId,
    );

    if (calculation.eligibleDays === 0) {
      throw new BadRequestException(
        "Worker has no eligible attendance days for the selected period. Cannot create a payment.",
      );
    }

    const wageRate = dto.overrideWageRate || calculation.wageRate;
    const eligibleDays = dto.overrideEligibleDays || calculation.eligibleDays;
    const calculatedAmount = wageRate * eligibleDays;

    const attendanceDetails = {
      ...calculation.attendanceDetails,
      overrideWageRate: dto.overrideWageRate,
      overrideEligibleDays: dto.overrideEligibleDays,
    };

    const payment = await this.repository.create(
      dto,
      farmerId,
      calculatedAmount,
      attendanceDetails,
    );

    this.broadcastGateway.notifyRole("Farmer", "worker-payment:created", {
      action: "created",
      data: payment,
    });

    return payment;
  }

  async confirmPayment(
    paymentId: number,
    dto: ConfirmPaymentDto,
    farmerId: number,
  ): Promise<WorkerPayment> {
    const payment = await this.repository.findById(paymentId);

    if (!payment) {
      throw new NotFoundException("Payment not found");
    }

    if (Number(payment.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException("This payment does not belong to you");
    }

    if (payment.status === WorkerPaymentStatus.PAID) {
      throw new BadRequestException("This payment has already been completed");
    }

    if (payment.status === WorkerPaymentStatus.CANCELLED) {
      throw new BadRequestException(
        "This payment has been cancelled and cannot be processed",
      );
    }

    const actualAmount = dto.actualAmount || payment.calculatedAmount;

    const updatedPayment = await this.repository.updatePaymentMade(
      paymentId,
      actualAmount,
      dto.paymentMethod,
      dto.transactionRef,
      dto.notes,
    );

    this.broadcastGateway.notifyRole("Farmer", "worker-payment:confirmed", {
      action: "confirmed",
      data: updatedPayment,
    });

    return updatedPayment;
  }

  async cancelPayment(
    paymentId: number,
    farmerId: number,
  ): Promise<WorkerPayment> {
    const payment = await this.repository.findById(paymentId);

    if (!payment) {
      throw new NotFoundException("Payment not found");
    }

    if (Number(payment.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException("This payment does not belong to you");
    }

    if (payment.status === WorkerPaymentStatus.PAID) {
      throw new BadRequestException(
        "Cannot cancel a payment that has already been completed",
      );
    }

    const updatedPayment = await this.repository.updateStatus(
      paymentId,
      WorkerPaymentStatus.CANCELLED,
    );

    this.broadcastGateway.notifyRole("Farmer", "worker-payment:cancelled", {
      action: "cancelled",
      data: updatedPayment,
    });

    return updatedPayment;
  }

  async getPayment(
    paymentId: number,
    farmerId: number,
  ): Promise<WorkerPayment> {
    const payment = await this.repository.findById(paymentId);

    if (!payment) {
      throw new NotFoundException("Payment not found");
    }

    if (Number(payment.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException("This payment does not belong to you");
    }

    return payment;
  }

  async getPaymentsByFarmer(
    farmerId: number,
    filter?: WorkerPaymentFilterDto,
  ): Promise<WorkerPayment[]> {
    if (filter) {
      return this.repository.findByFilter(filter, farmerId);
    }
    return this.repository.findByFarmer(farmerId);
  }

  async getPaymentsByWorker(
    farmerId: number,
    workerId: number,
  ): Promise<WorkerPayment[]> {
    const worker = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(workerId) && u.role === "Worker",
    );

    if (!worker) {
      throw new NotFoundException("Worker not found");
    }

    if (Number(worker.assignedFarmerId) !== Number(farmerId)) {
      throw new ForbiddenException("This worker is not assigned to you");
    }

    return this.repository.findByFarmerAndWorker(farmerId, workerId);
  }

  async getWorkerOwnPayments(workerId: number): Promise<WorkerPayment[]> {
    return this.repository.findByWorker(workerId);
  }

  async getPendingPayments(farmerId: number): Promise<WorkerPayment[]> {
    return this.repository.findPending(farmerId);
  }

  async getSummary(farmerId: number): Promise<{
    totalPaid: number;
    totalPending: number;
    totalWorkersPaid: number;
    totalTransactions: number;
    thisMonthPaid: number;
    recentPayments: WorkerPayment[];
  }> {
    const summary = await this.repository.getSummary(farmerId);
    const allPayments = await this.repository.findByFarmer(farmerId);
    const recentPayments = allPayments
      .sort(
        (a: any, b: any) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 10);

    return {
      ...summary,
      recentPayments,
    };
  }
}
